"""
SQLite database setup and helper functions.
"""
import aiosqlite
import json
from pathlib import Path
from config import settings

DB_PATH = settings.SQLITE_DB_PATH


async def init_db():
    """Create all tables on startup."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript("""
            CREATE TABLE IF NOT EXISTS documents (
                id          TEXT PRIMARY KEY,
                name        TEXT NOT NULL,
                type        TEXT,
                size_bytes  INTEGER DEFAULT 0,
                chunk_count INTEGER DEFAULT 0,
                tags        TEXT DEFAULT '[]',
                scope       TEXT DEFAULT 'org',
                team        TEXT DEFAULT 'general',
                uploader_id TEXT DEFAULT 'admin',
                status      TEXT DEFAULT 'processing',
                created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS users (
                id          TEXT PRIMARY KEY,
                name        TEXT NOT NULL,
                location    TEXT DEFAULT 'Hyderabad',
                department  TEXT DEFAULT 'General',
                team        TEXT DEFAULT 'general',
                role        TEXT DEFAULT 'employee',
                created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS queries (
                id          TEXT PRIMARY KEY,
                question    TEXT NOT NULL,
                answer      TEXT,
                sources     TEXT DEFAULT '[]',
                user_id     TEXT,
                latency_ms  INTEGER DEFAULT 0,
                helpful     INTEGER DEFAULT -1,
                created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS chunks (
                id          TEXT PRIMARY KEY,
                doc_id      TEXT NOT NULL,
                doc_name    TEXT NOT NULL,
                chunk_index INTEGER,
                page        INTEGER,
                scope       TEXT,
                team        TEXT,
                uploader_id TEXT,
                text        TEXT,
                embedding   TEXT,  -- JSON array
                created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        """)

        # Insert default users if not exists
        await db.execute("""
            INSERT OR IGNORE INTO users (id, name, location, department, team, role)
            VALUES
                ('user_001', 'Chiranjeevi', 'Hyderabad', 'Engineering', 'backend', 'employee'),
                ('user_002', 'Priya Sharma', 'Bangalore', 'HR', 'hr', 'admin'),
                ('user_003', 'Raj Kumar', 'Chennai', 'Finance', 'finance', 'employee'),
                ('user_005', 'Vikram Singh', 'Mumbai', 'Sales', 'sales', 'employee')
        """)
        await db.commit()


async def get_db():
    return aiosqlite.connect(DB_PATH)


async def fetch_one(query: str, params: tuple = ()):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(query, params) as cursor:
            row = await cursor.fetchone()
            return dict(row) if row else None


async def fetch_all(query: str, params: tuple = ()):
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(query, params) as cursor:
            rows = await cursor.fetchall()
            return [dict(r) for r in rows]


async def execute(query: str, params: tuple = ()):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(query, params)
        await db.commit()
