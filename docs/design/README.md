# Design

Design decisions for the Pied Piper web app, made before slice 1 builds any UI. Terms follow `../../CONTEXT.md`.

- `principles.md`: what the UI optimizes for.
- `flows.md`: screen inventory, navigation and key user flows.
- `system.md`: visual identity, tokens, components, states, accessibility.
- `wireframes.html`: low-fidelity wireframes of the main screens (open in a browser).
- `hifi-v1-pill.html`: first high-fidelity pass (lilac, magenta/yellow/teal, rounded pills). Kept for rollback. The owner found it generic.
- `hifi-v2-lambe.html`: second pass, "lambe-lambe" street-poster direction: flat inks on newsprint-grey stock, heavy condensed type (Archivo), hard edges and offset shadows, stamps for Unofficial/Provisional labels, a lineup-first home instead of a map-app layout. Light and dark. Awaiting review. Needs network for the font.
- `../adr/0004-frontend-stack.md`: frontend stack.

## Assumptions to confirm

The design plan had three open questions that were not answered. These defaults are used until the user says otherwise:

- No visual reference. The palette and style are proposed from scratch.
- Light and dark themes (the user asked for dark). Default follows the OS, with a manual override in Conta.
- The UI shows the title "Carnaval BH". "Pied Piper" appears only in the about page and footer, since the public hostname is `carnaval`.
- `hifi-v3-transit.html`: third pass, transit-map direction: each day is a colored "line" (chip, Percursos and Roteiro line share its color), departure-board home, Roteiro as a line diagram with stations and walking hops, dashed outlines mean derived or estimated. One family (Atkinson Hyperlegible Next). Light and dark. Awaiting review. Needs network for the font.

## Status

`system.md` still documents the v1 tokens. If a pass is accepted, rewrite its color, type and component sections from that file (its `:root`/`[data-theme]` block is the token set).
