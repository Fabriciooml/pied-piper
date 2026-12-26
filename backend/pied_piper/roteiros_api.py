"""HTTP endpoints for Roteiros. Anyone with a link can read one; any logged-in member can change it."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi_component.auth import AuthenticatedUser, require_scopes
from pydantic import BaseModel, Field
from python_components import Component

from pied_piper.roteiros import DesfileNotFound, EntryNotFound, RoteiroNotFound
from pied_piper.settings import Settings

Member = Annotated[AuthenticatedUser, Depends(require_scopes("member"))]


class NewRoteiro(BaseModel):
    title: str = Field(min_length=1, max_length=80)


class NewEntry(BaseModel):
    pbh_id: int


class EntryChange(BaseModel):
    note: str | None = Field(default=None, max_length=500)
    done: bool | None = None
    stay_minutes: int | None = Field(default=None, ge=15, le=360)


class Order(BaseModel):
    entry_ids: list[int]


class RoteirosApi(Component):
    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.settings = settings
        self.roteiros = None  # injected: Roteiros

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    def routes(self) -> APIRouter:
        router = APIRouter(prefix="/api/roteiros", tags=["roteiros"])

        def check_id(roteiro_id: str) -> str:
            try:
                return str(UUID(roteiro_id))
            except ValueError:
                raise HTTPException(status_code=404, detail="Roteiro não encontrado") from None

        def missing(error: Exception) -> HTTPException:
            texts = {
                RoteiroNotFound: "Roteiro não encontrado",
                EntryNotFound: "Item não encontrado",
                DesfileNotFound: "Esse desfile não está na programação",
            }
            return HTTPException(status_code=404, detail=texts[type(error)])

        # Reading: open to anyone who has the link.
        @router.get("/{roteiro_id}")
        async def get_roteiro(roteiro_id: str) -> dict:
            roteiro_id = check_id(roteiro_id)
            try:
                return await self.roteiros.get(roteiro_id)
            except RoteiroNotFound as error:
                raise missing(error) from None

        # Everything below needs a login.
        @router.get("")
        async def list_roteiros(user: Member) -> list[dict]:
            return await self.roteiros.list_for_edition(self.settings.edition_year)

        @router.post("", status_code=201)
        async def create_roteiro(body: NewRoteiro, user: Member) -> dict:
            return await self.roteiros.create(
                body.title.strip(), self.settings.edition_year, user.user_id
            )

        @router.patch("/{roteiro_id}", status_code=204)
        async def rename_roteiro(roteiro_id: str, body: NewRoteiro, user: Member) -> None:
            roteiro_id = check_id(roteiro_id)
            try:
                await self.roteiros.rename(roteiro_id, body.title.strip(), user.user_id)
            except RoteiroNotFound as error:
                raise missing(error) from None

        @router.delete("/{roteiro_id}", status_code=204)
        async def delete_roteiro(roteiro_id: str, user: Member) -> None:
            roteiro_id = check_id(roteiro_id)
            try:
                owner = await self.roteiros.owner_id(roteiro_id)
                if owner != user.user_id and "admin" not in user.scopes:
                    raise HTTPException(
                        status_code=403, detail="Só quem criou ou um admin apaga o roteiro"
                    )
                await self.roteiros.delete(roteiro_id)
            except RoteiroNotFound as error:
                raise missing(error) from None

        @router.post("/{roteiro_id}/entries", status_code=201)
        async def add_entry(roteiro_id: str, body: NewEntry, user: Member) -> dict:
            roteiro_id = check_id(roteiro_id)
            try:
                await self.roteiros.add_entry(roteiro_id, body.pbh_id, user.user_id)
            except (RoteiroNotFound, DesfileNotFound) as error:
                raise missing(error) from None
            return await self.roteiros.get(roteiro_id)

        @router.patch("/{roteiro_id}/entries/{entry_id}", status_code=204)
        async def change_entry(
            roteiro_id: str, entry_id: int, body: EntryChange, user: Member
        ) -> None:
            roteiro_id = check_id(roteiro_id)
            try:
                await self.roteiros.update_entry(
                    roteiro_id,
                    entry_id,
                    user.user_id,
                    note=body.note,
                    done=body.done,
                    stay_minutes=body.stay_minutes,
                )
            except (RoteiroNotFound, EntryNotFound) as error:
                raise missing(error) from None

        @router.delete("/{roteiro_id}/entries/{entry_id}", status_code=204)
        async def remove_entry(roteiro_id: str, entry_id: int, user: Member) -> None:
            roteiro_id = check_id(roteiro_id)
            try:
                await self.roteiros.remove_entry(roteiro_id, entry_id, user.user_id)
            except (RoteiroNotFound, EntryNotFound) as error:
                raise missing(error) from None

        @router.put("/{roteiro_id}/order", status_code=204)
        async def reorder(roteiro_id: str, body: Order, user: Member) -> None:
            roteiro_id = check_id(roteiro_id)
            try:
                await self.roteiros.reorder(roteiro_id, body.entry_ids, user.user_id)
            except RoteiroNotFound as error:
                raise missing(error) from None

        return router
