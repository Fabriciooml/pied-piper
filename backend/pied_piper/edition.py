"""Describes the Edição (year of Carnaval) the app is showing, and how fresh its data is."""

import time

from fastapi import APIRouter
from pydantic import BaseModel
from python_components import Component

from pied_piper import store
from pied_piper.settings import Settings

STALE_AFTER_HOURS = 36


class Edition(BaseModel):
    year: int
    provisional: bool
    source: str
    updated_at: str | None  # when PBH data was last imported (ISO), None before the first import
    stale: bool  # the last good import is older than STALE_AFTER_HOURS (or missing)


class EditionInfo(Component):
    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.settings = settings
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    def routes(self) -> APIRouter:
        router = APIRouter(prefix="/api", tags=["edition"])

        @router.get("/edition", response_model=Edition)
        async def get_edition() -> Edition:
            async with self.database.session() as session:
                snapshot = await store.latest_ok_snapshot(session)
            age_hours = (
                (time.time() - snapshot.finished_at.timestamp()) / 3600 if snapshot else None
            )
            return Edition(
                year=self.settings.edition_year,
                provisional=self.settings.provisional,
                source=self.settings.source_name,
                updated_at=snapshot.finished_at.isoformat() if snapshot else None,
                stale=age_hours is None or age_hours > STALE_AFTER_HOURS,
            )

        @router.get("/health")
        def health() -> dict[str, str]:
            return {"status": "ok"}

        return router
