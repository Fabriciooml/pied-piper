"""Imports the official PBH data into a new Snapshot."""

import hashlib
import json
import logging
import time
from dataclasses import asdict, dataclass

from python_components import Component

from pied_piper import store
from pied_piper.settings import Settings
from pied_piper.source import DesfileRecord, fetch_features, parse_features

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class ImportResult:
    snapshot_id: int
    desfile_count: int
    unchanged: bool  # PBH data is identical to the previous Snapshot


def content_hash(records: list[DesfileRecord]) -> str:
    payload = json.dumps([asdict(r) for r in records], sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(payload.encode()).hexdigest()


class Importer(Component):
    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.settings = settings
        self.database = None  # injected: PostgresComponent
        self.metrics = None  # injected: prometheus Metrics

    async def start(self) -> None:
        # After a restart the "age of the last good import" metric must not reset to zero.
        async with self.database.session() as session:
            latest = await store.latest_ok_snapshot(session)
        if latest:
            self._success_time().set(latest.finished_at.timestamp())
            self._count().set(latest.desfile_count)

    async def shutdown(self) -> None:
        pass

    def _success_time(self):
        return self.metrics.gauge(
            "last_import_success_timestamp_seconds", "When PBH data was last imported successfully"
        )

    def _count(self):
        return self.metrics.gauge("last_import_desfiles", "Desfiles in the last successful import")

    def _outcomes(self):
        return self.metrics.counter("imports_total", "Import attempts", labelnames=["outcome"])

    async def is_due(self) -> bool:
        """True when there is no good Snapshot yet, or the latest one is older than the interval."""
        async with self.database.session() as session:
            latest = await store.latest_ok_snapshot(session)
        if latest is None:
            return True
        age_hours = (time.time() - latest.finished_at.timestamp()) / 3600
        return age_hours >= self.settings.import_interval_hours

    async def run_import(self) -> ImportResult:
        """Download, check and store one Snapshot. A failure is recorded and re-raised."""
        source = self.settings.source_layer if self.settings.source_kind == "wfs" else "file"
        async with self.database.session() as session:
            snapshot_id = await store.start_snapshot(session, self.settings.edition_year, source)
        try:
            records = parse_features(await fetch_features(self.settings))
            await self._check_plausible(records)
            digest = content_hash(records)
            async with self.database.session() as session:
                previous = await store.previous_content_hash(session, snapshot_id)
                await store.finish_snapshot(session, snapshot_id, records, digest)
        except Exception as error:
            async with self.database.session() as session:
                await store.fail_snapshot(session, snapshot_id, repr(error))
            self._outcomes().labels(outcome="failed").inc()
            log.exception("Import failed (snapshot %s)", snapshot_id)
            raise

        self._outcomes().labels(outcome="ok").inc()
        self._success_time().set(time.time())
        self._count().set(len(records))
        result = ImportResult(snapshot_id, len(records), unchanged=(previous == digest))
        log.info("Import ok: %s", result)
        return result

    async def _check_plausible(self, records: list[DesfileRecord]) -> None:
        """Refuse an empty or suspiciously small download, so a broken PBH layer never replaces good data."""
        if not records:
            raise ValueError("PBH returned no Desfiles")
        async with self.database.session() as session:
            latest = await store.latest_ok_snapshot(session)
        if latest and len(records) < latest.desfile_count * self.settings.import_min_ratio:
            raise ValueError(
                f"PBH returned {len(records)} Desfiles, but the last good import had "
                f"{latest.desfile_count}"
            )
