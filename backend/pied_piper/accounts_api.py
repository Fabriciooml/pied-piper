"""HTTP endpoints for accounts: who am I, Invite redemption, and the Admin tools."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from fastapi_component.auth import AuthenticatedUser, require_scopes
from pydantic import BaseModel, Field
from python_components import Component

from pied_piper import store
from pied_piper.accounts import InviteInvalid, UsernameTaken
from pied_piper.settings import Settings

Member = Annotated[AuthenticatedUser, Depends(require_scopes("member"))]
Admin = Annotated[AuthenticatedUser, Depends(require_scopes("admin"))]


class Me(BaseModel):
    username: str
    is_admin: bool


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)


class InviteCreated(BaseModel):
    token: str  # shown once; the link is /convite/<token>
    expires_at: str


class AccountsApi(Component):
    def __init__(self, settings: Settings) -> None:
        super().__init__()
        self.settings = settings
        self.accounts = None  # injected: AccountStore
        self.importer = None  # injected: Importer
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    def routes(self) -> APIRouter:
        router = APIRouter(prefix="/api", tags=["accounts"])

        @router.get("/me", response_model=Me)
        async def me(user: Member) -> Me:
            account = await self.accounts.get_by_id(user.user_id)
            if account is None or not account.is_active:
                raise HTTPException(status_code=401, detail="Conta indisponível")
            return Me(username=account.username, is_admin=account.is_admin)

        @router.get("/invites/{token}")
        async def check_invite(token: str) -> dict[str, bool]:
            if not await self.accounts.invite_is_valid(token):
                raise HTTPException(status_code=404, detail="Convite inválido ou expirado")
            return {"valid": True}

        @router.post("/invites/{token}/accept", status_code=201, response_model=Me)
        async def accept_invite(token: str, body: Credentials) -> Me:
            try:
                account = await self.accounts.redeem_invite(token, body.username, body.password)
            except InviteInvalid:
                raise HTTPException(
                    status_code=404, detail="Convite inválido ou expirado"
                ) from None
            except UsernameTaken:
                raise HTTPException(
                    status_code=409, detail="Esse nome de usuário já existe"
                ) from None
            return Me(username=account.username, is_admin=False)

        admin = APIRouter(prefix="/admin", dependencies=[Depends(require_scopes("admin"))])

        @admin.post("/invites", status_code=201, response_model=InviteCreated)
        async def create_invite(
            user: Admin,
        ) -> InviteCreated:
            token, expires_at = await self.accounts.create_invite(
                user.user_id, self.settings.invite_days
            )
            return InviteCreated(token=token, expires_at=expires_at.isoformat())

        @admin.get("/accounts")
        async def list_accounts() -> list[dict]:
            return await self.accounts.list_accounts()

        @admin.get("/snapshots")
        async def list_snapshots() -> list[dict]:
            async with self.database.session() as session:
                return await store.recent_snapshots(session)

        @admin.post("/pull")
        async def pull_now() -> dict:
            try:
                result = await self.importer.run_import()
            except Exception as error:
                raise HTTPException(
                    status_code=502, detail=f"A importação falhou: {error}"
                ) from error
            return {
                "snapshot_id": result.snapshot_id,
                "desfile_count": result.desfile_count,
                "unchanged": result.unchanged,
            }

        router.include_router(admin)
        return router
