# Backlog

Vertical slices, built in order. Each one ships something usable and has acceptance criteria. Terms follow `CONTEXT.md`; decisions are in `docs/adr/`.

| # | Slice | Depends on |
|---|-------|-----------|
| 0 | Data spike (done) | none |
| 0b | Design | 0 |
| 1 | Map of blocos | 0, 0b |
| 2 | Deploy to homelab (LAN) | 1 |
| 3 | Postgres and Snapshot import | 2 |
| 4 | Full filters | 3 |
| 5 | Accounts and Admin | 3 |
| 6 | Roteiros (MVP) | 4, 5 |
| 7 | Next stop and travel time | 6 |
| 8 | Tags and Bloco merge | 5 |
| 9 | Public exposure and hardening | 6 |
| 10 | Change tracking and Edição archive | 3, 6 |

Slice 0b output lives in `docs/design/`. Slices 7, 8 and 10 can be reordered after 6. Slice 9 is a hard gate before any link leaves the LAN.

Rules for every slice:
- Follow `docs/engineering-principles.md`: simple, small, boring code a human can maintain, and token-only theming.
- Python services use the component repos listed in the user's CLAUDE.md (python-components, fastapi-component, postgres-component, prometheus-component). No Kafka.
- Homelab manifests live in the `davros` repo under `kubernetes/apps/pied-piper/`, with a `tests/test.sh`. Changes to the real cluster, Terraform or DNS need explicit approval, and the user commits by hand.
- UI is pt-BR, `America/Sao_Paulo`, mobile first.
- Anything not straight from PBH is labelled Unofficial.
