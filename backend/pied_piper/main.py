"""Application entry point. Run with: uvicorn pied_piper.main:app"""

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi_component import create_app
from fastapi_component.auth import JWTAuth
from postgres_component import PostgresComponent
from prometheus_component import Metrics
from python_components import System
from starlette.exceptions import HTTPException as StarletteHTTPException

from pied_piper.accounts import AccountStore
from pied_piper.accounts_api import AccountsApi
from pied_piper.auth_config import AuthConfig
from pied_piper.desfiles import Desfiles
from pied_piper.duplicates import Duplicates
from pied_piper.edition import EditionInfo
from pied_piper.hardening import HidePrivatePaths, SecurityHeaders
from pied_piper.importer import Importer
from pied_piper.migrations import Migrations
from pied_piper.ratelimit import RateLimit, default_rules
from pied_piper.roteiros import Roteiros
from pied_piper.roteiros_api import RoteirosApi
from pied_piper.scheduler import ImportScheduler
from pied_piper.settings import Settings, load_settings
from pied_piper.tags import Tags
from pied_piper.tags_api import TagsApi


class SinglePageFiles(StaticFiles):
    """Serves the built frontend, and index.html for page paths like /convite/abc or /admin."""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as error:
            if error.status_code == 404 and not path.startswith(("api/", "auth/", "assets/")):
                return await super().get_response("index.html", scope)
            raise


def build_system(settings: Settings, *, with_scheduler: bool = True) -> System:
    components = {
        "metrics": Metrics(namespace="pied_piper").using([]),
        "database": PostgresComponent(url=settings.database_url),
        "migrations": Migrations().using(["database"]),
        "importer": Importer(settings).using(["database", "metrics", "migrations"]),
        "accounts": AccountStore().using(["database", "migrations"]),
        "auth_config": AuthConfig(settings).using([]),
        "auth": JWTAuth(cookie_secure=settings.cookie_secure).using(
            {"user_store": "accounts", "token_store": "accounts", "config": "auth_config"}
        ),
        "accounts_api": AccountsApi(settings).using(["accounts", "importer", "database"]),
        "roteiros": Roteiros().using(["database", "migrations"]),
        "roteiros_api": RoteirosApi(settings).using(["roteiros"]),
        "tags": Tags().using(["database", "migrations"]),
        "duplicates": Duplicates().using(["database", "migrations"]),
        "tags_api": TagsApi().using(["tags", "duplicates"]),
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
        # The last one added is the outermost: headers go on everything, including the 404s and 429s below.
        app.add_middleware(RateLimit, rules=default_rules(settings.write_limit_per_minute))
        app.add_middleware(HidePrivatePaths, public_hosts=settings.public_hosts)
        app.add_middleware(SecurityHeaders)
        # Mounted last so the API and /metrics win. Skipped when the frontend is not built.
        if settings.static_dir.is_dir():
            app.mount(
                "/", SinglePageFiles(directory=settings.static_dir, html=True), name="frontend"
            )

    docs = {} if settings.api_docs else {"docs_url": None, "redoc_url": None, "openapi_url": None}
    return create_app(system, configure=configure, title="Pied Piper", **docs)


app = build_app()
