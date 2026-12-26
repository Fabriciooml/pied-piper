"""Tags: unofficial labels on a Bloco, added by account holders (see CONTEXT.md)."""

from python_components import Component
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

# The music styles people can pick. Closed on purpose: nothing is inferred from names.
TAG_STYLES = (
    "samba",
    "pagode",
    "axé",
    "funk",
    "rock",
    "MPB",
    "eletrônico",
    "infantil",
    "afro",
    "outro",
)
LGBT_FRIENDLY = "friendly"


class BlocoNotFound(Exception):
    pass


class TagNotFound(Exception):
    pass


class InvalidTag(Exception):
    pass


class NotYourTag(Exception):
    """Only the person who added a Tag, or an Admin, can remove it."""


def check_tag(kind: str, value: str) -> None:
    if kind == "style" and value in TAG_STYLES:
        return
    if kind == "lgbt" and value == LGBT_FRIENDLY:
        return
    raise InvalidTag(f"{kind}:{value}")


class Tags(Component):
    def __init__(self) -> None:
        super().__init__()
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    async def list_for_bloco(self, bloco_id: int) -> list[dict]:
        async with self.database.session() as session:
            if (
                await session.execute(text("SELECT 1 FROM bloco WHERE id = :id"), {"id": bloco_id})
            ).first() is None:
                raise BlocoNotFound(bloco_id)
            rows = await session.execute(
                text(
                    "SELECT t.id, t.kind, t.value, u.username AS added_by, t.added_at::text AS added_at "
                    "FROM bloco_tag t JOIN account u ON u.id = t.added_by WHERE t.bloco_id = :id "
                    "ORDER BY t.kind, t.value"
                ),
                {"id": bloco_id},
            )
            return [dict(row._mapping) for row in rows]

    async def add(self, bloco_id: int, kind: str, value: str, account_id: str) -> None:
        """Adding a Tag that is already there changes nothing."""
        check_tag(kind, value)
        try:
            async with self.database.session() as session:
                await session.execute(
                    text(
                        "INSERT INTO bloco_tag (bloco_id, kind, value, added_by) VALUES (:b, :k, :v, :a) "
                        "ON CONFLICT (bloco_id, kind, value) DO NOTHING"
                    ),
                    {"b": bloco_id, "k": kind, "v": value, "a": account_id},
                )
        except IntegrityError as error:  # the foreign key: no such Bloco
            raise BlocoNotFound(bloco_id) from error

    async def remove(self, bloco_id: int, tag_id: int, account_id: str, *, is_admin: bool) -> None:
        async with self.database.session() as session:
            row = (
                await session.execute(
                    text("SELECT added_by::text FROM bloco_tag WHERE id = :t AND bloco_id = :b"),
                    {"t": tag_id, "b": bloco_id},
                )
            ).first()
            if row is None:
                raise TagNotFound(tag_id)
            if row[0] != account_id and not is_admin:
                raise NotYourTag(tag_id)
            await session.execute(text("DELETE FROM bloco_tag WHERE id = :t"), {"t": tag_id})
