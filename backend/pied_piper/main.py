"""Application entry point. Run with: uvicorn pied_piper.main:app"""

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi_component import create_app
from postgres_component import PostgresComponent
from prometheus_component import Metrics
from python_components import System

from pied_piper.desfiles import Desfiles
from pied_piper.edition import EditionInfo
from pied_piper.importer import Importer
from pied_piper.migrations import Migrations
from pied_piper.scheduler import ImportScheduler
from pied_piper.settings import Settings, load_settings


def build_system(settings: Settings, *, with_scheduler: bool = True) -> System:
    components = {
        "metrics": Metrics(namespace="pied_piper").using([]),
        "database": PostgresComponent(url=settings.database_url),
        "migrations": Migrations().using(["database"]),
        "importer": Importer(settings).using(["database", "metrics", "migrations"]),
        "desfiles": Desfiles().using(["database", "migrations"]),
        "edition": EditionInfo(settings).using(["database", "migrations"]),
    }
    if with_scheduler:  # the scheduler runs the first import by itself
        components["scheduler"] = ImportScheduler().using(["importer"])
    return System(components)


def build_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    system = build_system(settings)

    def configure(app: FastAPI) -> None:
        system.get_component("metrics").instrument(app)  # HTTP metrics on /metrics
        # Mounted last so the API and /metrics win. Skipped when the frontend is not built.
        if settings.static_dir.is_dir():
            app.mount("/", StaticFiles(directory=settings.static_dir, html=True), name="frontend")

    return create_app(system, configure=configure, title="Pied Piper")


app = build_app()
