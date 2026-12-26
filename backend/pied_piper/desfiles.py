"""Desfiles: one appearance of a Bloco at a date, time and place (see CONTEXT.md).

Official 2026 data has only the Concentração point of each Desfile, so there is no route.
"""

from fastapi import APIRouter
from pydantic import BaseModel
from python_components import Component

from pied_piper import store


class Desfile(BaseModel):
    id: int
    bloco_id: int
    bloco: str
    date: str  # ISO date, e.g. 2026-02-14
    time: str  # HH:MM, local time (America/Sao_Paulo)
    address: str
    neighborhood: str
    lat: float
    lng: float
    # Unofficial: added by account holders, not by PBH.
    styles: list[str]
    lgbt_friendly: bool


class Desfiles(Component):
    """Serves the Desfiles of the latest good Snapshot under /api/desfiles."""

    def __init__(self) -> None:
        super().__init__()
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    def routes(self) -> APIRouter:
        router = APIRouter(prefix="/api/desfiles", tags=["desfiles"])

        @router.get("", response_model=list[Desfile])
        async def list_desfiles(date: str | None = None) -> list[dict]:
            async with self.database.session() as session:
                snapshot = await store.latest_ok_snapshot(session)
                if snapshot is None:
                    return []
                return await store.list_desfiles(session, snapshot.id, date)

        return router
