"""Database persistence for classification history.

Supports both SQLite (local dev) and PostgreSQL (production).
Uses asyncpg for Postgres, sqlite3 for local.
"""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, AsyncIterator, Optional

import backend.config as cfg

# Import SQLite config (always available)
DB_PATH = cfg.DB_PATH
DATABASE_URL = cfg.DATABASE_URL
USE_POSTGRES = cfg.USE_POSTGRES

# Import Postgres config only if available (avoids ImportError in local dev)
DB_HOST = getattr(cfg, "DB_HOST", None)
DB_PORT = getattr(cfg, "DB_PORT", None)
DB_NAME = getattr(cfg, "DB_NAME", None)
DB_USER = getattr(cfg, "DB_USER", None)
DB_PASSWORD = getattr(cfg, "DB_PASSWORD", None)
DB_POOL_SIZE = getattr(cfg, "DB_POOL_SIZE", 5)
DB_MAX_OVERFLOW = getattr(cfg, "DB_MAX_OVERFLOW", 10)

SCHEMA_SQLITE = """
CREATE TABLE IF NOT EXISTS classifications (
    id               TEXT PRIMARY KEY,
    image_filename   TEXT NOT NULL,
    original_filename TEXT,
    category         TEXT NOT NULL,
    confidence       REAL NOT NULL,
    top_predictions  TEXT NOT NULL,
    model_mode       TEXT NOT NULL,
    model_version    TEXT,
    latency_ms       REAL,
    created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_classifications_created_at
    ON classifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_classifications_category
    ON classifications (category);
"""

SCHEMA_POSTGRES = """
CREATE TABLE IF NOT EXISTS classifications (
    id               TEXT PRIMARY KEY,
    image_filename   TEXT NOT NULL,
    original_filename TEXT,
    category         TEXT NOT NULL,
    confidence       DOUBLE PRECISION NOT NULL,
    top_predictions  JSONB NOT NULL,
    model_mode       TEXT NOT NULL,
    model_version    TEXT,
    latency_ms       DOUBLE PRECISION,
    created_at       TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_classifications_created_at
    ON classifications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_classifications_category
    ON classifications (category);
"""

_pool: Optional[Any] = None  # asyncpg pool


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


# ---------------------------------------------------------------------------
# SQLite implementation (local dev)
# ---------------------------------------------------------------------------
import sqlite3
from contextlib import contextmanager


@contextmanager
def _sqlite_connection() -> Any:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _sqlite_init_db() -> None:
    with _sqlite_connection() as conn:
        conn.executescript(SCHEMA_SQLITE)


def _sqlite_insert(record: dict[str, Any]) -> None:
    with _sqlite_connection() as conn:
        conn.execute(
            """
            INSERT INTO classifications (
                id, image_filename, original_filename, category, confidence,
                top_predictions, model_mode, model_version, latency_ms, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["image_filename"],
                record.get("original_filename"),
                record["category"],
                record["confidence"],
                json.dumps(record["top_predictions"]),
                record["model_mode"],
                record.get("model_version"),
                record.get("latency_ms"),
                record["created_at"],
            ),
        )


def _sqlite_row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    data = dict(row)
    data["top_predictions"] = json.loads(data["top_predictions"])
    return data


def _sqlite_list(
    category: Optional[str] = None,
    query: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[dict[str, Any]], int]:
    clauses: list[str] = []
    params: list[Any] = []
    if category:
        clauses.append("category = ?")
        params.append(category)
    if query:
        escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        clauses.append("(original_filename LIKE ? ESCAPE '\\' OR category LIKE ? ESCAPE '\\')")
        params.extend([pattern, pattern])

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    with _sqlite_connection() as conn:
        total = conn.execute(f"SELECT COUNT(*) FROM classifications {where}", params).fetchone()[0]
        rows = conn.execute(
            f"""
            SELECT * FROM classifications {where}
            ORDER BY created_at DESC, rowid DESC
            LIMIT ? OFFSET ?
            """,
            [*params, limit, offset],
        ).fetchall()
    return [_sqlite_row_to_dict(row) for row in rows], int(total)


def _sqlite_get(record_id: str) -> Optional[dict[str, Any]]:
    with _sqlite_connection() as conn:
        row = conn.execute("SELECT * FROM classifications WHERE id = ?", (record_id,)).fetchone()
    return _sqlite_row_to_dict(row) if row else None


def _sqlite_delete(record_id: str) -> Optional[str]:
    with _sqlite_connection() as conn:
        row = conn.execute("SELECT image_filename FROM classifications WHERE id = ?", (record_id,)).fetchone()
        if row is None:
            return None
        conn.execute("DELETE FROM classifications WHERE id = ?", (record_id,))
    return str(row["image_filename"])


def _sqlite_delete_all() -> list[str]:
    with _sqlite_connection() as conn:
        rows = conn.execute("SELECT image_filename FROM classifications").fetchall()
        conn.execute("DELETE FROM classifications")
    return [str(row["image_filename"]) for row in rows]


def _sqlite_count() -> int:
    with _sqlite_connection() as conn:
        return int(conn.execute("SELECT COUNT(*) FROM classifications").fetchone()[0])


def _sqlite_count_by_category() -> dict[str, int]:
    with _sqlite_connection() as conn:
        rows = conn.execute(
            "SELECT category, COUNT(*) AS n FROM classifications GROUP BY category"
        ).fetchall()
    return {str(row["category"]): int(row["n"]) for row in rows}


# ---------------------------------------------------------------------------
# PostgreSQL implementation (production)
# ---------------------------------------------------------------------------
async def _pg_pool() -> Any:
    global _pool
    if _pool is None:
        import asyncpg
        _pool = await asyncpg.create_pool(
            host=DB_HOST,
            port=DB_PORT,
            database=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD,
            min_size=1,
            max_size=DB_POOL_SIZE,
            command_timeout=30,
        )
    return _pool


async def _pg_init_db() -> None:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        await conn.execute(SCHEMA_POSTGRES)


async def _pg_insert(record: dict[str, Any]) -> None:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        # Parse ISO string to datetime for asyncpg
        created_at = record["created_at"]
        if isinstance(created_at, str):
            created_at = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
        
        await conn.execute(
            """
            INSERT INTO classifications (
                id, image_filename, original_filename, category, confidence,
                top_predictions, model_mode, model_version, latency_ms, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            """,
            record["id"],
            record["image_filename"],
            record.get("original_filename"),
            record["category"],
            record["confidence"],
            json.dumps(record["top_predictions"]),
            record["model_mode"],
            record.get("model_version"),
            record.get("latency_ms"),
            created_at,
        )


def _pg_row_to_dict(row: Any) -> dict[str, Any]:
    data = dict(row)
    if isinstance(data.get("top_predictions"), str):
        data["top_predictions"] = json.loads(data["top_predictions"])
    return data


async def _pg_list(
    category: Optional[str] = None,
    query: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[dict[str, Any]], int]:
    pool = await _pg_pool()
    clauses: list[str] = []
    params: list[Any] = []
    param_idx = 1

    if category:
        clauses.append(f"category = ${param_idx}")
        params.append(category)
        param_idx += 1
    if query:
        escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
        clauses.append(f"(original_filename ILIKE ${param_idx} OR category ILIKE ${param_idx})")
        params.append(pattern)
        param_idx += 1

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    # Count
    count_params = params.copy()
    async with pool.acquire() as conn:
        total = await conn.fetchval(f"SELECT COUNT(*) FROM classifications {where}", *count_params)

        # List
        params.extend([limit, offset])
        rows = await conn.fetch(
            f"""
            SELECT * FROM classifications {where}
            ORDER BY created_at DESC
            LIMIT ${param_idx} OFFSET ${param_idx + 1}
            """,
            *params,
        )
    return [_pg_row_to_dict(row) for row in rows], int(total)


async def _pg_get(record_id: str) -> Optional[dict[str, Any]]:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("SELECT * FROM classifications WHERE id = $1", record_id)
    return _pg_row_to_dict(row) if row else None


async def _pg_delete(record_id: str) -> Optional[str]:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            "SELECT image_filename FROM classifications WHERE id = $1", record_id
        )
        if row is None:
            return None
        await conn.execute("DELETE FROM classifications WHERE id = $1", record_id)
    return str(row["image_filename"])


async def _pg_delete_all() -> list[str]:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT image_filename FROM classifications")
        await conn.execute("DELETE FROM classifications")
    return [str(row["image_filename"]) for row in rows]


async def _pg_count() -> int:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        return int(await conn.fetchval("SELECT COUNT(*) FROM classifications"))


async def _pg_count_by_category() -> dict[str, int]:
    pool = await _pg_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT category, COUNT(*) AS n FROM classifications GROUP BY category"
        )
    return {str(row["category"]): int(row["n"]) for row in rows}


async def close_pg_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


# ---------------------------------------------------------------------------
# Unified interface
# ---------------------------------------------------------------------------
async def init_db_async() -> None:
    """Async version for use in FastAPI lifespan."""
    if USE_POSTGRES:
        await _pg_init_db()
    else:
        _sqlite_init_db()


def init_db() -> None:
    """Sync version for non-async contexts (scripts, tests)."""
    if USE_POSTGRES:
        import asyncio
        asyncio.run(_pg_init_db())
    else:
        _sqlite_init_db()


async def insert_classification_async(record: dict[str, Any]) -> None:
    if USE_POSTGRES:
        await _pg_insert(record)
    else:
        _sqlite_insert(record)


def insert_classification(record: dict[str, Any]) -> None:
    if USE_POSTGRES:
        import asyncio
        asyncio.run(_pg_insert(record))
    else:
        _sqlite_insert(record)


async def list_classifications_async(
    category: Optional[str] = None,
    query: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[dict[str, Any]], int]:
    if USE_POSTGRES:
        return await _pg_list(category, query, limit, offset)
    return _sqlite_list(category, query, limit, offset)


def list_classifications(
    category: Optional[str] = None,
    query: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[dict[str, Any]], int]:
    if USE_POSTGRES:
        import asyncio
        return asyncio.run(_pg_list(category, query, limit, offset))
    return _sqlite_list(category, query, limit, offset)


async def get_classification_async(record_id: str) -> Optional[dict[str, Any]]:
    if USE_POSTGRES:
        return await _pg_get(record_id)
    return _sqlite_get(record_id)


def get_classification(record_id: str) -> Optional[dict[str, Any]]:
    if USE_POSTGRES:
        import asyncio
        return asyncio.run(_pg_get(record_id))
    return _sqlite_get(record_id)


async def delete_classification_async(record_id: str) -> Optional[str]:
    if USE_POSTGRES:
        return await _pg_delete(record_id)
    return _sqlite_delete(record_id)


def delete_classification(record_id: str) -> Optional[str]:
    if USE_POSTGRES:
        import asyncio
        return asyncio.run(_pg_delete(record_id))
    return _sqlite_delete(record_id)


async def delete_all_classifications_async() -> list[str]:
    if USE_POSTGRES:
        return await _pg_delete_all()
    return _sqlite_delete_all()


def delete_all_classifications() -> list[str]:
    if USE_POSTGRES:
        import asyncio
        return asyncio.run(_pg_delete_all())
    return _sqlite_delete_all()


async def count_classifications_async() -> int:
    if USE_POSTGRES:
        return await _pg_count()
    return _sqlite_count()


def count_classifications() -> int:
    if USE_POSTGRES:
        import asyncio
        return asyncio.run(_pg_count())
    return _sqlite_count()


async def count_by_category_async() -> dict[str, int]:
    if USE_POSTGRES:
        return await _pg_count_by_category()
    return _sqlite_count_by_category()


def count_by_category() -> dict[str, int]:
    if USE_POSTGRES:
        import asyncio
        return asyncio.run(_pg_count_by_category())
    return _sqlite_count_by_category()