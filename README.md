# Pied Piper

Mobile-first map of Carnaval de Belo Horizonte street blocos, where friends build shared itineraries (Roteiros). Domain words are in `CONTEXT.md`, decisions in `docs/adr/`, the slice order in `docs/backlog/`, data findings in `docs/spike-findings.md`.

Current state: slice 3. The backend imports the official 2026 PBH programação (Concentração points only; PBH publishes no 2026 routes) into Postgres as versioned Snapshots, once a day, and the map and list read the latest good one.

## Run

```
make install
make db                                         # development Postgres in Docker
make run                                        # http://localhost:2000 (the first import runs at startup)
```

For development run `make db`, then `make dev-api` and `make dev-web` in two terminals and open http://localhost:1996. The map uses free OpenFreeMap tiles, so no key or account is needed.

`make test` and `make lint` check everything (backend tests start their own Postgres, so Docker must be running). `make import` runs one PBH import by hand, and `make admin USER_NAME=fab` creates an Admin (it asks for a password). Every other account comes from an invite made on the Admin page (`/admin`). `make help` lists all commands.

## Layout

- `backend/`: FastAPI app built from components (python-components + fastapi-component). All settings are in `pied_piper/settings.py`.
- `frontend/`: React + Vite + TypeScript. Every color, font and spacing value lives in `src/theme/`; components use tokens only, and `make lint` fails if they don't. To add a theme, see the comment at the top of `src/theme/themes/light.css`.
- `backend/migrations/`: plain SQL files, applied once each at startup. Settings (database, PBH source and layer, import interval) are all in `pied_piper/settings.py`.
- `data/sample/`: PBH data samples. `prototype/`: throwaway UI prototype, safe to delete.
