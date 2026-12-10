import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import db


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
