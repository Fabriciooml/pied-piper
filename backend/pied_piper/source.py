"""Reading Desfiles from PBH: download, parse, validate.

Official 2026 data has only the Concentração point of each Desfile, no route.
"""

import json
from dataclasses import dataclass
from pathlib import Path

import httpx

from pied_piper.settings import Settings

# PBH's servers answer plain scripts poorly, so identify as a browser and go slowly.
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; pied-piper importer)"}
RETRIES = 3


@dataclass(frozen=True)
class DesfileRecord:
    """One Desfile as read from PBH, before it is stored."""

    pbh_id: int
    bloco: str
    date: str  # ISO date, e.g. 2026-02-14
    time: str  # HH:MM
    address: str
    neighborhood: str
    lat: float
    lng: float


def parse_feature(feature: dict) -> DesfileRecord:
    """Turn one PBH GeoJSON feature into a DesfileRecord."""
    props = feature["properties"]
    day, month, year = props["DATA_DESFILE"].split("/")
    lng, lat = feature["geometry"]["coordinates"]
    street = " ".join(
        str(part)
        for part in (props.get("SIGLA_TIPO_LOGRADOURO"), props.get("NOME_LOGRADOURO"))
        if part
    ).title()
    number = props.get("NUMERO_IMOVEL")
    return DesfileRecord(
        pbh_id=props["ID_ATIVIDADE"],
        bloco=props["CATEGORIA"].strip(),
        date=f"{year}-{month}-{day}",
        time=props["HORA_DESFILE"],
        address=f"{street}, {number}" if number else street,
        neighborhood=props.get("NOME_BAIRRO_POPULAR") or "",
        lat=lat,
        lng=lng,
    )


def parse_features(features: list[dict]) -> list[DesfileRecord]:
    records = [parse_feature(f) for f in features if f.get("geometry")]
    return sorted(records, key=lambda r: (r.date, r.time, r.bloco, r.pbh_id))


async def fetch_features(settings: Settings) -> list[dict]:
    """Raw GeoJSON features from the configured source."""
    if settings.source_kind == "file":
        return json.loads(Path(settings.source_file).read_text(encoding="utf-8"))["features"]
    if settings.source_kind != "wfs":
        raise ValueError(f"PBH_SOURCE must be 'wfs' or 'file', got {settings.source_kind!r}")

    params = {
        "service": "WFS",
        "version": "2.0.0",
        "request": "GetFeature",
        "typeNames": settings.source_layer,
        "outputFormat": "application/json",
        "srsName": "EPSG:4326",
        "count": "5000",
    }
    last_error: Exception | None = None
    async with httpx.AsyncClient(headers=HEADERS, timeout=60, follow_redirects=True) as client:
        for attempt in range(RETRIES):
            try:
                response = await client.get(settings.source_url, params=params)
                response.raise_for_status()
                return response.json()["features"]
            except (httpx.HTTPError, ValueError, KeyError) as error:
                last_error = error
    raise RuntimeError(f"PBH download failed after {RETRIES} attempts: {last_error!r}")
