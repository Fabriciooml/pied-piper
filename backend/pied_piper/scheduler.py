"""Runs the import in the background: at startup if data is missing or old, then when it becomes due."""

import asyncio
import logging

from python_components import Component

log = logging.getLogger(__name__)

CHECK_EVERY_SECONDS = 15 * 60
RETRY_AFTER_FAILURE_SECONDS = 60 * 60


class ImportScheduler(Component):
    def __init__(self) -> None:
        super().__init__()
        self.importer = None  # injected: Importer
        self._task: asyncio.Task | None = None

    async def start(self) -> None:
        self._task = asyncio.create_task(self._loop())

    async def shutdown(self) -> None:
        if self._task:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)

    async def _loop(self) -> None:
        while True:
            delay = CHECK_EVERY_SECONDS
            try:
                if await self.importer.is_due():
                    await self.importer.run_import()
            except Exception:  # noqa: BLE001 - the importer already logged and counted it; keep the loop alive
                delay = RETRY_AFTER_FAILURE_SECONDS
            await asyncio.sleep(delay)
