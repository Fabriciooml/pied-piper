"""Roteiros: shared itineraries (see CONTEXT.md). Every write is a small operation on one row,
and the last write wins.

Entries are shown in the order of their `position`. A new entry goes in by date and time among
the existing ones; reordering sets the positions explicitly.
"""

from datetime import datetime

from python_components import Component
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from pied_piper import store


class RoteiroNotFound(Exception):
    pass


class EntryNotFound(Exception):
    pass


class DesfileNotFound(Exception):
    """The Desfile is not in the latest Snapshot, so it cannot be added."""


ENTRY_SQL = """
SELECT e.id, e.pbh_id, e.position, e.note, e.stay_minutes, e.done, done_by.username AS done_by, adder.username AS added_by,
       d.date::text AS date, d.time, d.address, d.neighborhood, d.lat, d.lng, b.name AS bloco
FROM roteiro_entry e
JOIN account adder ON adder.id = e.added_by
LEFT JOIN account done_by ON done_by.id = e.done_by
LEFT JOIN desfile d ON d.pbh_id = e.pbh_id AND d.snapshot_id = :snapshot_id
LEFT JOIN bloco b ON b.id = d.bloco_id
WHERE e.roteiro_id = :roteiro_id
ORDER BY e.position, e.id
"""


async def _touch(session: AsyncSession, roteiro_id: str, account_id: str) -> None:
    await session.execute(
        text("UPDATE roteiro SET updated_at = now(), updated_by = :by WHERE id = :id"),
        {"id": roteiro_id, "by": account_id},
    )


async def _require_roteiro(session: AsyncSession, roteiro_id: str) -> None:
    found = (
        await session.execute(text("SELECT 1 FROM roteiro WHERE id = :id"), {"id": roteiro_id})
    ).first()
    if found is None:
        raise RoteiroNotFound(roteiro_id)


class Roteiros(Component):
    def __init__(self) -> None:
        super().__init__()
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    async def create(self, title: str, edition_year: int, account_id: str) -> dict:
        async with self.database.session() as session:
            roteiro_id = (
                await session.execute(
                    text(
                        "INSERT INTO roteiro (title, edition_year, created_by, updated_by) "
                        "VALUES (:t, :y, :a, :a) RETURNING id::text"
                    ),
                    {"t": title, "y": edition_year, "a": account_id},
                )
            ).scalar_one()
        return await self.get(roteiro_id)

    async def list_for_edition(self, edition_year: int) -> list[dict]:
        async with self.database.session() as session:
            rows = await session.execute(
                text(
                    "SELECT r.id::text AS id, r.title, r.edition_year, r.updated_at, u.username AS updated_by, "
                    "(SELECT count(*) FROM roteiro_entry e WHERE e.roteiro_id = r.id) AS entry_count "
                    "FROM roteiro r JOIN account u ON u.id = r.updated_by "
                    "WHERE r.edition_year = :y ORDER BY r.updated_at DESC"
                ),
                {"y": edition_year},
            )
            return [_with_iso(dict(row._mapping)) for row in rows]

    async def get(self, roteiro_id: str) -> dict:
        """A Roteiro with its entries, joined to the Desfiles of the latest Snapshot."""
        async with self.database.session() as session:
            row = (
                await session.execute(
                    text(
                        "SELECT r.id::text AS id, r.title, r.edition_year, r.created_at, r.updated_at, "
                        "u.username AS updated_by, c.username AS created_by "
                        "FROM roteiro r JOIN account u ON u.id = r.updated_by "
                        "JOIN account c ON c.id = r.created_by WHERE r.id = :id"
                    ),
                    {"id": roteiro_id},
                )
            ).first()
            if row is None:
                raise RoteiroNotFound(roteiro_id)
            snapshot = await store.latest_ok_snapshot(session)
            entries = await session.execute(
                text(ENTRY_SQL),
                {"roteiro_id": roteiro_id, "snapshot_id": snapshot.id if snapshot else -1},
            )
            roteiro = _with_iso(dict(row._mapping))
            roteiro["entries"] = [dict(e._mapping) for e in entries]
            return roteiro

    async def rename(self, roteiro_id: str, title: str, account_id: str) -> None:
        async with self.database.session() as session:
            await _require_roteiro(session, roteiro_id)
            await session.execute(
                text("UPDATE roteiro SET title = :t WHERE id = :id"), {"t": title, "id": roteiro_id}
            )
            await _touch(session, roteiro_id, account_id)

    async def delete(self, roteiro_id: str) -> None:
        async with self.database.session() as session:
            await _require_roteiro(session, roteiro_id)
            await session.execute(text("DELETE FROM roteiro WHERE id = :id"), {"id": roteiro_id})

    async def owner_id(self, roteiro_id: str) -> str:
        async with self.database.session() as session:
            owner = (
                await session.execute(
                    text("SELECT created_by::text FROM roteiro WHERE id = :id"), {"id": roteiro_id}
                )
            ).scalar()
        if owner is None:
            raise RoteiroNotFound(roteiro_id)
        return owner

    async def add_entry(self, roteiro_id: str, pbh_id: int, account_id: str) -> None:
        """Adds a Desfile in date and time order. Adding one that is already there changes nothing."""
        async with self.database.session() as session:
            await _require_roteiro(session, roteiro_id)
            snapshot = await store.latest_ok_snapshot(session)
            new = (
                await session.execute(
                    text(
                        "SELECT date::text AS date, time FROM desfile WHERE snapshot_id = :s AND pbh_id = :p"
                    ),
                    {"s": snapshot.id if snapshot else -1, "p": pbh_id},
                )
            ).first()
            if new is None:
                raise DesfileNotFound(pbh_id)

            existing = await session.execute(
                text(ENTRY_SQL), {"roteiro_id": roteiro_id, "snapshot_id": snapshot.id}
            )
            entries = [dict(e._mapping) for e in existing]
            if any(e["pbh_id"] == pbh_id for e in entries):
                return
            # Insert after every entry that is not later than the new one. Entries whose Desfile
            # left the programação have no date, so they stay where they are.
            index = 0
            for i, e in enumerate(entries):
                if e["date"] is not None and (e["date"], e["time"]) <= (new.date, new.time):
                    index = i + 1
            new_id = (
                await session.execute(
                    text(
                        "INSERT INTO roteiro_entry (roteiro_id, pbh_id, position, added_by) "
                        "VALUES (:r, :p, 0, :a) RETURNING id"
                    ),
                    {"r": roteiro_id, "p": pbh_id, "a": account_id},
                )
            ).scalar_one()
            order = [e["id"] for e in entries]
            order.insert(index, new_id)
            await _write_order(session, order)
            await _touch(session, roteiro_id, account_id)

    async def update_entry(
        self,
        roteiro_id: str,
        entry_id: int,
        account_id: str,
        *,
        note: str | None = None,
        done: bool | None = None,
        stay_minutes: int | None = None,
    ) -> None:
        async with self.database.session() as session:
            await _require_roteiro(session, roteiro_id)
            if note is not None:
                await self._set(session, roteiro_id, entry_id, "note = :note", {"note": note})
            if stay_minutes is not None:
                await self._set(
                    session, roteiro_id, entry_id, "stay_minutes = :stay", {"stay": stay_minutes}
                )
            if done is not None:
                await self._set(
                    session,
                    roteiro_id,
                    entry_id,
                    "done = :done, done_by = :by",
                    {"done": done, "by": account_id if done else None},
                )
            await _touch(session, roteiro_id, account_id)

    @staticmethod
    async def _set(
        session: AsyncSession, roteiro_id: str, entry_id: int, assignment: str, values: dict
    ) -> None:
        result = await session.execute(
            text(f"UPDATE roteiro_entry SET {assignment} WHERE id = :id AND roteiro_id = :r"),
            {**values, "id": entry_id, "r": roteiro_id},
        )
        if result.rowcount == 0:
            raise EntryNotFound(entry_id)

    async def remove_entry(self, roteiro_id: str, entry_id: int, account_id: str) -> None:
        async with self.database.session() as session:
            await _require_roteiro(session, roteiro_id)
            result = await session.execute(
                text("DELETE FROM roteiro_entry WHERE id = :id AND roteiro_id = :r"),
                {"id": entry_id, "r": roteiro_id},
            )
            if result.rowcount == 0:
                raise EntryNotFound(entry_id)
            await _touch(session, roteiro_id, account_id)

    async def reorder(self, roteiro_id: str, entry_ids: list[int], account_id: str) -> None:
        """Puts the listed entries first, in that order. Entries not listed keep their order after them."""
        async with self.database.session() as session:
            await _require_roteiro(session, roteiro_id)
            current = [
                row[0]
                for row in await session.execute(
                    text(
                        "SELECT id FROM roteiro_entry WHERE roteiro_id = :r ORDER BY position, id"
                    ),
                    {"r": roteiro_id},
                )
            ]
            listed = [i for i in dict.fromkeys(entry_ids) if i in current]
            await _write_order(session, listed + [i for i in current if i not in listed])
            await _touch(session, roteiro_id, account_id)


async def _write_order(session: AsyncSession, entry_ids: list[int]) -> None:
    for position, entry_id in enumerate(entry_ids):
        await session.execute(
            text("UPDATE roteiro_entry SET position = :p WHERE id = :id"),
            {"p": position, "id": entry_id},
        )


def _with_iso(row: dict) -> dict:
    return {k: v.isoformat() if isinstance(v, datetime) else v for k, v in row.items()}
