# 7. Next stop and travel time

The day-of flow.

## Scope
- "Next stop" view: next undone entry with time, pin and a deep link to Google Maps navigation.
- Conflict and travel warnings between adjacent entries: straight-line distance times 1.3 at about 4.5 km/h, labelled as an estimate. The 2026 data has no end time, so the check uses travel time to the next start plus a per-entry stay time (default 60 minutes, editable), labelled as an estimate. Pending the owner's confirmation.
- Then the cached Routes API (walking, Essentials) for adjacent legs only, cached per origin and destination pair in Postgres, with a monthly hard budget guard near 8,000 calls and straight-line fallback. Server key separate from the browser key and restricted to the Routes API.

## Acceptance criteria
- Overlapping or unreachable adjacent entries show a warning.
- Routes calls never exceed the budget, the counter is a metric, and the fallback is exercised by a test.
- Estimates are labelled and never presented as official times.
