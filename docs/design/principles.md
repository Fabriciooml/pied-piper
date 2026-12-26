# Design principles

1. **Street first.** Used standing in a crowd, one-handed, in bright sun, on mobile data. Every primary action reachable with a thumb, tap targets at least 48 px, text at least 16 px, contrast at least 4.5:1.
2. **Map is home.** The map and the current selection are always one gesture away. Everything else is a sheet over the map, never a page that loses the map.
3. **Plan fast, follow faster.** Two modes share one app: planning (browse, filter, build a Roteiro) and following (next stop, check-off). Following mode needs at most two taps from launch.
4. **Honest data.** Official PBH data, derived data and user-added data look different. Anything Unofficial, Provisional or estimated is labelled with one consistent pattern, never hidden.
5. **Shared by default.** A Roteiro is a group object. Show who changed what and keep edits cheap and forgiving (undo, last write wins).
6. **Calm under failure.** Stale data, no network, an exhausted Routes budget and a failed import all have a visible but non-blocking state. The app keeps working from the last good data.
7. **Brazilian Portuguese, plain words.** Short labels, no jargon, 24-hour times, `dd/mm`, `America/Sao_Paulo`. Domain words (Bloco, Desfile, Percurso, Roteiro, Concentração) are used as users say them.
8. **Fast on a bad network.** First paint under 2 s on 4G. The Desfile list is one small cached request, and map tiles are the only heavy asset.
