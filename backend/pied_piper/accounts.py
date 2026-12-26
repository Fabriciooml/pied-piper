"""Accounts, Invites and login sessions, stored in Postgres.

This component also implements the UserStore and RefreshTokenStore protocols that
fastapi-component's JWTAuth plugin consumes. The plugin calls the login name "email";
here it holds the username.
"""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from fastapi_component.auth import RefreshTokenRecord, hash_password
from python_components import Component
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError


class UsernameTaken(Exception):
    pass


class InviteInvalid(Exception):
    """The Invite does not exist, was already used, or has expired."""


@dataclass(frozen=True)
class Account:
    """An account, shaped the way the JWTAuth plugin expects (AuthUser protocol)."""

    user_id: str
    username: str
    password_hash: str
    is_admin: bool
    is_active: bool

    @property
    def email(self) -> str:  # the plugin's name for the login identifier
        return self.username

    @property
    def scopes(self) -> tuple[str, ...]:
        return ("member", "admin") if self.is_admin else ("member",)


def hash_secret(value: str) -> str:
    """sha256 of a random secret (Invites). Fine because the secrets are long and random."""
    return hashlib.sha256(value.encode()).hexdigest()


def _account(row) -> Account:
    return Account(str(row.id), row.username, row.password_hash, row.is_admin, row.is_active)


ACCOUNT_COLUMNS = "id, username, password_hash, is_admin, is_active"


class AccountStore(Component):
    def __init__(self) -> None:
        super().__init__()
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    # --- UserStore protocol -------------------------------------------------

    async def get_by_email(self, email: str) -> Account | None:
        return await self.get_by_username(email)

    async def get_by_id(self, user_id: str) -> Account | None:
        async with self.database.session() as session:
            row = (
                await session.execute(
                    text(f"SELECT {ACCOUNT_COLUMNS} FROM account WHERE id = :id"), {"id": user_id}
                )
            ).first()
        return _account(row) if row else None

    # --- accounts -----------------------------------------------------------

    async def get_by_username(self, username: str) -> Account | None:
        async with self.database.session() as session:
            row = (
                await session.execute(
                    text(
                        f"SELECT {ACCOUNT_COLUMNS} FROM account WHERE lower(username) = lower(:u)"
                    ),
                    {"u": username},
                )
            ).first()
        return _account(row) if row else None

    async def create_account(
        self, username: str, password: str, *, is_admin: bool = False
    ) -> Account:
        try:
            async with self.database.session() as session:
                row = (
                    await session.execute(
                        text(
                            "INSERT INTO account (username, password_hash, is_admin) "
                            f"VALUES (:u, :h, :a) RETURNING {ACCOUNT_COLUMNS}"
                        ),
                        {"u": username, "h": hash_password(password), "a": is_admin},
                    )
                ).one()
        except IntegrityError as error:
            raise UsernameTaken(username) from error
        return _account(row)

    async def list_accounts(self) -> list[dict]:
        async with self.database.session() as session:
            rows = await session.execute(
                text(
                    "SELECT username, is_admin, is_active, created_at FROM account ORDER BY created_at"
                )
            )
            return [dict(row._mapping) for row in rows]

    # --- Invites ------------------------------------------------------------

    async def create_invite(self, created_by: str, days: int) -> tuple[str, datetime]:
        """Returns the secret (shown once, never stored) and when it expires."""
        secret = secrets.token_urlsafe(24)
        expires_at = datetime.now(UTC) + timedelta(days=days)
        async with self.database.session() as session:
            await session.execute(
                text(
                    "INSERT INTO invite (token_hash, created_by, expires_at) VALUES (:h, :by, :exp)"
                ),
                {"h": hash_secret(secret), "by": created_by, "exp": expires_at},
            )
        return secret, expires_at

    async def invite_is_valid(self, secret: str) -> bool:
        async with self.database.session() as session:
            return (
                await session.execute(
                    text(
                        "SELECT 1 FROM invite WHERE token_hash = :h AND used_at IS NULL "
                        "AND expires_at > now()"
                    ),
                    {"h": hash_secret(secret)},
                )
            ).first() is not None

    async def redeem_invite(self, secret: str, username: str, password: str) -> Account:
        """Create an account from a valid Invite and use the Invite up, in one transaction."""
        try:
            async with self.database.session() as session:
                invite_id = (
                    await session.execute(
                        text(
                            "SELECT id FROM invite WHERE token_hash = :h AND used_at IS NULL "
                            "AND expires_at > now() FOR UPDATE"
                        ),
                        {"h": hash_secret(secret)},
                    )
                ).scalar()
                if invite_id is None:
                    raise InviteInvalid
                row = (
                    await session.execute(
                        text(
                            "INSERT INTO account (username, password_hash) VALUES (:u, :h) "
                            f"RETURNING {ACCOUNT_COLUMNS}"
                        ),
                        {"u": username, "h": hash_password(password)},
                    )
                ).one()
                await session.execute(
                    text("UPDATE invite SET used_at = now(), used_by = :by WHERE id = :id"),
                    {"by": row.id, "id": invite_id},
                )
        except IntegrityError as error:
            raise UsernameTaken(username) from error
        return _account(row)

    # --- RefreshTokenStore protocol -------------------------------------------

    async def insert(
        self, *, user_id: str, session_id: str, token_hash: str, expires_at: datetime
    ) -> None:
        async with self.database.session() as session:
            await session.execute(
                text(
                    "INSERT INTO refresh_token (token_hash, user_id, session_id, expires_at) "
                    "VALUES (:h, :u, :s, :e)"
                ),
                {"h": token_hash, "u": user_id, "s": session_id, "e": expires_at},
            )

    async def claim(self, token_hash: str) -> RefreshTokenRecord | None:
        """Atomically revoke a live token. Only one of two concurrent callers gets it."""
        async with self.database.session() as session:
            row = (
                await session.execute(
                    text(
                        "UPDATE refresh_token SET revoked_at = now(), revoked_reason = 'rotated' "
                        "WHERE token_hash = :h AND revoked_at IS NULL AND expires_at > now() "
                        "RETURNING user_id::text, session_id, expires_at, revoked_at"
                    ),
                    {"h": token_hash},
                )
            ).first()
        return RefreshTokenRecord(*row) if row else None

    async def find_by_hash(self, token_hash: str) -> RefreshTokenRecord | None:
        async with self.database.session() as session:
            row = (
                await session.execute(
                    text(
                        "SELECT user_id::text, session_id, expires_at, revoked_at "
                        "FROM refresh_token WHERE token_hash = :h"
                    ),
                    {"h": token_hash},
                )
            ).first()
        return RefreshTokenRecord(*row) if row else None

    async def revoke_session(self, session_id: str, reason: str) -> None:
        async with self.database.session() as session:
            await session.execute(
                text(
                    "UPDATE refresh_token SET revoked_at = now(), revoked_reason = :r "
                    "WHERE session_id = :s AND revoked_at IS NULL"
                ),
                {"s": session_id, "r": reason},
            )

    async def revoke_by_hash(self, token_hash: str, reason: str) -> None:
        async with self.database.session() as session:
            await session.execute(
                text(
                    "UPDATE refresh_token SET revoked_at = now(), revoked_reason = :r "
                    "WHERE token_hash = :h AND revoked_at IS NULL"
                ),
                {"h": token_hash, "r": reason},
            )
