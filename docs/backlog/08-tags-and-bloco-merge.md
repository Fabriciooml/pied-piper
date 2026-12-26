# 8. Tags and Bloco merge

Status: built and tested (backend 61 tests, frontend 96, and a live run on the real 2026 data). Differences from the plan: possible duplicates are computed when the Admin opens the page, not stored at import time, so they are always current; a pair can be dismissed as "different blocos". On the real 2026 names it finds 5 pairs, most of them different blocos (e.g. Saudade and Saúde), which is why nothing is merged automatically. An Admin can remove any Tag, and the person who added a Tag can remove it too.

Crowd-sourced, unofficial metadata.

## Scope
- Tags on Blocos: music style from a closed list, and an LGBT-friendly flag with no negative value. Any Account holder can add one. Each records who and when. Admin can remove any Tag.
- Tag filters: style multi-select and LGBT-friendly on/off, with a hint for untagged blocos.
- Importer flags near-duplicate normalized names. Admin UI to merge Blocos.
- No inference of tags from names.

## Acceptance criteria
- Tags survive a new Snapshot.
- Merged Blocos keep their Tags and Desfiles.
- Filtering by a tag lists only tagged matches and shows how many blocos are untagged.
- All tag UI is labelled as user-added and unofficial.
