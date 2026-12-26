"""Possible duplicate Blocos, and merging them. Nothing is ever merged automatically: PBH names
that look alike are often different blocos ("Bloco da Saudade" and "Bloco da Saúde")."""

import difflib
from dataclasses import dataclass

from python_components import Component
from sqlalchemy import text

SIMILARITY = 0.9  # SequenceMatcher ratio at or above which two normalized names are candidates


@dataclass(frozen=True)
class Named:
    id: int
    name_key: str


def looks_alike(a: str, b: str) -> bool:
    """Very similar, or one is the other with extra words at the end ("zona norte" / "zona norte zn")."""
    if difflib.SequenceMatcher(None, a, b).ratio() >= SIMILARITY:
        return True
    shorter, longer = sorted((a.split(), b.split()), key=len)
    return len(shorter) >= 2 and longer[: len(shorter)] == shorter


def find_candidates(blocos: list[Named]) -> list[tuple[Named, Named]]:
    pairs = []
    for i, first in enumerate(blocos):
        for second in blocos[i + 1 :]:
            if looks_alike(first.name_key, second.name_key):
                pairs.append((first, second))
    return pairs


class MergeError(Exception):
    pass


class Duplicates(Component):
    def __init__(self) -> None:
        super().__init__()
        self.database = None  # injected: PostgresComponent

    async def start(self) -> None:
        pass

    async def shutdown(self) -> None:
        pass

    async def list_candidates(self) -> list[dict]:
        async with self.database.session() as session:
            blocos = [
                dict(r._mapping)
                for r in await session.execute(
                    text(
                        "SELECT b.id, b.name, b.name_key, "
                        "(SELECT count(DISTINCT pbh_id) FROM desfile d WHERE d.bloco_id = b.id) AS desfiles, "
                        "(SELECT count(*) FROM bloco_tag t WHERE t.bloco_id = b.id) AS tags "
                        "FROM bloco b ORDER BY b.name_key"
                    )
                )
            ]
            dismissed = {
                (r[0], r[1])
                for r in await session.execute(
                    text("SELECT low_id, high_id FROM bloco_not_duplicate")
                )
            }
        by_id = {b["id"]: b for b in blocos}
        pairs = find_candidates([Named(b["id"], b["name_key"]) for b in blocos])
        return [
            {"a": by_id[a.id], "b": by_id[b.id]}
            for a, b in pairs
            if (min(a.id, b.id), max(a.id, b.id)) not in dismissed
        ]

    async def dismiss(self, first_id: int, second_id: int) -> None:
        low, high = sorted((first_id, second_id))
        async with self.database.session() as session:
            await session.execute(
                text(
                    "INSERT INTO bloco_not_duplicate (low_id, high_id) VALUES (:l, :h) ON CONFLICT DO NOTHING"
                ),
                {"l": low, "h": high},
            )

    async def merge(self, keep_id: int, drop_id: int) -> None:
        """Move everything of `drop` to `keep`, and make the dropped name point at `keep` from now on."""
        if keep_id == drop_id:
            raise MergeError("Escolha dois blocos diferentes")
        async with self.database.session() as session:
            found = {
                r[0]: r[1]
                for r in await session.execute(
                    text("SELECT id, name_key FROM bloco WHERE id IN (:a, :b)"),
                    {"a": keep_id, "b": drop_id},
                )
            }
            if keep_id not in found or drop_id not in found:
                raise MergeError("Bloco não encontrado")
            ids = {"keep": keep_id, "drop": drop_id}
            await session.execute(
                text("UPDATE desfile SET bloco_id = :keep WHERE bloco_id = :drop"), ids
            )
            await session.execute(
                text(
                    "INSERT INTO bloco_tag (bloco_id, kind, value, added_by, added_at) "
                    "SELECT :keep, kind, value, added_by, added_at FROM bloco_tag WHERE bloco_id = :drop "
                    "ON CONFLICT (bloco_id, kind, value) DO NOTHING"
                ),
                ids,
            )
            await session.execute(
                text("UPDATE bloco_alias SET bloco_id = :keep WHERE bloco_id = :drop"), ids
            )
            await session.execute(
                text(
                    "INSERT INTO bloco_alias (name_key, bloco_id) VALUES (:key, :keep) "
                    "ON CONFLICT (name_key) DO UPDATE SET bloco_id = EXCLUDED.bloco_id"
                ),
                {"key": found[drop_id], "keep": keep_id},
            )
            # Tags and "not duplicate" marks of the dropped Bloco go with it (ON DELETE CASCADE).
            await session.execute(text("DELETE FROM bloco WHERE id = :drop"), ids)
