# Pied Piper

Carnaval BH street-bloco map with shared itineraries. Read `CONTEXT.md` for the domain language, `docs/adr/` for decisions, `docs/backlog/` for the slice order, `docs/design/` for the UI, and `docs/engineering-principles.md` for how code is written here.

Hard rules:
- The owner maintains this by hand. Keep code simple, small and boring. See `docs/engineering-principles.md`.
- Theming is token-based and lives in one folder. Components never contain raw colors or fonts.
- Python services use the component repos from the owner's global CLAUDE.md (python-components, fastapi-component, postgres-component, prometheus-component). No Kafka.
- Anything not straight from PBH data is labelled Unofficial. Never ingest the personal data (CPFs) in the Prefeitura PDF.
- Homelab changes go in the `davros` repo and need explicit approval. The owner commits by hand.
