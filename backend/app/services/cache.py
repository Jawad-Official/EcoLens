import json
import sqlite3
import time
from pathlib import Path
from typing import Any


class ResponseCache:
    def __init__(self, db_path: str, ttl_seconds: int) -> None:
        self.db_path = db_path
        self.ttl_seconds = ttl_seconds
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self.db_path)

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS responses (
                    cache_key TEXT PRIMARY KEY,
                    payload TEXT NOT NULL,
                    created_at REAL NOT NULL
                )
                """
            )

    def get(self, key: str, allow_stale: bool = False) -> tuple[Any, bool] | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT payload, created_at FROM responses WHERE cache_key = ?",
                (key,),
            ).fetchone()
        if row is None:
            return None

        payload, created_at = row
        stale = (time.time() - created_at) > self.ttl_seconds
        if stale and not allow_stale:
            return None
        return json.loads(payload), stale

    def set(self, key: str, payload: Any) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO responses (cache_key, payload, created_at)
                VALUES (?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                    payload = excluded.payload,
                    created_at = excluded.created_at
                """,
                (key, json.dumps(payload), time.time()),
            )

