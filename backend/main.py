import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime, time, timedelta
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

import db
from core import (
    TZ,
    Owner,
    State,
    TryResponse,
    current_owner,
    load_state,
)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    db.init_db()
    yield
    db.pool.close()


app = FastAPI(lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        o.strip().rstrip("/") for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()
    ],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["X-Guest-Id", "Authorization", "Content-Type"],
)


@app.get("/health")
def health() -> dict[str, bool]:
    with db.pool.connection() as conn:
        conn.execute("select 1")
    return {"ok": True}


def demo_sessions(now: datetime) -> list[tuple[str, datetime, str]]:
    """A week behind and a week ahead. The past weekend is skipped, which leaves five past
    weekdays: two done, then the three most recent missed."""

    def at(offset: int) -> datetime:
        return datetime.combine(now.date() + timedelta(days=offset), time(7, 0), TZ)

    past = [at(d) for d in range(-7, 0) if at(d).weekday() < 5]
    titles = ["Easy run 20 min", "Intervals 25 min", "Easy run 30 min", "Tempo run 25 min", "Long run 45 min"]
    statuses = ["done", "done", "missed", "missed", "missed"]
    sessions = list(zip(titles, past, statuses))
    ahead = [(1, "Easy run 30 min"), (3, "Intervals 30 min"), (5, "Tempo run 30 min"), (7, "Long run 50 min")]
    return sessions + [(title, at(d), "planned") for d, title in ahead]


@app.post("/api/try")
def try_it() -> TryResponse:
    now = datetime.now(TZ)
    with db.pool.connection() as conn, conn.transaction():
        guest_id = conn.execute(
            "insert into profiles (name, bio) values (%s, %s) returning id",
            ("Guest", "New runner training for a first 10k."),
        ).fetchone()["id"]
        goal_id = conn.execute(
            "insert into goals (profile_id, title, target_date) values (%s, %s, %s) returning id",
            (guest_id, "Run 10k in 6 weeks", now.date() + timedelta(weeks=5)),
        ).fetchone()["id"]
        for title, starts_at, status in demo_sessions(now):
            conn.execute(
                "insert into events (goal_id, title, starts_at, status) values (%s, %s, %s, %s)",
                (goal_id, title, starts_at, status),
            )
    return TryResponse(guestId=str(guest_id), **load_state(goal_id).model_dump())


@app.get("/api/state")
def get_state(owner: Owner = Depends(current_owner)) -> State:
    return load_state(owner.goal_id)


@app.post("/api/events/{event_id}/check")
def check_event(event_id: UUID, owner: Owner = Depends(current_owner)) -> State:
    with db.pool.connection() as conn:
        row = conn.execute(
            """update events set status = case when status = 'done' then 'planned' else 'done' end
                where id = %s and goal_id = %s returning id""",
            (event_id, owner.goal_id),
        ).fetchone()
    if row is None:
        raise HTTPException(404, "session not found")
    return load_state(owner.goal_id)
