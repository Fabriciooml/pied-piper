import time

import pytest
from conftest import feature
from sqlalchemy import text

from pied_piper.duplicates import Named, find_candidates, looks_alike

FOUR = [
    feature(1, "Bloco do Pirulito", date="14/02/2026", time="14:00"),
    feature(
        2, "Bloco do Pirulito", date="15/02/2026", time="14:00"
    ),  # the same Bloco on another day
    feature(3, "Tchanzinho Zona Norte", date="14/02/2026", time="16:00"),
    feature(4, "Tchanzinho Zona Norte ZN", date="14/02/2026", time="17:00"),  # a likely duplicate
]


@pytest.fixture
def ready(client, write_source):
    write_source(FOUR)
    deadline = time.time() + 10
    while time.time() < deadline and len(client.get("/api/desfiles").json()) < 4:
        time.sleep(0.1)
    assert len(client.get("/api/desfiles").json()) == 4
    return client


def bloco_id(client, name):
    return next(d["bloco_id"] for d in client.get("/api/desfiles").json() if d["bloco"] == name)


def tag(client, headers, bloco, kind, value):
    return client.post(
        f"/api/blocos/{bloco}/tags", json={"kind": kind, "value": value}, headers=headers
    )


def test_the_style_list_is_served_so_the_client_has_one_source_of_truth(ready):
    styles = ready.get("/api/tag-options").json()["styles"]
    assert "samba" in styles and "outro" in styles and len(styles) == 10


def test_a_member_adds_tags_and_everyone_sees_who_added_them_and_when(ready, admin, member):
    ana = member("ana")
    pirulito = bloco_id(ready, "Bloco do Pirulito")

    assert tag(ready, ana, pirulito, "style", "samba").status_code == 201
    assert tag(ready, ana, pirulito, "lgbt", "friendly").status_code == 201

    tags = ready.get(f"/api/blocos/{pirulito}/tags").json()  # no login needed to read
    assert [(t["kind"], t["value"], t["added_by"]) for t in tags] == [
        ("lgbt", "friendly", "ana"),
        ("style", "samba", "ana"),
    ]
    assert tags[0]["added_at"]


def test_tags_reach_every_desfile_of_the_bloco_in_the_desfiles_list(ready, admin):
    pirulito = bloco_id(ready, "Bloco do Pirulito")
    tag(ready, admin, pirulito, "style", "samba")
    tag(ready, admin, pirulito, "style", "pagode")
    tag(ready, admin, pirulito, "lgbt", "friendly")

    desfiles = {d["id"]: d for d in ready.get("/api/desfiles").json()}
    for desfile_id in (1, 2):  # both days
        assert desfiles[desfile_id]["styles"] == ["pagode", "samba"]
        assert desfiles[desfile_id]["lgbt_friendly"] is True
    assert desfiles[3]["styles"] == [] and desfiles[3]["lgbt_friendly"] is False


def test_adding_the_same_tag_twice_changes_nothing(ready, admin, member):
    ana = member("ana")
    pirulito = bloco_id(ready, "Bloco do Pirulito")
    tag(ready, admin, pirulito, "style", "samba")
    tag(ready, ana, pirulito, "style", "samba")
    tags = ready.get(f"/api/blocos/{pirulito}/tags").json()
    assert [(t["value"], t["added_by"]) for t in tags] == [("samba", "fab")]  # the first one stays


def test_only_listed_styles_and_a_friendly_flag_without_a_negative_value_are_accepted(ready, admin):
    pirulito = bloco_id(ready, "Bloco do Pirulito")
    assert tag(ready, admin, pirulito, "style", "bossa nova").status_code == 422
    assert (
        tag(ready, admin, pirulito, "lgbt", "not friendly").status_code == 422
    )  # there is no negative tag
    assert tag(ready, admin, pirulito, "lgbt", "").status_code == 422
    assert tag(ready, admin, pirulito, "color", "red").status_code == 422
    assert ready.get(f"/api/blocos/{pirulito}/tags").json() == []


def test_the_database_itself_refuses_a_negative_lgbt_tag(ready, admin):
    pirulito = bloco_id(ready, "Bloco do Pirulito")
    system = ready.app.state.system
    account = ready.portal.call(lambda: system.get_component("accounts").get_by_username("fab"))

    async def insert_directly():
        async with system.get_component("database").session() as session:
            await session.execute(
                text(
                    "INSERT INTO bloco_tag (bloco_id, kind, value, added_by) VALUES (:b, 'lgbt', 'no', :a)"
                ),
                {"b": pirulito, "a": account.user_id},
            )

    with pytest.raises(Exception, match="check"):
        ready.portal.call(insert_directly)


def test_visitors_cannot_tag_but_unknown_blocos_are_404(ready, admin):
    pirulito = bloco_id(ready, "Bloco do Pirulito")
    assert (
        ready.post(
            f"/api/blocos/{pirulito}/tags", json={"kind": "style", "value": "samba"}
        ).status_code
        == 401
    )
    assert tag(ready, admin, 99999, "style", "samba").status_code == 404
    assert ready.get("/api/blocos/99999/tags").status_code == 404


def test_only_the_tagger_or_an_admin_removes_a_tag(ready, admin, member):
    ana, bia = member("ana"), member("bia")
    pirulito = bloco_id(ready, "Bloco do Pirulito")

    tag(ready, ana, pirulito, "style", "samba")
    tag(ready, ana, pirulito, "style", "funk")
    samba, funk = [t["id"] for t in ready.get(f"/api/blocos/{pirulito}/tags").json()][::-1]

    assert ready.delete(f"/api/blocos/{pirulito}/tags/{samba}", headers=bia).status_code == 403
    assert (
        ready.delete(f"/api/blocos/{pirulito}/tags/{samba}", headers=ana).status_code == 204
    )  # her own
    assert (
        ready.delete(f"/api/blocos/{pirulito}/tags/{funk}", headers=admin).status_code == 204
    )  # an admin
    assert ready.get(f"/api/blocos/{pirulito}/tags").json() == []
    assert ready.delete(f"/api/blocos/{pirulito}/tags/{funk}", headers=admin).status_code == 404


def test_tags_survive_a_new_snapshot(ready, admin, write_source):
    pirulito = bloco_id(ready, "Bloco do Pirulito")
    tag(ready, admin, pirulito, "style", "samba")

    write_source([*FOUR, feature(5, "Outro Bloco", date="16/02/2026")])
    assert ready.post("/api/admin/pull", headers=admin).status_code == 200

    assert (
        bloco_id(ready, "Bloco do Pirulito") == pirulito
    )  # the same Bloco, found by its normalized name
    assert [t["value"] for t in ready.get(f"/api/blocos/{pirulito}/tags").json()] == ["samba"]
    desfile = next(d for d in ready.get("/api/desfiles").json() if d["id"] == 1)
    assert desfile["styles"] == ["samba"]


# --- possible duplicates and merging -------------------------------------------------------


def test_looks_alike_finds_extra_trailing_words_and_close_spellings_but_not_different_blocos():
    assert looks_alike("bloco zona norte", "bloco zona norte zn")
    assert looks_alike("bloco do mama", "bloco do mama 2")
    assert looks_alike("afro magia negra", "afro magia negras")
    assert not looks_alike("bloco da saudade", "bloco da nega")
    assert not looks_alike("bloco do pirulito", "bloco do carlao")
    assert not looks_alike("samba", "samba rock")  # one word is not enough to call it a prefix


def test_find_candidates_pairs_each_two_once():
    blocos = [Named(1, "bloco zona norte"), Named(2, "bloco zona norte zn"), Named(3, "outro")]
    assert [(a.id, b.id) for a, b in find_candidates(blocos)] == [(1, 2)]


def test_the_admin_sees_possible_duplicates_with_what_each_one_has(ready, admin):
    zona = bloco_id(ready, "Tchanzinho Zona Norte")
    tag(ready, admin, zona, "style", "funk")

    pairs = ready.get("/api/admin/duplicates", headers=admin).json()
    assert len(pairs) == 1
    names = {pairs[0]["a"]["name"], pairs[0]["b"]["name"]}
    assert names == {"Tchanzinho Zona Norte", "Tchanzinho Zona Norte ZN"}
    assert {p["tags"] for p in (pairs[0]["a"], pairs[0]["b"])} == {1, 0}


def test_dismissing_a_pair_hides_it(ready, admin):
    zona, zona_zn = (
        bloco_id(ready, "Tchanzinho Zona Norte"),
        bloco_id(ready, "Tchanzinho Zona Norte ZN"),
    )
    assert (
        ready.post(
            "/api/admin/duplicates/dismiss",
            json={"first_id": zona_zn, "second_id": zona},
            headers=admin,
        ).status_code
        == 204
    )
    assert ready.get("/api/admin/duplicates", headers=admin).json() == []


def test_merging_keeps_the_desfiles_and_the_tags_of_both(ready, admin):
    keep, drop = (
        bloco_id(ready, "Tchanzinho Zona Norte"),
        bloco_id(ready, "Tchanzinho Zona Norte ZN"),
    )
    tag(ready, admin, keep, "style", "funk")
    tag(ready, admin, drop, "style", "funk")  # the same tag on both: kept once
    tag(ready, admin, drop, "lgbt", "friendly")

    assert (
        ready.post(
            "/api/admin/blocos/merge", json={"keep_id": keep, "drop_id": drop}, headers=admin
        ).status_code
        == 204
    )

    desfiles = [d for d in ready.get("/api/desfiles").json() if d["bloco_id"] == keep]
    assert sorted(d["id"] for d in desfiles) == [3, 4]  # both Desfiles now belong to the kept Bloco
    assert sorted(
        (t["kind"], t["value"]) for t in ready.get(f"/api/blocos/{keep}/tags").json()
    ) == [("lgbt", "friendly"), ("style", "funk")]
    assert ready.get(f"/api/blocos/{drop}/tags").status_code == 404
    assert ready.get("/api/admin/duplicates", headers=admin).json() == []


def test_a_merged_name_does_not_come_back_on_the_next_import(ready, admin, write_source):
    keep, drop = (
        bloco_id(ready, "Tchanzinho Zona Norte"),
        bloco_id(ready, "Tchanzinho Zona Norte ZN"),
    )
    ready.post("/api/admin/blocos/merge", json={"keep_id": keep, "drop_id": drop}, headers=admin)

    write_source(
        [*FOUR, feature(6, "Tchanzinho Zona Norte ZN", date="16/02/2026")]
    )  # PBH still uses the old name
    assert ready.post("/api/admin/pull", headers=admin).status_code == 200

    blocos = {d["bloco_id"] for d in ready.get("/api/desfiles").json() if d["id"] in (3, 4, 6)}
    assert blocos == {keep}  # no new Bloco was created for the merged name


def test_merging_needs_an_admin_and_two_different_existing_blocos(ready, admin, member):
    ana = member("ana")
    keep, drop = (
        bloco_id(ready, "Tchanzinho Zona Norte"),
        bloco_id(ready, "Tchanzinho Zona Norte ZN"),
    )
    body = {"keep_id": keep, "drop_id": drop}
    assert ready.post("/api/admin/blocos/merge", json=body, headers=ana).status_code == 403
    assert ready.post("/api/admin/blocos/merge", json=body).status_code == 401
    assert ready.get("/api/admin/duplicates", headers=ana).status_code == 403
    assert (
        ready.post(
            "/api/admin/blocos/merge", json={"keep_id": keep, "drop_id": keep}, headers=admin
        ).status_code
        == 422
    )
    assert (
        ready.post(
            "/api/admin/blocos/merge", json={"keep_id": keep, "drop_id": 99999}, headers=admin
        ).status_code
        == 422
    )
