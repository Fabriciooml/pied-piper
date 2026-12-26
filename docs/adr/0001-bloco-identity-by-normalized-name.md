# Bloco identity is the normalized name

PBH's `ID_ATIVIDADE` identifies one Desfile, not a Bloco, and IDs do not overlap between the 2025 and 2026 layers. Tags, merges and overrides must survive from one Edição to the next, so a Bloco is identified by its normalized name (lowercase, no accents, no punctuation, collapsed spaces). Tags and merges attach to the Bloco. The Stationary override attaches to the Desfile, keyed by `ID_ATIVIDADE`.

## Consequences

- Names are messy (duplicates, casing, typos), so the importer flags near-duplicate names and an Admin merges them by hand.
- Two unrelated blocos with the same normalized name would be conflated. We accept this for a friends-only app and rely on the Admin merge/split.
