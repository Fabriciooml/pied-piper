import time

import pytest
from conftest import feature

THREE = [
    feature(1, "Bloco da Manhã", date="14/02/2026", time="10:00"),
    feature(2, "Bloco da Tarde", date="14/02/2026", time="16:00"),
    feature(3, "Bloco de Domingo", date="15/02/2026", time="11:00"),
    feature(4, "Bloco do Meio", date="14/02/2026", time="13:00"),
]


@pytest.fixture
def ready(client, write_source):
    """The app with four Desfiles imported."""
    write_source(THREE)
    deadline = time.time() + 10
    while time.time() < deadline and len(client.get("/api/desfiles").json()) < 4:
        time.sleep(0.1)
    assert len(client.get("/api/desfiles").json()) == 4
    return client


def make_roteiro(client, headers, title="Rolê do grupo"):
    response = client.post("/api/roteiros", json={"title": title}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def blocos(client, roteiro_id):
    return [e["bloco"] for e in client.get(f"/api/roteiros/{roteiro_id}").json()["entries"]]


def test_a_logged_out_visitor_can_read_a_roteiro_but_not_change_it(ready, admin):
    roteiro = make_roteiro(ready, admin)
    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin)

    assert ready.get(f"/api/roteiros/{roteiro}").status_code == 200  # the link works without login
    entry = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]
    attempts = [
        ("get", "/api/roteiros", None),
        ("post", "/api/roteiros", {"title": "x"}),
        ("patch", f"/api/roteiros/{roteiro}", {"title": "x"}),
        ("delete", f"/api/roteiros/{roteiro}", None),
        ("post", f"/api/roteiros/{roteiro}/entries", {"pbh_id": 2}),
        ("patch", f"/api/roteiros/{roteiro}/entries/{entry['id']}", {"done": True}),
        ("delete", f"/api/roteiros/{roteiro}/entries/{entry['id']}", None),
        ("put", f"/api/roteiros/{roteiro}/order", {"entry_ids": []}),
    ]
    for method, path, body in attempts:
        assert ready.request(method.upper(), path, json=body).status_code == 401, (method, path)


def test_unknown_and_malformed_ids_are_404(ready):
    assert ready.get("/api/roteiros/00000000-0000-0000-0000-000000000000").status_code == 404
    assert ready.get("/api/roteiros/not-an-id").status_code == 404


def test_a_malformed_id_is_a_404_on_every_endpoint_not_a_server_error(ready, admin):
    bad = "not-an-id"
    attempts = [
        ("PATCH", f"/api/roteiros/{bad}", {"title": "x"}),
        ("DELETE", f"/api/roteiros/{bad}", None),
        ("POST", f"/api/roteiros/{bad}/entries", {"pbh_id": 1}),
        ("PATCH", f"/api/roteiros/{bad}/entries/1", {"done": True}),
        ("DELETE", f"/api/roteiros/{bad}/entries/1", None),
        ("PUT", f"/api/roteiros/{bad}/order", {"entry_ids": []}),
    ]
    for method, path, body in attempts:
        assert ready.request(method, path, json=body, headers=admin).status_code == 404, (
            method,
            path,
        )


def test_new_entries_go_in_by_date_and_time(ready, admin):
    roteiro = make_roteiro(ready, admin)
    for pbh_id in (3, 2, 1, 4):  # added in a scrambled order
        ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": pbh_id}, headers=admin)
    assert blocos(ready, roteiro) == [
        "Bloco da Manhã",
        "Bloco do Meio",
        "Bloco da Tarde",
        "Bloco de Domingo",
    ]


def test_adding_the_same_desfile_twice_changes_nothing(ready, admin):
    roteiro = make_roteiro(ready, admin)
    for _ in range(2):
        assert (
            ready.post(
                f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin
            ).status_code
            == 201
        )
    assert blocos(ready, roteiro) == ["Bloco da Manhã"]


def test_a_desfile_that_is_not_in_the_programacao_is_refused(ready, admin):
    roteiro = make_roteiro(ready, admin)
    assert (
        ready.post(
            f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 999}, headers=admin
        ).status_code
        == 404
    )


def test_two_accounts_edit_the_same_roteiro_and_see_each_other(ready, admin, member):
    ana = member("ana")
    roteiro = make_roteiro(ready, admin)

    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin)
    ready.post(
        f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 2}, headers=ana
    )  # a member edits fab's roteiro

    seen_by_fab = ready.get(f"/api/roteiros/{roteiro}").json()
    assert [(e["bloco"], e["added_by"]) for e in seen_by_fab["entries"]] == [
        ("Bloco da Manhã", "fab"),
        ("Bloco da Tarde", "ana"),
    ]
    assert seen_by_fab["updated_by"] == "ana"


def test_notes_and_the_done_check_are_shared(ready, admin, member):
    ana = member("ana")
    roteiro = make_roteiro(ready, admin)
    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin)
    entry_id = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]["id"]

    ready.patch(
        f"/api/roteiros/{roteiro}/entries/{entry_id}", json={"note": "Levar água"}, headers=ana
    )
    ready.patch(f"/api/roteiros/{roteiro}/entries/{entry_id}", json={"done": True}, headers=ana)
    entry = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][
        0
    ]  # no login: anyone with the link sees it
    assert (entry["note"], entry["done"], entry["done_by"]) == ("Levar água", True, "ana")

    ready.patch(f"/api/roteiros/{roteiro}/entries/{entry_id}", json={"done": False}, headers=admin)
    entry = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]
    assert (entry["note"], entry["done"], entry["done_by"]) == ("Levar água", False, None)


def test_reordering_and_removing_persist(ready, admin):
    roteiro = make_roteiro(ready, admin)
    for pbh_id in (1, 4, 2):
        ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": pbh_id}, headers=admin)
    ids = {e["bloco"]: e["id"] for e in ready.get(f"/api/roteiros/{roteiro}").json()["entries"]}

    ready.put(
        f"/api/roteiros/{roteiro}/order",
        json={"entry_ids": [ids["Bloco da Tarde"], ids["Bloco da Manhã"]]},  # the third is left out
        headers=admin,
    )
    assert blocos(ready, roteiro) == ["Bloco da Tarde", "Bloco da Manhã", "Bloco do Meio"]

    ready.delete(f"/api/roteiros/{roteiro}/entries/{ids['Bloco da Manhã']}", headers=admin)
    assert blocos(ready, roteiro) == ["Bloco da Tarde", "Bloco do Meio"]
    assert (
        ready.delete(
            f"/api/roteiros/{roteiro}/entries/{ids['Bloco da Manhã']}", headers=admin
        ).status_code
        == 404
    )


def test_an_entry_of_another_roteiro_cannot_be_touched(ready, admin):
    first = make_roteiro(ready, admin, "Um")
    second = make_roteiro(ready, admin, "Dois")
    ready.post(f"/api/roteiros/{first}/entries", json={"pbh_id": 1}, headers=admin)
    entry_id = ready.get(f"/api/roteiros/{first}").json()["entries"][0]["id"]
    assert (
        ready.patch(
            f"/api/roteiros/{second}/entries/{entry_id}", json={"done": True}, headers=admin
        ).status_code
        == 404
    )


def test_rename_and_list(ready, admin):
    roteiro = make_roteiro(ready, admin, "Sábado")
    ready.patch(f"/api/roteiros/{roteiro}", json={"title": "Sábado de bloco"}, headers=admin)
    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin)

    listed = ready.get("/api/roteiros", headers=admin).json()
    assert [(r["title"], r["entry_count"]) for r in listed] == [("Sábado de bloco", 1)]


def test_only_the_creator_or_an_admin_deletes_a_roteiro(ready, admin, member):
    ana, bia = member("ana"), member("bia")
    roteiro = make_roteiro(ready, ana)

    assert ready.delete(f"/api/roteiros/{roteiro}", headers=bia).status_code == 403
    assert ready.delete(f"/api/roteiros/{roteiro}", headers=ana).status_code == 204
    assert ready.get(f"/api/roteiros/{roteiro}").status_code == 404

    again = make_roteiro(ready, ana)
    assert ready.delete(f"/api/roteiros/{again}", headers=admin).status_code == 204


def test_an_entry_whose_desfile_left_the_programacao_stays_visible(ready, admin, write_source):
    roteiro = make_roteiro(ready, admin)
    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 3}, headers=admin)

    write_source(
        [feature(1, "Bloco da Manhã", date="14/02/2026", time="10:00"), *THREE[:2], THREE[3]]
    )
    assert ready.post("/api/admin/pull", headers=admin).status_code == 200

    entry = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]
    assert entry["pbh_id"] == 3 and entry["bloco"] is None and entry["date"] is None


def test_title_is_required(ready, admin):
    assert ready.post("/api/roteiros", json={"title": ""}, headers=admin).status_code == 422


def test_stay_time_defaults_to_an_hour_and_can_be_changed_by_any_member(ready, admin, member):
    ana = member("ana")
    roteiro = make_roteiro(ready, admin)
    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin)
    entry = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]
    assert entry["stay_minutes"] == 60

    changed = ready.patch(
        f"/api/roteiros/{roteiro}/entries/{entry['id']}", json={"stay_minutes": 120}, headers=ana
    )
    assert changed.status_code == 204
    assert ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]["stay_minutes"] == 120


def test_stay_time_must_be_between_15_minutes_and_6_hours(ready, admin):
    roteiro = make_roteiro(ready, admin)
    ready.post(f"/api/roteiros/{roteiro}/entries", json={"pbh_id": 1}, headers=admin)
    entry_id = ready.get(f"/api/roteiros/{roteiro}").json()["entries"][0]["id"]
    for minutes in (0, 14, 361):
        response = ready.patch(
            f"/api/roteiros/{roteiro}/entries/{entry_id}",
            json={"stay_minutes": minutes},
            headers=admin,
        )
        assert response.status_code == 422, minutes
