"""HTTP endpoints for Tags, and for the Admin tools that find and merge duplicate Blocos."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi_component.auth import AuthenticatedUser, require_scopes
from pydantic import BaseModel
from python_components import Component

from pied_piper.duplicates import MergeError
from pied_piper.tags import (
    TAG_STYLES,
    BlocoNotFound,
    InvalidTag,
    NotYourTag,
    TagNotFound,
)

Member = Annotated[AuthenticatedUser, Depends(require_scopes("member"))]
Admin = Annotated[AuthenticatedUser, Depends(require_scopes("admin"))]


class NewTag(BaseModel):
    kind: Literal["style", "lgbt"]
    value: str


class MergeRequest(BaseModel):
    keep_id: int
    drop_id: int


class Pair(BaseModel):
    first_id: int
    second_id: int


class TagsApi(Component):
    def __init__(self) -> None:
        super().__init__()
        self.tags = None  # injected: Tags
        self.duplicates = None  # injected: Duplicates

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    def routes(self) -> APIRouter:
        router = APIRouter(prefix="/api", tags=["tags"])

        def not_found() -> HTTPException:
            return HTTPException(status_code=404, detail="Bloco não encontrado")

        @router.get("/tag-options")
        async def tag_options() -> dict[str, list[str]]:
            return {"styles": list(TAG_STYLES)}

        # Reading is open: tags are shown to everyone, labelled as added by users.
        @router.get("/blocos/{bloco_id}/tags")
        async def list_tags(bloco_id: int) -> list[dict]:
            try:
                return await self.tags.list_for_bloco(bloco_id)
            except BlocoNotFound:
                raise not_found() from None

        @router.post("/blocos/{bloco_id}/tags", status_code=201)
        async def add_tag(bloco_id: int, body: NewTag, user: Member) -> list[dict]:
            try:
                await self.tags.add(bloco_id, body.kind, body.value, user.user_id)
                return await self.tags.list_for_bloco(bloco_id)
            except BlocoNotFound:
                raise not_found() from None
            except InvalidTag:
                raise HTTPException(status_code=422, detail="Essa marcação não existe") from None

        @router.delete("/blocos/{bloco_id}/tags/{tag_id}", status_code=204)
        async def remove_tag(bloco_id: int, tag_id: int, user: Member) -> None:
            try:
                await self.tags.remove(
                    bloco_id, tag_id, user.user_id, is_admin="admin" in user.scopes
                )
            except TagNotFound:
                raise HTTPException(status_code=404, detail="Marcação não encontrada") from None
            except NotYourTag:
                raise HTTPException(
                    status_code=403, detail="Só quem marcou, ou um admin, pode tirar a marcação"
                ) from None

        admin = APIRouter(prefix="/admin")

        @admin.get("/duplicates")
        async def list_duplicates(user: Admin) -> list[dict]:
            return await self.duplicates.list_candidates()

        @admin.post("/blocos/merge", status_code=204)
        async def merge(body: MergeRequest, user: Admin) -> None:
            try:
                await self.duplicates.merge(body.keep_id, body.drop_id)
            except MergeError as error:
                raise HTTPException(status_code=422, detail=str(error)) from None

        @admin.post("/duplicates/dismiss", status_code=204)
        async def dismiss(body: Pair, user: Admin) -> None:
            await self.duplicates.dismiss(body.first_id, body.second_id)

        router.include_router(admin)
        return router
