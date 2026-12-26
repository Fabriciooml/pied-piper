# Import from the PBH GeoServer into versioned Snapshots

The only official source with per-bloco data is PBH's OGC services (WFS, no auth). For 2026 it is `app_servicos:BLOCO_RUA_GSVIEW_2026` on `bhmapogcbase.pbh.gov.br`, which has points only and no routes. Older editions live on the same host and on `atlantida.pbh.gov.br`. The services are undocumented, have no stated license, and layer names, hosts and years change by edition (see `docs/spike-findings.md`). We pull it daily (and on demand from the Admin page) into Postgres as versioned Snapshots, with a layer-aware importer where host, layer and field mapping are settings, so the 2027 layer is a config change. The app never calls PBH at request time. A failed pull keeps serving the last Snapshot and raises an alert.

CKAN and the Prefeitura PDF were rejected: CKAN has no bloco data, and the PDF has no dates or routes and contains CPFs, which we never ingest.

## Consequences

- The app depends on an unofficial endpoint, so PBH data is always labelled with its source and Edição.
- Older Snapshots are kept, so Desfiles can be diffed ("changed since you added it", "no longer listed").
