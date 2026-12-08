"""SQLite persistence for classification history.

Plain sqlite3 (no ORM) keeps the MVP dependency-light and readable. Connections
are short-lived, WAL mode is enabled so reads don't block writes, and every
query is parameterised.
"""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from backend.config import DB_PATH

SCHEMA = """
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


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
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


def init_db() -> None:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    with connection() as conn:
        conn.executescript(SCHEMA)


def insert_classification(record: dict[str, Any]) -> None:
    with connection() as conn:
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


def row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    data = dict(row)
    data["top_predictions"] = json.loads(data["top_predictions"])
    return data


def list_classifications(
    category: str | None = None,
    query: str | None = None,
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

    with connection() as conn:
        total = conn.execute(f"SELECT COUNT(*) FROM classifications {where}", params).fetchone()[0]
        rows = conn.execute(
            f"""
            SELECT * FROM classifications {where}
            ORDER BY created_at DESC, rowid DESC
            LIMIT ? OFFSET ?
            """,
            [*params, limit, offset],
        ).fetchall()
    return [row_to_dict(row) for row in rows], int(total)


def get_classification(record_id: str) -> dict[str, Any] | None:
    with connection() as conn:
        row = conn.execute("SELECT * FROM classifications WHERE id = ?", (record_id,)).fetchone()
    return row_to_dict(row) if row else None


def delete_classification(record_id: str) -> str | None:
    """Delete one record, returning its stored image filename."""
    with connection() as conn:
        row = conn.execute("SELECT image_filename FROM classifications WHERE id = ?", (record_id,)).fetchone()
        if row is None:
            return None
        conn.execute("DELETE FROM classifications WHERE id = ?", (record_id,))
    return str(row["image_filename"])


def delete_all_classifications() -> list[str]:
    """Delete every record, returning the image filenames so files can be removed."""
    with connection() as conn:
        rows = conn.execute("SELECT image_filename FROM classifications").fetchall()
        conn.execute("DELETE FROM classifications")
    return [str(row["image_filename"]) for row in rows]


def count_classifications() -> int:
    with connection() as conn:
        return int(conn.execute("SELECT COUNT(*) FROM classifications").fetchone()[0])


def count_by_category() -> dict[str, int]:
    with connection() as conn:
        rows = conn.execute(
            "SELECT category, COUNT(*) AS n FROM classifications GROUP BY category"
        ).fetchall()
    return {str(row["category"]): int(row["n"]) for row in rows}
