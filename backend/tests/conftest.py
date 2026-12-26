import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from testcontainers.community.postgres import PostgresContainer

from pied_piper.main import build_app
from pied_piper.settings import Settings


@pytest.fixture(scope="session")
def postgres_url():
    """One real Postgres for the whole test run (needs Docker)."""
    with PostgresContainer("postgres:16-alpine", driver="psycopg2") as container:
        yield container.get_connection_url()


@pytest.fixture
def database_url(postgres_url):
    """An empty database for each test."""
    engine = create_engine(postgres_url)
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    engine.dispose()
    return postgres_url.replace("postgresql+psycopg2", "postgresql+asyncpg")


def feature(pbh_id=1, name="Bloco Exemplo", date="14/02/2026", time="14:00", **props):
    properties = {
        "ID_ATIVIDADE": pbh_id,
        "CATEGORIA": name,
        "DATA_DESFILE": date,
        "HORA_DESFILE": time,
        "SIGLA_TIPO_LOGRADOURO": "AVENIDA",
        "NOME_LOGRADOURO": "AFONSO PENA",
        "NUMERO_IMOVEL": 1377,
        "NOME_BAIRRO_POPULAR": "Centro",
    }
    properties.update(props)
    return {
        "properties": properties,
        "geometry": {"type": "Point", "coordinates": [-43.93, -19.92]},
    }


@pytest.fixture
def write_source(tmp_path):
    """Writes the PBH GeoJSON that the importer reads (PBH_SOURCE=file)."""
    path = tmp_path / "pbh.geojson"

    def write(features):
        path.write_text(json.dumps({"features": features}), encoding="utf-8")

    return write


@pytest.fixture
def settings(database_url, tmp_path, write_source):
    write_source([feature()])
    return Settings(
        database_url=database_url,
        source_kind="file",
        source_url="",
        source_layer="test-layer",
        source_file=tmp_path / "pbh.geojson",
        edition_year=2026,
        provisional=True,
        source_name="PBH",
        import_interval_hours=24,
        import_min_ratio=0.5,
        jwt_secret="test-secret-test-secret-test-secret-123",
        cookie_secure=False,  # the test client talks plain http
        invite_days=7,
        public_hosts=("carnaval.example.org",),
        write_limit_per_minute=120,
        api_docs=False,
        static_dir=Path("does-not-exist"),
    )


# --- a running app with accounts, shared by the API tests ---------------------------------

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


@pytest.fixture
def member(client, admin):
    """Makes a member account and returns the headers that log in as it."""

    def make(username):
        run(client, store(client).create_account, username, PASSWORD)
        return bearer(client, username)

    return make
