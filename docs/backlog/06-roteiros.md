# 6. Roteiros (MVP)

The core value: a shared itinerary.

## Scope
- Create and edit a Roteiro: title, ordered Desfiles across any days of one Edição, grouped by date in the UI.
- Per-entry optional note and a shared done check-off.
- Edits are small operations (add, remove, reorder, set note, toggle done), last write wins, refetch on focus.
- Any Account holder can edit any Roteiro. Anyone with the link can view without login (unguessable id).
- "Add to Roteiro" from the map and list.

## Acceptance criteria
- Two accounts edit the same Roteiro and see each other's changes after refetch.
- A logged-out visitor can open the link read-only and cannot call write endpoints.
- Reordering and removing entries persists.
- Check-off is visible to everyone viewing.
- This slice is the MVP. Usable on the LAN; sharing beyond it waits for slice 9.
