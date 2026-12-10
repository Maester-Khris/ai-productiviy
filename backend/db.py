"""Shared Postgres pool and checkpointer. `python db.py` applies schema.sql."""

import os
from pathlib import Path

import psycopg
from langgraph.checkpoint.postgres import PostgresSaver
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

DB_URL = os.environ["DATABASE_URL"]

pool = ConnectionPool(
    DB_URL,
    min_size=1,
    max_size=5,
    open=False,
    check=ConnectionPool.check_connection,
    kwargs={"autocommit": True, "row_factory": dict_row, "prepare_threshold": 0},
)
checkpointer = PostgresSaver(pool)

CHECKPOINT_TABLES = ("checkpoint_migrations", "checkpoints", "checkpoint_blobs", "checkpoint_writes")


def init_db() -> None:
    pool.open()
    checkpointer.setup()
    with pool.connection() as conn:
        # Lock the Supabase REST API out of the checkpoint tables too.
        for table in CHECKPOINT_TABLES:
            conn.execute(
                psycopg.sql.SQL("alter table {} enable row level security").format(
                    psycopg.sql.Identifier(table)
                )
            )


def apply_schema() -> None:
    schema = (Path(__file__).parent / "schema.sql").read_text()
    with psycopg.connect(DB_URL) as conn:  # one transaction: all or nothing
        conn.execute(schema)
    print("schema.sql applied")


if __name__ == "__main__":
    apply_schema()
