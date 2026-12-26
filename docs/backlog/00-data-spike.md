# 0. Data spike (done)

Findings are in `../spike-findings.md`. Official 2026 data is points only, so Percursos are deferred.

Learn the real shape of the PBH data before designing the schema. Throwaway scripts, not committed to the app.

## Scope
- Pull `BLOCO_RUA_VIEW` and `BLOCO_RUA_GSVIEW` over WFS (EPSG:4326, browser User-Agent, rate limited).
- Confirm which Edição `BLOCO_RUA_VIEW` is, by spot-checking 5 to 10 blocos against published PBH 2026 listings.
- Measure how many Desfiles have a route of 2 or fewer points or near-zero length (Stationary heuristic).
- Compute the median start to dispersal duration from the 2025 layer.
- List near-duplicate Bloco names after normalization.
- Check that start/end from first/last coordinates is plausible against the address field.

## Acceptance criteria
- A short findings note states the year of `BLOCO_RUA_VIEW`, the Stationary threshold chosen, the median duration, and the duplicate count.
- Sample GeoJSON saved for use as the slice 1 fixture.
- Any surprise (missing fields, bad geometry, encoding) is written down.
