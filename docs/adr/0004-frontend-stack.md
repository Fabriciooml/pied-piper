# Frontend stack: React, Vite, TypeScript

A single-page app built to static files and copied into the one image (ADR 0003). React with Vite and TypeScript, MapLibre GL JS with free OpenFreeMap vector tiles (no key, no billing), TanStack Query for data fetching and refetch-on-focus, plain CSS with design tokens (no UI kit), and URL-driven filter state.

Considered and rejected: a server-rendered approach (more moving parts for a map-heavy client app), Google Maps (first choice, dropped: the owner's key sits on a project without billing, and billing is a cost and quota risk on a public link), and a UI component kit (adds weight and fights the custom look).

## Consequences

- A Node build stage is added to the Dockerfile, and the runtime image stays Python only.
- Refetch-on-focus fits the last-write-wins Roteiro model without websockets.
- Styling is plain CSS with tokens in one `theme/` folder, so a re-skin is a values change (see `docs/engineering-principles.md`).
- This is moderately hard to reverse once screens exist, hence this ADR.

## Amendment: map library

The map started on Google Maps (`@vis.gl/react-google-maps`). It was replaced by MapLibre with OpenFreeMap tiles in slice 1 when Google reported `BillingNotEnabledMapError` for the owner's key. Pins are DOM markers styled by theme tokens. Directions still open Google Maps through a plain URL, which needs no key. Revisit if tile quality or availability becomes a problem; the map is one component (`MapView.tsx`) and one style table.
