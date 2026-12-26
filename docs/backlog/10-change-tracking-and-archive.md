# 10. Change tracking and Edição archive

## Scope
- Compare a Roteiro's Desfiles against the latest Snapshot. Mark entries "changed since you added it" (date, time or place) and "no longer listed" (greyed out).
- After Ash Wednesday, an Edição becomes read-only. Past Edições stay browsable.
- Import the 2027 layer when PBH publishes it and drop the Provisional label for that Edição.

## Acceptance criteria
- A changed Desfile in a new Snapshot flags existing Roteiro entries.
- A removed Desfile never deletes the entry.
- Writes to a past Edição are rejected.
- The 2027 import needs configuration only, no code change.
