# 3. Postgres and Snapshot import

Status: backend built and tested against a real Postgres and the live PBH layer (450 Desfiles, 422 blocos). The `davros` side is drafted (env wiring, alert rule, and a tracked, re-runnable `make pied-piper-db` in `davros` that creates the database, role and encrypted secret, and is part of the fresh-cluster setup) and waits for the owner to run it, commit and push.

Move from the fixture to real, versioned data (ADR 0002).

## Scope
- Database and role on the shared Postgres, credentials in a SOPS secret.
- Schema: Edição, Snapshot, Bloco (normalized-name identity, ADR 0001), Desfile (`ID_ATIVIDADE`), and geometry.
- Layer-aware importer driven by config (host, layer name, field mapping, Edição), so the 2027 layer is a config change. First source: `app_servicos:BLOCO_RUA_GSVIEW_2026` on `bhmapogcbase.pbh.gov.br` (WFS 2.0.0, `srsName=EPSG:4326`, points).
- Daily scheduler in the API process. Migrations run on startup or as a job.
- Metrics: age of last successful import, feature counts per Snapshot. Alert if no successful pull in 36 hours.

## Acceptance criteria
- An import creates a new Snapshot and the API serves the latest one.
- A failed pull leaves the previous Snapshot served and sets the failure metric.
- Re-importing unchanged data is idempotent in content (new Snapshot, no duplicate Blocos).
- Older Snapshots remain queryable.
- The importer has tests against the saved sample data.
