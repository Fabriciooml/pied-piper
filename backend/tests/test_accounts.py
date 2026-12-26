import pytest
from conftest import feature
from fastapi.testclient import TestClient

from pied_piper.main import build_app

PASSWORD = "correct-horse"


@pytest.fixture
def client(settings):
    with TestClient(build_app(settings)) as client:
        yield client


def store(client):
    return client.app.state.system.get_component("accounts")


def run(client, coroutine_function, *args, **kwargs):
    """Call an async method of the running app from the test."""
    return client.portal.call(lambda: coroutine_function(*args, **kwargs))


def login(client, username, password=PASSWORD):
    return client.post("/auth/login", json={"email": username, "password": password})


def bearer(client, username, password=PASSWORD):
    response = login(client, username, password)
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def admin(client):
    run(client, store(client).create_account, "fab", PASSWORD, is_admin=True)
    return bearer(client, "fab")


def new_invite(client, admin):
    response = client.post("/api/admin/invites", headers=admin)
    assert response.status_code == 201
    return response.json()["token"]


def test_login_returns_a_token_and_wrong_passwords_are_refused(client, admin):
    assert login(client, "fab").json()["token_type"] == "bearer"
    assert login(client, "fab", "wrong-password").status_code == 401
    assert login(client, "nobody").status_code == 401


def test_me_needs_a_login(client, admin):
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers=admin).json() == {"username": "fab", "is_admin": True}


def test_members_cannot_use_admin_endpoints(client, admin):
    token = new_invite(client, admin)
    client.post(f"/api/invites/{token}/accept", json={"username": "ana", "password": PASSWORD})
    member = bearer(client, "ana")

    assert client.get("/api/me", headers=member).json()["is_admin"] is False
    for method, path in [
        ("post", "/api/admin/invites"),
        ("get", "/api/admin/accounts"),
        ("get", "/api/admin/snapshots"),
        ("post", "/api/admin/pull"),
    ]:
        assert getattr(client, method)(path, headers=member).status_code == 403, path
        assert getattr(client, method)(path).status_code == 401, path


def test_an_invite_creates_one_account_and_works_once(client, admin):
    token = new_invite(client, admin)
    assert client.get(f"/api/invites/{token}").status_code == 200

    accepted = client.post(
        f"/api/invites/{token}/accept", json={"username": "ana", "password": PASSWORD}
    )
    assert accepted.status_code == 201
    assert accepted.json() == {"username": "ana", "is_admin": False}
    assert login(client, "ana").status_code == 200

    assert client.get(f"/api/invites/{token}").status_code == 404
    again = client.post(
        f"/api/invites/{token}/accept", json={"username": "bia", "password": PASSWORD}
    )
    assert again.status_code == 404
    assert login(client, "bia").status_code == 401


def test_an_expired_invite_is_refused(client, admin):
    account = run(client, store(client).get_by_username, "fab")
    secret, _ = run(client, store(client).create_invite, account.user_id, -1)
    assert client.get(f"/api/invites/{secret}").status_code == 404


def test_a_taken_username_is_refused_and_keeps_the_invite_usable(client, admin):
    token = new_invite(client, admin)
    taken = client.post(
        f"/api/invites/{token}/accept", json={"username": "FAB", "password": PASSWORD}
    )
    assert taken.status_code == 409
    assert client.get(f"/api/invites/{token}").status_code == 200  # not used up by the failure
    ok = client.post(f"/api/invites/{token}/accept", json={"username": "ana", "password": PASSWORD})
    assert ok.status_code == 201


def test_bad_usernames_and_short_passwords_are_refused(client, admin):
    token = new_invite(client, admin)
    for body in [
        {"username": "a", "password": PASSWORD},
        {"username": "ana", "password": "short"},
        {"username": "an a", "password": PASSWORD},
    ]:
        assert client.post(f"/api/invites/{token}/accept", json=body).status_code == 422


def test_refresh_rotates_and_a_replayed_token_ends_the_session(client, admin):
    first = client.cookies.get("refresh_token") or login(client, "fab").cookies["refresh_token"]
    client.cookies.clear()

    client.cookies.set("refresh_token", first, path="/auth")
    rotated = client.post("/auth/refresh")
    assert rotated.status_code == 200
    second = rotated.cookies["refresh_token"]
    assert second != first

    client.cookies.clear()
    client.cookies.set("refresh_token", first, path="/auth")
    assert client.post("/auth/refresh").status_code == 401  # replay of a rotated token

    client.cookies.clear()
    client.cookies.set("refresh_token", second, path="/auth")
    assert client.post("/auth/refresh").status_code == 401  # the whole session was revoked


def test_too_many_login_attempts_are_limited(client):
    statuses = [login(client, "nobody", "wrong-password").status_code for _ in range(12)]
    assert statuses[:10] == [401] * 10
    assert statuses[10:] == [429, 429]


def test_pull_now_runs_an_import(client, admin, write_source):
    write_source([feature(1), feature(2, "Outro Bloco")])
    pulled = client.post("/api/admin/pull", headers=admin)
    assert pulled.status_code == 200 and pulled.json()["desfile_count"] >= 1
    snapshots = client.get("/api/admin/snapshots", headers=admin).json()
    assert snapshots[0]["status"] == "ok"


def test_a_failed_pull_is_reported(client, admin, write_source):
    import time

    time.sleep(0.5)  # let the startup import finish before breaking the source
    write_source([])
    failed = client.post("/api/admin/pull", headers=admin)
    assert failed.status_code == 502 and "falhou" in failed.json()["detail"]


def test_accounts_list_is_for_admins(client, admin):
    accounts = client.get("/api/admin/accounts", headers=admin).json()
    assert [a["username"] for a in accounts] == ["fab"]
    assert "password_hash" not in accounts[0]
