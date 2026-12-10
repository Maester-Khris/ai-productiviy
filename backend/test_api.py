"""Key paths from docs/handoff.md. The model is mocked; the database is real.

TEST_DATABASE_URL must point at an empty, disposable Postgres with pgvector.
"""

import os
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from typing import Any

import psycopg
import pytest

URL = os.environ.get("TEST_DATABASE_URL")
if not URL:
    pytest.skip("TEST_DATABASE_URL not set", allow_module_level=True)
os.environ["DATABASE_URL"] = URL

from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage

import agent
import db
import main

with psycopg.connect(URL, autocommit=True) as setup:
    if setup.execute("select to_regclass('profiles')").fetchone()[0] is None:
        for role in ("anon", "authenticated"):  # exist on Supabase, not on plain Postgres
            if not setup.execute("select 1 from pg_roles where rolname = %s", (role,)).fetchone():
                setup.execute(psycopg.sql.SQL("create role {}").format(psycopg.sql.Identifier(role)))
        db.apply_schema()


class FakeModel:
    """Replays scripted replies and records what it was sent."""

    def __init__(self, *replies: AIMessage) -> None:
        self.replies = list(replies)
        self.seen: list[list[Any]] = []

    def bind_tools(self, tools: list[Any]) -> "FakeModel":
        return self

    def invoke(self, messages: list[Any]) -> AIMessage:
        self.seen.append(messages)
        return self.replies.pop(0)


def propose(event_id: str, to: datetime) -> AIMessage:
    change = {"event_id": event_id, "to": to.isoformat(), "title": "Easy run 20 min"}
    return AIMessage(
        "",
        tool_calls=[
            {"id": f"call-{to.timestamp()}", "name": "propose_reschedule",
             "args": {"summary": "You are 3 sessions behind.", "changes": [change]}}
        ],
    )


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(main.app) as c:
        yield c


def new_guest(client: TestClient) -> tuple[dict[str, str], dict[str, Any]]:
    state = client.post("/api/try").json()
    return {"X-Guest-Id": state["guestId"]}, state


def checkin(client: TestClient, monkeypatch: pytest.MonkeyPatch, headers: dict[str, str],
            *replies: AIMessage) -> dict[str, Any]:
    model = FakeModel(*replies)
    monkeypatch.setattr(agent, "get_model", lambda: model)
    response = client.post("/api/checkin", headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def free_day(days: int = 2) -> datetime:
    return datetime.now(timezone.utc).replace(hour=15, minute=0) + timedelta(days=days)


def test_past_date_or_foreign_session_is_rejected(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    mine, state = new_guest(client)
    _, other = new_guest(client)
    missed = [e for e in state["events"] if e["status"] == "missed"]
    assert len(missed) == 3
    for bad in (
        propose(missed[0]["id"], datetime.now(timezone.utc) - timedelta(days=1)),
        propose(other["events"][-1]["id"], free_day()),
    ):
        result = checkin(client, monkeypatch, mine, bad, AIMessage("Could not plan."))
        assert result["proposal"] is None


def test_approve_moves_sessions_once(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    headers, state = new_guest(client)
    session = next(e for e in state["events"] if e["status"] == "missed")
    to = free_day()
    result = checkin(client, monkeypatch, headers, propose(session["id"], to), AIMessage("Done."))
    proposal = result["proposal"]
    assert proposal["changes"][0]["from"] == session["startsAt"]  # from the database

    url = f"/api/proposals/{proposal['id']}"
    approved = client.post(url, headers=headers, json={"action": "approve"})
    assert approved.status_code == 200, approved.text
    moved = next(e for e in approved.json()["events"] if e["id"] == session["id"])
    assert datetime.fromisoformat(moved["startsAt"]) == to
    assert moved["status"] == "planned"
    assert approved.json()["proposal"] is None
    assert client.post(url, headers=headers, json={"action": "approve"}).status_code == 409
    assert client.post(url, headers=headers, json={"action": "reject"}).status_code == 409


def test_cannot_touch_another_users_data(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    owner, state = new_guest(client)
    intruder, _ = new_guest(client)
    session = next(e for e in state["events"] if e["status"] == "missed")
    proposal = checkin(
        client, monkeypatch, owner, propose(session["id"], free_day()), AIMessage("Done.")
    )["proposal"]

    url = f"/api/proposals/{proposal['id']}"
    assert client.post(url, headers=intruder, json={"action": "approve"}).status_code == 404
    assert client.post(f"/api/events/{session['id']}/check", headers=intruder).status_code == 404
    assert session["id"] not in {e["id"] for e in client.get("/api/state", headers=intruder).json()["events"]}
    assert client.get("/api/state").status_code == 401
    assert client.get("/api/state", headers={"X-Guest-Id": "nope"}).status_code == 401
    assert client.get("/api/state", headers=owner).json()["proposal"]["id"] == proposal["id"]
