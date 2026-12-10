"""LangGraph check-in agent. The goal id is bound by the server; no tool writes to events."""

import json
import logging
import os
from datetime import datetime, timedelta
from uuid import UUID

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.tools import BaseTool, tool
from langchain_openai import ChatOpenAI
from langgraph.graph import START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

import db
from core import TZ

log = logging.getLogger(__name__)

PROMPT = """Check this user's progress. If they are on track, say so in one sentence and \
propose nothing. If they are behind, look up similar people, then propose a realistic new \
schedule: future dates only, no more than one session per day, shorten sessions before adding \
more. In the summary (two sentences), say how far behind they are and which peer's approach you \
borrowed. If find_similar returns nobody, do not mention or invent a peer.

Move existing sessions with propose_reschedule; the user approves or rejects it, so never claim \
anything has already changed. Days that already hold a session you are not moving are taken. \
If propose_reschedule returns an error, fix the changes and call it again. Reply to the user in \
at most two short sentences, without ids.

Now: {now}"""


class ChangeInput(BaseModel):
    event_id: str = Field(description="id of an existing session that is not done")
    to: str = Field(description="new start, ISO 8601 with offset, in the future")
    title: str = Field(description="session title, shortened if useful, e.g. 'Easy run 20 min'")


class InvalidProposal(ValueError):
    pass


def save_proposal(goal_id: UUID, summary: str, changes: list[ChangeInput]) -> str:
    """Validate against the database, then replace any pending proposal. Returns its id."""
    if not changes:
        raise InvalidProposal("no changes given")
    with db.pool.connection() as conn, conn.transaction():
        # Serialises concurrent proposals, so only one stays pending.
        conn.execute("select 1 from goals where id = %s for update", (goal_id,))
        events = {
            str(e["id"]): e
            for e in conn.execute(
                "select id, title, starts_at, status from events where goal_id = %s", (goal_id,)
            ).fetchall()
        }
        moved = {c.event_id for c in changes}
        if len(moved) != len(changes):
            raise InvalidProposal("each session may appear only once")
        taken = {
            e["starts_at"].astimezone(TZ).date() for i, e in events.items() if i not in moved
        }
        now = datetime.now(TZ)
        rows: list[dict[str, str]] = []
        for c in changes:
            event = events.get(c.event_id)
            if event is None:
                raise InvalidProposal(f"session {c.event_id} is not part of this goal")
            if event["status"] == "done":
                raise InvalidProposal(f"session {c.event_id} is already done")
            try:
                to = datetime.fromisoformat(c.to)
            except ValueError:
                raise InvalidProposal(f"'{c.to}' is not an ISO 8601 timestamp") from None
            to = to.replace(tzinfo=TZ) if to.tzinfo is None else to.astimezone(TZ)
            if to <= now:
                raise InvalidProposal(f"{c.to} is not in the future")
            if to > now + timedelta(days=90):
                raise InvalidProposal(f"{c.to} is too far ahead")
            if to.date() in taken:
                raise InvalidProposal(f"{to.date()} already has a session; one per day")
            taken.add(to.date())
            rows.append(
                {
                    "event_id": c.event_id,
                    "from": event["starts_at"].astimezone(TZ).isoformat(),
                    "to": to.isoformat(),
                    "title": c.title.strip()[:120] or event["title"],
                }
            )
        conn.execute(
            "update proposals set status = 'rejected' where goal_id = %s and status = 'pending'",
            (goal_id,),
        )
        row = conn.execute(
            "insert into proposals (goal_id, summary, changes) values (%s, %s, %s) returning id",
            (goal_id, summary.strip()[:600], Jsonb(rows)),
        ).fetchone()
    return str(row["id"])


def build_tools(goal_id: UUID) -> list[BaseTool]:
    @tool
    def get_progress() -> str:
        """The goal, its target date and all sessions with their status."""
        with db.pool.connection() as conn:
            goal = conn.execute(
                "select title, target_date from goals where id = %s", (goal_id,)
            ).fetchone()
            events = conn.execute(
                """select id, title, starts_at,
                          case when status = 'planned' and starts_at < now() then 'missed'
                               else status end as status
                     from events where goal_id = %s order by starts_at""",
                (goal_id,),
            ).fetchall()
        return json.dumps(
            {
                "goal": goal["title"],
                "target_date": goal["target_date"].isoformat(),
                "sessions": [
                    {
                        "event_id": str(e["id"]),
                        "title": e["title"],
                        "starts_at": e["starts_at"].astimezone(TZ).isoformat(),
                        "weekday": e["starts_at"].astimezone(TZ).strftime("%A"),
                        "status": e["status"],
                    }
                    for e in events
                ],
            }
        )

    @tool
    def find_similar() -> str:
        """Up to 3 similar people and how they recovered after falling behind."""
        with db.pool.connection() as conn:
            peers = conn.execute(
                """select p.name, p.recovery_story
                     from profiles p,
                          (select pr.embedding from goals g
                             join profiles pr on pr.id = g.profile_id
                            where g.id = %s) me
                    where p.is_peer and p.embedding is not null and me.embedding is not null
                    order by p.embedding <=> me.embedding limit 3""",
                (goal_id,),
            ).fetchall()
        return json.dumps(peers)

    @tool
    def propose_reschedule(summary: str, changes: list[ChangeInput]) -> str:
        """Propose new times for sessions. The user must approve before anything moves."""
        try:
            save_proposal(goal_id, summary, changes)
        except InvalidProposal as e:
            return f"Error: {e}"
        return "Proposal saved. It is waiting for the user's approval."

    return [get_progress, find_similar, propose_reschedule]


def get_model() -> BaseChatModel:
    return ChatOpenAI(
        model=os.environ.get("MODEL") or "gpt-4o-mini",
        timeout=30,
        max_retries=1,
        max_tokens=800,
    )


def usable_history(messages: list[AnyMessage]) -> list[AnyMessage]:
    """Last 3 turns, without tool calls left unanswered by an interrupted run.

    The model API rejects a history where a tool call has no result.
    """
    humans = [i for i, m in enumerate(messages) if isinstance(m, HumanMessage)]
    recent = messages[humans[-3] :] if len(humans) >= 3 else messages
    clean: list[AnyMessage] = []
    i = 0
    while i < len(recent):
        message = recent[i]
        i += 1
        if isinstance(message, ToolMessage):
            continue  # orphan
        if isinstance(message, AIMessage) and (message.tool_calls or message.invalid_tool_calls):
            results: list[AnyMessage] = []
            while i < len(recent) and isinstance(recent[i], ToolMessage):
                results.append(recent[i])
                i += 1
            answered = {r.tool_call_id for r in results if isinstance(r, ToolMessage)}
            wanted = {c["id"] for c in [*message.tool_calls, *message.invalid_tool_calls]}
            if wanted == answered:
                clean += [message, *results]
            continue
        clean.append(message)
    return clean


def run_checkin(goal_id: UUID) -> str:
    tools = build_tools(goal_id)
    model = get_model().bind_tools(tools)

    def call_model(state: MessagesState) -> dict[str, list[AnyMessage]]:
        now = datetime.now(TZ).strftime("%A %Y-%m-%d %H:%M, UTC offset %z (America/Toronto)")
        system = SystemMessage(PROMPT.format(now=now))
        return {"messages": [model.invoke([system, *usable_history(state["messages"])])]}

    graph = StateGraph(MessagesState)
    graph.add_node("agent", call_model)
    graph.add_node("tools", ToolNode(tools))
    graph.add_edge(START, "agent")
    graph.add_conditional_edges("agent", tools_condition)
    graph.add_edge("tools", "agent")
    app = graph.compile(checkpointer=db.checkpointer)

    config = {"configurable": {"thread_id": str(goal_id)}, "recursion_limit": 12}
    try:
        result = app.invoke({"messages": [HumanMessage("Check in on my week.")]}, config)
    except Exception:
        # Drop the memory so a bad checkpoint cannot break every later check-in.
        try:
            db.checkpointer.delete_thread(str(goal_id))
        except Exception:
            log.exception("could not delete thread")
        raise
    reply = str(result["messages"][-1].text).strip()
    return reply or "I couldn't build a plan this time. Please try again."
