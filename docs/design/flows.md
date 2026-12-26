# Screens and flows

## Navigation

Map is home. A bottom tab bar has four items: **Mapa**, **Lista**, **Roteiros**, **Conta**. Detail and filters open as a draggable bottom sheet (peek, half, full) over the map. Mapa and Lista show the same filtered set: filters apply to both, and selecting an item in one highlights it in the other. State lives in the URL (day, filters, selected Desfile) so any view is linkable and the back button works.

## Screen inventory

1. **Mapa**: map with pins, day chips on top, filter button, search field, sheet with the selected Desfile.
2. **Lista**: the same Desfiles as a list grouped by time, with the same filters.
3. **Filtros** (sheet): day, time range, neighborhood, name search, music style, LGBT-friendly.
4. **Detalhe do desfile** (sheet): name, date, time, address, neighborhood, a mini map, Tags, "adicionar ao roteiro", link to source, official/unofficial labels.
5. **Roteiros**: list of Roteiros for the current Edição, and a new Roteiro button.
6. **Roteiro**: title, entries grouped by date, drag to reorder, note, check-off, warnings between entries, share link, "próxima parada".
7. **Roteiro por link** (no login): the same screen read-only, with a prompt to log in to edit.
8. **Próxima parada**: full-width card with the next undone entry, time, distance, "abrir no Google Maps", and a done button.
9. **Tags** (sheet on Detalhe): add a style or the LGBT-friendly flag, shows who added it.
10. **Entrar** and **Convite**: login, and the one-time Invite page where the invitee picks username and password.
11. **Admin**: accounts, create Invite, "atualizar dados agora", last import status, tag removal, merge Blocos. Reachable only on the LAN host.
12. **Sobre**: data source, Provisional note, credits, "Pied Piper".
13. **Conta**: profile, theme (Automático, Claro, Escuro), logout.

## Key flows

**Browse and add.** Open map, pick a day, filter by neighborhood, tap a pin, read the sheet, tap "adicionar ao roteiro", choose a Roteiro or create one. Not logged in: the add button asks to log in and returns to the same Desfile.

**Build with a friend.** Open Roteiro, add entries from the map, drag to order, a friend opens the same Roteiro, adds an entry, and the first user sees it on the next refetch. A small "editado por" line shows the last editor.

**Follow on the day.** Open the app, the Roteiros tab remembers the active Roteiro, "próxima parada" is pinned at the top. Tap to see it, open Google Maps for directions, tap done on arrival, and the next entry advances.

**Accept an Invite.** Open the magic link, choose a username and password, and land on Mapa logged in. An expired or used link shows a clear message and tells the user to ask the Admin.

**Admin maintenance.** On the LAN host, open Admin, trigger a pull, read the result and any near-duplicate Bloco names, merge them, remove a bad Tag.

## Cross-cutting states

- **Provisional**: a persistent chip "2026 (provisional)" next to the day chips while the Edição is not 2027.
- **Stale data**: a banner when the last successful import is older than 36 hours.
- **Offline**: last loaded Desfiles and the open Roteiro remain readable. Edits are blocked with a clear message, not silently queued.
- **Routes budget exhausted**: warnings fall back to estimates and the label says "estimativa".
- **Read-only Edição**: past years show a lock note and hide edit controls.
