#!/usr/bin/env python3
"""Migrate EcoSort AI data from SQLite to PostgreSQL.

Usage:
  # Local dev: migrate local SQLite to remote Postgres
  python migrate_sqlite_to_pg.py --sqlite backend/database/ecosort.db --pg-url "postgresql+asyncpg://user:pass@host/db"

  # Or set DATABASE_URL env var and run:
  DATABASE_URL="postgresql+asyncpg://..." python migrate_sqlite_to_pg.py --sqlite backend/database/ecosort.db
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sqlite3
import sys
from pathlib import Path
from urllib.parse import urlparse


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Migrate SQLite → PostgreSQL")
    p.add_argument("--sqlite", required=True, help="Path to SQLite database file")
    p.add_argument("--pg-url", help="PostgreSQL DSN (or use DATABASE_URL env)")
    p.add_argument("--batch-size", type=int, default=100, help="Batch size for inserts")
    p.add_argument("--dry-run", action="store_true", help="Print what would be done")
    return p.parse_args()


def get_pg_url(args: argparse.Namespace) -> str:
    if args.pg_url:
        return args.pg_url
    url = os.getenv("DATABASE_URL")
    if not url:
        sys.exit("Error: Provide --pg-url or set DATABASE_URL environment variable")
    return url


def sqlite_connect(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    return conn


async def migrate(sqlite_path: str, pg_url: str, batch_size: int, dry_run: bool) -> None:
    # Parse Postgres URL
    parsed = urlparse(pg_url)
    if parsed.scheme not in ("postgresql", "postgres", "postgresql+asyncpg"):
        sys.exit(f"Expected postgresql:// URL, got {parsed.scheme}")

    import asyncpg

    # Connect to SQLite
    sqlite_conn = sqlite_connect(sqlite_path)

    # Connect to Postgres
    pg_pool = await asyncpg.create_pool(
        host=parsed.hostname,
        port=parsed.port or 5432,
        database=parsed.path.lstrip("/"),
        user=parsed.username,
        password=parsed.password,
        min_size=1,
        max_size=5,
    )

    try:
        # Create schema in Postgres
        schema = """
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
        if not dry_run:
            async with pg_pool.acquire() as conn:
                await conn.execute(schema)
            print("✓ Postgres schema created")
        else:
            print("[dry-run] Would create Postgres schema")

        # Count rows in SQLite
        total = sqlite_conn.execute("SELECT COUNT(*) FROM classifications").fetchone()[0]
        print(f"Found {total} records in SQLite")

        if total == 0:
            print("Nothing to migrate")
            return

        # Fetch all rows from SQLite
        rows = sqlite_conn.execute("""
            SELECT id, image_filename, original_filename, category, confidence,
                   top_predictions, model_mode, model_version, latency_ms, created_at
            FROM classifications
            ORDER BY created_at
        """).fetchall()

        # Batch insert into Postgres
        inserted = 0
        for i in range(0, len(rows), batch_size):
            batch = rows[i:i + batch_size]

            if dry_run:
                print(f"[dry-run] Would insert batch {i//batch_size + 1}: {len(batch)} records")
                inserted += len(batch)
                continue

            async with pg_pool.acquire() as conn:
                async with conn.transaction():
                    for row in batch:
                        await conn.execute(
                            """
                            INSERT INTO classifications (
                                id, image_filename, original_filename, category, confidence,
                                top_predictions, model_mode, model_version, latency_ms, created_at
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                            ON CONFLICT (id) DO NOTHING
                            """,
                            row["id"],
                            row["image_filename"],
                            row["original_filename"],
                            row["category"],
                            row["confidence"],
                            row["top_predictions"],  # already JSON string
                            row["model_mode"],
                            row["model_version"],
                            row["latency_ms"],
                            row["created_at"],
                        )
            inserted += len(batch)
            print(f"  Inserted {inserted}/{total}")

        print(f"✓ Migration complete: {inserted} records")

    finally:
        await pg_pool.close()
        sqlite_conn.close()


def main() -> None:
    args = parse_args()
    pg_url = get_pg_url(args)

    if not Path(args.sqlite).exists():
        sys.exit(f"SQLite file not found: {args.sqlite}")

    print(f"Migrating {args.sqlite} → {pg_url.split('@')[1] if '@' in pg_url else pg_url}")
    asyncio.run(migrate(args.sqlite, pg_url, args.batch_size, args.dry_run))


if __name__ == "__main__":
    main()