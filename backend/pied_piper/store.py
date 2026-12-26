"""The SQL for reading and writing Snapshots, Blocos and Desfiles. No business rules here."""

from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from pied_piper.names import normalize_name
from pied_piper.source import DesfileRecord


@dataclass(frozen=True)
class SnapshotInfo:
    id: int
    edition_year: int
    finished_at: datetime
    desfile_count: int


async def latest_ok_snapshot(session: AsyncSession) -> SnapshotInfo | None:
    row = (
        await session.execute(
            text(
                "SELECT id, edition_year, finished_at, desfile_count FROM snapshot "
                "WHERE status = 'ok' ORDER BY finished_at DESC, id DESC LIMIT 1"
            )
        )
    ).first()
    return SnapshotInfo(*row) if row else None


async def start_snapshot(session: AsyncSession, edition_year: int, source: str) -> int:
    return (
        await session.execute(
            text(
                "INSERT INTO snapshot (edition_year, source, status) "
                "VALUES (:year, :source, 'running') RETURNING id"
            ),
            {"year": edition_year, "source": source},
        )
    ).scalar_one()


async def fail_snapshot(session: AsyncSession, snapshot_id: int, error: str) -> None:
    await session.execute(
        text(
            "UPDATE snapshot SET status = 'failed', finished_at = now(), error = :error WHERE id = :id"
        ),
        {"id": snapshot_id, "error": error[:2000]},
    )


async def previous_content_hash(session: AsyncSession, before_id: int) -> str | None:
    return (
        await session.execute(
            text(
                "SELECT content_hash FROM snapshot WHERE status = 'ok' AND id < :id "
                "ORDER BY id DESC LIMIT 1"
            ),
            {"id": before_id},
        )
    ).scalar()


async def finish_snapshot(
    session: AsyncSession,
    snapshot_id: int,
    records: list[DesfileRecord],
    content_hash: str,
) -> None:
    """Store the Desfiles of a Snapshot and mark it ok. Runs in one transaction."""
    bloco_ids: dict[str, int] = {}
    for record in records:
        key = normalize_name(record.bloco)
        if key in bloco_ids:
            continue
        merged = (
            await session.execute(
                text("SELECT bloco_id FROM bloco_alias WHERE name_key = :key"), {"key": key}
            )
        ).scalar()
        if merged is not None:  # an Admin merged this name into another Bloco
            bloco_ids[key] = merged
            continue
        bloco_ids[key] = (
            await session.execute(
                text(
                    "INSERT INTO bloco (name_key, name) VALUES (:key, :name) "
                    "ON CONFLICT (name_key) DO UPDATE SET name = EXCLUDED.name RETURNING id"
                ),
                {"key": key, "name": record.bloco},
            )
        ).scalar_one()

    await session.execute(
        text(
            "INSERT INTO desfile (snapshot_id, pbh_id, bloco_id, date, time, address, "
            "neighborhood, lat, lng) VALUES (:snapshot_id, :pbh_id, :bloco_id, :date, :time, "
            ":address, :neighborhood, :lat, :lng) ON CONFLICT (snapshot_id, pbh_id) DO NOTHING"
        ),
        [
            {
                "snapshot_id": snapshot_id,
                "pbh_id": r.pbh_id,
                "bloco_id": bloco_ids[normalize_name(r.bloco)],
                "date": date.fromisoformat(r.date),
                "time": r.time,
                "address": r.address,
                "neighborhood": r.neighborhood,
                "lat": r.lat,
                "lng": r.lng,
            }
            for r in records
        ],
    )
    await session.execute(
        text(
            "UPDATE snapshot SET status = 'ok', finished_at = now(), "
            "desfile_count = (SELECT count(*) FROM desfile WHERE snapshot_id = :id), "
            "content_hash = :hash WHERE id = :id"
        ),
        {"id": snapshot_id, "hash": content_hash},
    )


async def list_desfiles(session: AsyncSession, snapshot_id: int, day: str | None) -> list[dict]:
    query = (
        "SELECT d.pbh_id AS id, b.id AS bloco_id, b.name AS bloco, d.date::text AS date, d.time, d.address, "
        "d.neighborhood, d.lat, d.lng, "
        "COALESCE((SELECT array_agg(t.value ORDER BY t.value) FROM bloco_tag t "
        "WHERE t.bloco_id = b.id AND t.kind = 'style'), '{}') AS styles, "
        "EXISTS (SELECT 1 FROM bloco_tag t WHERE t.bloco_id = b.id AND t.kind = 'lgbt') AS lgbt_friendly "
        "FROM desfile d JOIN bloco b ON b.id = d.bloco_id "
        "WHERE d.snapshot_id = :snapshot_id"
    )
    params: dict = {"snapshot_id": snapshot_id}
    if day is not None:
        query += " AND d.date = :day"
        params["day"] = date.fromisoformat(day)
    query += " ORDER BY d.date, d.time, b.name, d.pbh_id"
    return [dict(row._mapping) for row in await session.execute(text(query), params)]


async def recent_snapshots(session: AsyncSession, limit: int = 20) -> list[dict]:
    rows = await session.execute(
        text(
            "SELECT id, edition_year, source, started_at, finished_at, status, desfile_count, error "
            "FROM snapshot ORDER BY id DESC LIMIT :limit"
        ),
        {"limit": limit},
    )
    return [
        {
            **row._mapping,
            "started_at": row.started_at.isoformat(),
            "finished_at": row.finished_at.isoformat() if row.finished_at else None,
        }
        for row in rows
    ]
