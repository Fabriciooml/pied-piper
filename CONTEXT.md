# Pied Piper

Mobile-first map of Carnaval de Belo Horizonte street blocos, where a group of friends builds shared itineraries and follows them on the day.

## Language

**Bloco**:
A street carnival group registered with the city (PBH). Identified across editions by its normalized name (lowercase, no accents, no punctuation, collapsed spaces). May or may not parade.

**Desfile**:
One appearance of a Bloco at a given date, time and place, known by its Concentração. Official 2026 data gives no route, so a Desfile is a single point on the map.

**Concentração**:
The point where a Desfile gathers and starts.

**Percurso**:
The path a Desfile travels. **Deferred:** PBH publishes no 2026 routes, so the app shows none for now. Prior-year routes (2024, 2025) exist and could later be shown as Unofficial.

**Stationary**:
**Deferred** with Percurso. It would mark a Desfile whose route is shorter than 100 m, and only matters once routes are shown.

**Roteiro**:
A titled, ordered list of Desfiles to attend, across any days of one Edição. Each entry can carry a note and a shared done check-off visible to everyone.

**Edição**:
One year of Carnaval. A Roteiro belongs to one Edição. Past Edições stay readable but read-only.

**Folião**:
A person attending Desfiles. Uses a Roteiro to plan and, on the day, to find where to go next.

**Account holder**:
Anyone with an account. Every Account holder can edit every Roteiro and add Tags. Anyone with a Roteiro link can view it without an account.

**Admin**:
The only role that can create accounts. Issues an **Invite** to each new person, can remove Tags, merge duplicate Blocos, and trigger a pull.

**Invite**:
A magic link an Admin creates and shares by hand. The invitee uses it once to choose their own username and password.

**Tag**:
An unofficial label an Account holder attaches to a Bloco: a music style from a closed list, or LGBT-friendly. LGBT-friendly has no negative value, because absence means unknown, never "not friendly". Records who added it and when.

**Snapshot**:
A versioned import of the official PBH bloco data. A newer Snapshot supersedes the older one, but older ones are kept. Tags and overrides live outside Snapshots.

**Provisional**:
Label on 2026 data (official PBH data for the 2026 edition) shown as a stand-in until the 2027 Snapshot is published.

**Unofficial**:
Anything not taken straight from PBH data: estimated travel times, the per-entry stay time, Tags. Always labelled as such in the UI.

## Relationships

- A **Bloco** has zero or more **Desfiles** and zero or more **Tags**.
- A **Desfile** has a **Concentração**. A **Percurso** is deferred.
- A **Roteiro** belongs to one **Edição** and contains ordered **Desfiles**.
- A **Snapshot** contains the Blocos and Desfiles as published by PBH at import time.
- Tags and Bloco merges attach to the **Bloco**.

## Flagged ambiguities

- "route" was used for both the parade path and the user's itinerary. Resolved: **Percurso** = parade path, **Roteiro** = itinerary.
- "Collaborator" was proposed, then dropped: every Account holder edits every Roteiro.
