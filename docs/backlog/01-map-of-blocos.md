# 1. Map of blocos (built; the map draws pins, base tiles still to be confirmed in a real browser)

A mobile-first map of Desfiles from a checked-in GeoJSON fixture (`data/sample/bloco_rua_gsview_2026_points.geojson`). No database yet. Each Desfile is a pin at its Concentração, with no routes.

## Scope
- FastAPI app with a read-only `/api/desfiles` served from the fixture, and a static SPA served by the same app (ADR 0003).
- MapLibre map (OpenFreeMap tiles, no key) with pins, a list view, and a day filter. Switched from Google Maps because of billing; see ADR 0004.
- Data labelled "2026 (provisional)" with PBH named as the source. It is official 2026 data, with Concentração pins only.

## Acceptance criteria
- Opens on a phone-sized viewport, shows pins for the selected day (31/01 to 22/02/2026), and tapping a pin shows name, time, address, neighborhood.
- Switching day updates pins and list.
- Provisional label and source credit are visible.
- Runs locally with one command.
