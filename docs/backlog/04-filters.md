# 4. Full filters

Status: built and tested (53 frontend tests, and a look at it with real 2026 data).

Complete the discovery experience. Percursos and the Stationary flag are deferred, because official 2026 data has no routes (see `../spike-findings.md`). A later slice can add prior-year routes as an Unofficial overlay.

## Scope
- Filters: day, time range, neighborhood, name search.
- Detail sheet with address, time, source link.

## Acceptance criteria
- Each filter narrows both list and map, and filters combine.
- Selecting a Desfile highlights its pin and shows the detail sheet.
