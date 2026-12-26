import time

from conftest import feature
from fastapi.testclient import TestClient

from pied_piper.main import build_app


def wait_for(predicate, seconds=10):
    deadline = time.time() + seconds
    while time.time() < deadline:
        if predicate():
            return True
        time.sleep(0.1)
    return False


def test_the_first_import_runs_at_startup_and_is_served(settings, write_source):
    write_source(
        [feature(1, time="16:00"), feature(2, time="09:00"), feature(3, date="15/02/2026")]
    )
    with TestClient(build_app(settings)) as client:
        assert wait_for(lambda: len(client.get("/api/desfiles").json()) == 3)

        ids = [d["id"] for d in client.get("/api/desfiles").json()]
        assert ids == [2, 1, 3]  # by date, then time
        assert [
            d["id"] for d in client.get("/api/desfiles", params={"date": "2026-02-15"}).json()
        ] == [3]

        edition = client.get("/api/edition").json()
        assert edition["year"] == 2026 and edition["provisional"] is True
        assert edition["updated_at"] is not None and edition["stale"] is False


def test_before_any_good_import_the_api_is_empty_and_stale(settings, write_source):
    write_source([])  # the import fails, so there is never a good Snapshot
    with TestClient(build_app(settings)) as client:
        assert client.get("/api/desfiles").json() == []
        edition = client.get("/api/edition").json()
        assert edition["updated_at"] is None and edition["stale"] is True


def test_health_and_metrics(settings):
    with TestClient(build_app(settings)) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        client.get("/api/health")
        assert "http_requests_total" in client.get("/metrics").text


def test_page_paths_open_the_frontend_but_unknown_api_paths_stay_404(settings, tmp_path):
    from dataclasses import replace

    (tmp_path / "frontend").mkdir()
    (tmp_path / "frontend" / "index.html").write_text("<div id='root'></div>")
    with TestClient(build_app(replace(settings, static_dir=tmp_path / "frontend"))) as client:
        assert "root" in client.get("/convite/abc").text
        assert "root" in client.get("/admin").text
        assert client.get("/api/nope").status_code == 404
        assert client.get("/assets/missing.js").status_code == 404
