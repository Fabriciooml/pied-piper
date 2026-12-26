from dataclasses import replace

from conftest import PASSWORD, bearer, login, run, store
from fastapi.testclient import TestClient

from pied_piper.hardening import CONTENT_SECURITY_POLICY, is_private_path
from pied_piper.main import build_app

PUBLIC = {"host": "carnaval.example.org"}  # a hostname that faces the internet (see conftest)


def test_private_paths_are_recognised_exactly():
    for path in ["/api/admin", "/api/admin/accounts", "/admin", "/admin/x", "/metrics"]:
        assert is_private_path(path), path
    for path in [
        "/",
        "/api/desfiles",
        "/api/administrators",
        "/administrador",
        "/metricsfoo",
        "/convite/x",
        "/r/abc",
    ]:
        assert not is_private_path(path), path


class TestPublicHostname:
    def test_the_admin_tools_and_metrics_are_404_even_for_a_valid_admin(self, client, admin):
        assert client.get("/api/admin/accounts", headers={**admin, **PUBLIC}).status_code == 404
        assert client.post("/api/admin/invites", headers={**admin, **PUBLIC}).status_code == 404
        assert client.post("/api/admin/pull", headers={**admin, **PUBLIC}).status_code == 404
        assert client.get("/metrics", headers=PUBLIC).status_code == 404
        assert client.get("/admin", headers=PUBLIC).status_code == 404

    def test_a_port_or_different_capitals_in_the_host_change_nothing(self, client, admin):
        for host in ["carnaval.example.org:443", "CARNAVAL.Example.ORG"]:
            assert (
                client.get("/api/admin/accounts", headers={**admin, "host": host}).status_code
                == 404
            ), host

    def test_the_public_parts_still_work(self, client, admin):
        assert client.get("/api/desfiles", headers=PUBLIC).status_code == 200
        assert client.get("/api/edition", headers=PUBLIC).status_code == 200
        assert client.get("/api/health", headers=PUBLIC).status_code == 200
        assert login(client, "fab").status_code == 200  # logging in works from the internet
        assert client.get("/api/me", headers={**admin, **PUBLIC}).status_code == 200

    def test_a_write_without_a_session_is_refused_on_the_public_hostname_too(self, client):
        assert client.post("/api/roteiros", json={"title": "x"}, headers=PUBLIC).status_code == 401


class TestPrivateHostname:
    def test_the_admin_tools_and_metrics_still_work(self, client, admin):
        assert client.get("/api/admin/accounts", headers=admin).status_code == 200
        assert (
            client.get("/metrics").status_code == 200
        )  # also what Prometheus sees: the pod's own address
        assert client.get("/metrics", headers={"host": "10.42.0.245:2000"}).status_code == 200

    def test_a_write_without_a_session_is_refused_here_too(self, client):
        assert client.post("/api/roteiros", json={"title": "x"}).status_code == 401


def test_every_response_carries_the_security_headers_including_errors(client):
    for response in [
        client.get("/api/health"),
        client.get("/api/nope"),
        client.get("/api/admin/accounts", headers=PUBLIC),
    ]:
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["x-frame-options"] == "DENY"
        assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
        assert "geolocation=(self)" in response.headers["permissions-policy"]
        assert response.headers["content-security-policy"] == CONTENT_SECURITY_POLICY


def test_the_content_security_policy_allows_only_what_the_app_uses():
    csp = CONTENT_SECURITY_POLICY
    assert "default-src 'self'" in csp and "script-src 'self'" in csp  # no inline or remote scripts
    assert "frame-ancestors 'none'" in csp and "object-src 'none'" in csp
    assert "https://tiles.openfreemap.org" in csp and "https://fonts.googleapis.com" in csp
    assert "worker-src 'self' blob:" in csp
    assert "unsafe-eval" not in csp and "script-src 'self' 'unsafe-inline'" not in csp


def test_hsts_only_when_the_request_came_over_https(client):
    assert "strict-transport-security" not in client.get("/api/health").headers
    secure = client.get("/api/health", headers={"x-forwarded-proto": "https"})
    assert secure.headers["strict-transport-security"].startswith("max-age=")


def test_the_api_docs_are_closed_unless_asked_for(settings):
    with TestClient(build_app(settings)) as closed:
        for path in ["/docs", "/redoc", "/openapi.json"]:
            assert closed.get(path).status_code == 404, path
    with TestClient(build_app(replace(settings, api_docs=True))) as open_docs:
        assert open_docs.get("/docs").status_code == 200


class TestRateLimits:
    def test_login_is_limited_per_visitor_address(self, client):
        from_a = {"cf-connecting-ip": "203.0.113.1"}
        from_b = {"cf-connecting-ip": "203.0.113.2"}
        first = [
            client.post(
                "/auth/login", json={"email": "x", "password": "y"}, headers=from_a
            ).status_code
            for _ in range(11)
        ]
        assert first[:10] == [401] * 10 and first[10] == 429
        assert (
            client.post(
                "/auth/login", json={"email": "x", "password": "y"}, headers=from_a
            ).headers["retry-after"]
            == "300"
        )
        # another visitor is not affected
        assert (
            client.post(
                "/auth/login", json={"email": "x", "password": "y"}, headers=from_b
            ).status_code
            == 401
        )

    def test_the_forwarded_address_is_used_when_there_is_no_cloudflare_header(self, client):
        a, b = {"x-forwarded-for": "198.51.100.1, 10.0.0.1"}, {"x-forwarded-for": "198.51.100.2"}
        for _ in range(10):
            client.post("/auth/login", json={"email": "x", "password": "y"}, headers=a)
        assert (
            client.post("/auth/login", json={"email": "x", "password": "y"}, headers=a).status_code
            == 429
        )
        assert (
            client.post("/auth/login", json={"email": "x", "password": "y"}, headers=b).status_code
            == 401
        )

    def test_trying_invite_links_is_limited(self, client):
        codes = [
            client.post(
                f"/api/invites/guess{i}/accept", json={"username": "abc", "password": PASSWORD}
            ).status_code
            for i in range(11)
        ]
        assert codes[:10] == [404] * 10 and codes[10] == 429

    def test_changes_are_limited_per_minute_and_reading_is_not(self, settings):
        with TestClient(build_app(replace(settings, write_limit_per_minute=3))) as client:
            run(client, store(client).create_account, "fab", PASSWORD)
            headers = bearer(client, "fab")
            codes = [
                client.post("/api/roteiros", json={"title": f"R{i}"}, headers=headers).status_code
                for i in range(4)
            ]
            assert codes == [201, 201, 201, 429]
            assert all(client.get("/api/desfiles").status_code == 200 for _ in range(20))


def test_the_login_cookie_is_http_only_secure_and_limited_to_the_auth_paths(settings):
    secure = replace(settings, cookie_secure=True)
    with TestClient(build_app(secure), base_url="https://carnaval.example.org") as client:
        run(client, store(client).create_account, "fab", PASSWORD)
        cookie = login(client, "fab").headers["set-cookie"].lower()
    assert "httponly" in cookie and "secure" in cookie
    assert "samesite=lax" in cookie and "path=/auth" in cookie
