"""Plain SQL migrations: every migrations/NNN_*.sql file runs once, in name order, at startup."""

from pathlib import Path

from python_components import Component
from sqlalchemy import text

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"
# Two replicas starting together must not migrate at the same time.
ADVISORY_LOCK_KEY = 727_274


class Migrations(Component):
    def __init__(self) -> None:
        super().__init__()
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        async with self.database.session() as session:
            await session.execute(
                text("SELECT pg_advisory_xact_lock(:key)"), {"key": ADVISORY_LOCK_KEY}
            )
            await session.execute(
                text(
                    "CREATE TABLE IF NOT EXISTS schema_migration ("
                    "name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"
                )
            )
            applied = {
                row[0] for row in await session.execute(text("SELECT name FROM schema_migration"))
            }
            connection = await session.connection()
            raw = await connection.get_raw_connection()
            for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
                if path.name in applied:
                    continue
                # asyncpg's plain execute accepts a whole script with many statements.
                await raw.driver_connection.execute(path.read_text(encoding="utf-8"))
                await session.execute(
                    text("INSERT INTO schema_migration (name) VALUES (:name)"), {"name": path.name}
                )

    async def shutdown(self) -> None:
        pass
