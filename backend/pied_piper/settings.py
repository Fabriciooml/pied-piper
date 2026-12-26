"""All configuration in one place. Everything comes from environment variables."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

# Where the official 2026 programação lives (see docs/spike-findings.md). The layer and host
# change by edition, so they are settings: importing 2027 is a configuration change.
DEFAULT_WFS_URL = "https://bhmapogcbase.pbh.gov.br/bhmapogcbase/wfs"
DEFAULT_LAYER = "app_servicos:BLOCO_RUA_GSVIEW_2026"


@dataclass(frozen=True)
class Settings:
    database_url: str
    # "wfs" downloads from PBH. "file" reads a local GeoJSON, for development and tests.
    source_kind: str
    source_url: str
    source_layer: str
    source_file: Path
    edition_year: int
    provisional: bool
    source_name: str
    import_interval_hours: float
    # A new import with fewer than this share of the previous Desfiles is treated as broken.
    import_min_ratio: float
    # Signs login tokens. Required (at least 32 characters); there is no default on purpose.
    jwt_secret: str
    # The refresh cookie is Secure (HTTPS only). Turn off only for plain-http local development.
    cookie_secure: bool
    invite_days: int
    # Hostnames that face the internet. The Admin tools and /metrics answer 404 on them.
    public_hosts: tuple[str, ...]
    # Most changes (POST, PUT, PATCH, DELETE) one client address may make per minute.
    write_limit_per_minute: int
    # Serve the interactive API docs (/docs). Off by default: they help an attacker more than a visitor.
    api_docs: bool
    # Built frontend. When the folder is missing (backend-only dev) the API still works.
    static_dir: Path


def load_settings() -> Settings:
    env = os.environ.get
    return Settings(
        database_url=env(
            "DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/pied_piper"
        ),
        source_kind=env("PBH_SOURCE", "wfs"),
        source_url=env("PBH_WFS_URL", DEFAULT_WFS_URL),
        source_layer=env("PBH_LAYER", DEFAULT_LAYER),
        source_file=Path(
            env("PBH_FILE", REPO_ROOT / "data/sample/bloco_rua_gsview_2026_points.geojson")
        ),
        edition_year=int(env("EDITION_YEAR", "2026")),
        provisional=env("EDITION_PROVISIONAL", "true").lower() == "true",
        source_name=env("SOURCE_NAME", "Prefeitura de Belo Horizonte"),
        import_interval_hours=float(env("IMPORT_INTERVAL_HOURS", "24")),
        import_min_ratio=float(env("IMPORT_MIN_RATIO", "0.5")),
        jwt_secret=env("JWT_SECRET_KEY", ""),
        cookie_secure=env("COOKIE_SECURE", "true").lower() == "true",
        invite_days=int(env("INVITE_DAYS", "7")),
        public_hosts=tuple(
            h.strip().lower() for h in env("PUBLIC_HOSTS", "").split(",") if h.strip()
        ),
        write_limit_per_minute=int(env("WRITE_LIMIT_PER_MINUTE", "120")),
        api_docs=env("API_DOCS", "false").lower() == "true",
        static_dir=Path(env("STATIC_DIR", REPO_ROOT / "frontend/dist")),
    )
