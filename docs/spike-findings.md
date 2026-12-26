# Slice 0: data spike findings

Pulled on 2026-12-23 from the PBH GeoServer (`atlantida.pbh.gov.br/geoserver`), EPSG:4326, browser User-Agent. Samples are in `data/sample/`.

## Headline: official 2026 data exists, but with points only (no routes)

Found on a different PBH host, `bhmapogcbase.pbh.gov.br`, not on `atlantida` (found by a research sub-agent, then verified by hand):

- `app_servicos:BLOCO_RUA_GSVIEW_2026` at `https://bhmapogcbase.pbh.gov.br/bhmapogcbase/wfs` (WFS 2.0.0, no auth, `srsName=EPSG:4326` works). **450 features, all Point, all `APROVADO`.** Dates 31/01/2026 to 22/02/2026, with the weekday pattern of the real 2026 calendar (peak Sat 14 to Tue 17/02: 59, 71, 55, 42). Well-known blocos are present (Então, Brilha! and Bloco Micareteiros on 14/02). Fields: `ID_ATIVIDADE`, `CATEGORIA` (bloco name), `CATEGORIA_SEMACENTO`, `DATA_DESFILE` (dd/mm/yyyy), `HORA_DESFILE`, `DATA_HORA` (UTC ISO), address (`SIGLA_TIPO_LOGRADOURO`, `NOME_LOGRADOURO`, `NUMERO_IMOVEL`), `NOME_BAIRRO_POPULAR`, status fields, `SLUG`. 422 distinct blocos. Sample: `data/sample/bloco_rua_gsview_2026_points.geojson`.
- The geometry is the **Concentração point only**. There is no start/end pair, no route and no dispersal time. No 2026 route layer exists on any PBH host checked (`atlantida`, `bhmapogcbase`, `geoservicos`).
- The same host also has `BLOCO_RUA_GSVIEW_2022` to `_2025` and `app_eventos:eventos_carnaval` (LineString routes, **2024**, 588 features, same fields as the old `BLOCO_RUA_VIEW`).
- Other findings from the first pass: `app_eventos:BLOCO_RUA_GSVIEW` on `atlantida` is 2025 (623 routes, start and dispersal times). `BLOCO_RUA_VIEW` and `carnaval:DESFILE` there are older editions (the weekdays do not fit 2026), and the earlier guess that `BLOCO_RUA_VIEW` was 2026 was wrong. `carnaval_trajeto` is only a map style, not a layer. The eventosbh app needs a Keycloak login, so it is not a source.
- The Prefeitura 2026 page (`/belotur/carnaval-2026`) has only PDFs (results, rules, contracts). No data files.

### Prior-year routes as an unofficial overlay

Matching by normalized bloco name:
- 265 of the 422 blocos of 2026 have a 2025 route, and 287 have a 2025 or 2024 route.
- For the 284 matched 2026 desfiles, the 2025 route start is within 300 m of the 2026 concentration point for 226 (80%). Median distance 37 m, 90th percentile 1,356 m.

So most blocos repeat their path, but not all. A prior-year route would have to be shown as Unofficial ("percurso de 2025") and never as the 2026 route.

## Stationary heuristic (only relevant for prior-year routes)

The 2026 layer has no geometry to classify, so Stationary cannot be inferred for 2026 and every 2026 Desfile is a Concentração pin. Measured on the 623 LineString routes in the 2025 layer, for use if prior-year routes are shown:

- 195 routes (31%) have 2 or fewer points, but only 9 are shorter than 30 m. Most 2-point routes are short straight parades of 100 to 400 m, not fixed points.
- Length quantiles (m), deciles 10 to 90: 108, 166, 286, 370, 436, 532, 629, 769, 1012.
- Routes shorter than 100 m: 59 (9%). Shorter than 150 m: 112 (18%). Shorter than 250 m: 168 (27%).

The "2 or fewer points" rule would mark almost a third of all Desfiles as Stationary, which is wrong. **Proposed rule:** Stationary when the route length is under 100 m (about 9%), with Admin override. A 2-point route longer than that is a short straight Percurso. The threshold is a setting. Revisit it after viewing real routes on a map.

## Duration: the data does not support conflict warnings as designed

The 2026 layer has no dispersal time at all. For 2025:

- Start to dispersal median is 420 min (7 h), p10 300 min and p90 420 min. 16 rows have a negative duration. The window is the whole permitted occupancy of the street, not the walking time of the parade. A 7 hour duration would flag nearly every pair of nearby blocos as conflicting.
- **Proposed change:** do not derive a duration from `HORA_DISPERSAO`. Conflict warnings use travel time to the next start only, with an optional fixed "time at each bloco" setting (default 60 minutes, editable per Roteiro entry). This replaces the median-duration idea in slice 7.

## Bloco identity (ADR 0001)

- 570 distinct raw names collapse to 569 after normalization, so names are clean in this edition (one trailing-space variant).
- 54 blocos have more than one Desfile, so the Bloco/Desfile split is real.
- Importer must still strip trailing whitespace and be case-insensitive.

## Other facts

- No missing start times and no missing neighborhoods in the 2025 layer.
- WFS works without auth, with `srsName=EPSG:4326`. Without it, coordinates are projected (probably EPSG:31983).
- No audience, regional, genre or LGBT field exists in any layer, as earlier found.
- Neither layer has a license statement.

## Decisions needed from the owner

1. 2026 Desfiles come from `BLOCO_RUA_GSVIEW_2026` as pins (Concentração). Percursos are not available officially for 2026. Show prior-year routes as an Unofficial overlay, or no routes at all?
2. Accept a fixed per-entry stay time (default 60 minutes, editable) instead of any dispersal-based duration, since 2026 has no end time?
3. The importer reads a different host and layer family than first planned. Keep it layer-driven and make the host, layer, and field mapping settings.

After these, `CONTEXT.md` (Percurso, Stationary, Provisional), ADR 0002 and backlog slices 1, 3, 4 and 7 need edits.
