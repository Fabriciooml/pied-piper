# Engineering principles

The owner maintains this code by hand. Every choice below favors the next human reader over cleverness. These rules apply to backend, frontend and infrastructure code, and to anything generated here.

## Maintainability

1. **Boring and obvious.** Prefer plain, well-known patterns over clever abstractions. A reader who knows Python or TypeScript should follow any file without learning a framework of our own.
2. **Small, named pieces.** Short functions and modules, each doing one job, with names from `CONTEXT.md` (Bloco, Desfile, Percurso, Roteiro, Snapshot). No catch-all `utils` or `helpers` files.
3. **No premature abstraction.** Three similar lines beat a generic helper. Add an abstraction only when the third real use appears, and delete it when it stops paying for itself.
4. **Few dependencies.** Each new library needs a reason that fits in one sentence. Use the component repos for Python tools as the owner's CLAUDE.md says, and standard library or existing dependencies otherwise.
5. **Explicit over implicit.** No hidden global state, no metaprogramming, no auto-wired magic. Dependencies are passed in, configuration is read in one place.
6. **Typed boundaries.** Type hints in Python and strict TypeScript. API request and response shapes are declared once, as models, and the frontend types come from them.
7. **Tests describe behavior.** Test the importer against saved sample data, the API through its public endpoints, and key UI logic. Tests are the documentation of rules like the Stationary heuristic.
8. **Comments say why, not what.** Rules that come from the data (PBH quirks, thresholds, fallbacks) get a comment and a link to the relevant ADR or backlog note.
9. **Config in one place.** Layer names, field mappings, thresholds, budgets and feature switches live in a single settings module and are documented there. Changing the 2027 layer or the Routes budget is an edit to that file.
10. **One way to run things.** A short `README` and a `Makefile` (or equivalent) with `dev`, `test`, `lint`, `build`. A new reader gets a running app with one command.
11. **Migrations are plain SQL or a simple migration tool**, reviewed by hand, never generated and applied blindly.
12. **Readable errors and logs.** Failures say what happened and what to check. Importer runs log counts and the Snapshot id.

## Frontend

- Components are small and dumb: props in, markup out. Data fetching lives in a thin layer, filter state lives in the URL.
- Plain CSS in a few files, organized by component, using design tokens. No CSS-in-JS and no utility-class framework.
- No custom build pipeline beyond Vite's defaults.

## Theming

The look must be changeable later by editing one place, without touching components.

1. **Tokens only.** Every color, font, radius, spacing step, shadow and motion value is a CSS custom property defined in a single `theme` folder, for example `theme/tokens.css`, `theme/light.css`, `theme/dark.css`. Components reference semantic tokens (`--surface`, `--primary`, `--on-primary`, `--ink`, `--muted`, `--warn-bg`), never raw values like `#B0125B`.
2. **Semantic names, not color names.** `--primary` is a role, not "magenta". Re-skinning means changing values, not renaming things.
3. **Themes are data.** Adding or editing a theme (the user can add a third later) is one new file of token values plus one entry in a theme list. Dark and light are two such files.
4. **Fonts in one place.** Font families and the font loading are declared once in the theme folder.
5. **Map styling follows the theme.** Pins are styled with the same tokens, and each theme names its map style in one small table (`theme/mapStyles.ts`), so a re-skin carries into the map.
6. **No theme logic in components.** Components never branch on "is dark". The theme switch sets one attribute on the root element and CSS does the rest.
7. **A lint check.** A simple script or lint rule fails the build if a component stylesheet contains a hex color or a raw font family. This keeps rule 1 true over time.
8. **Documented.** `docs/design/system.md` lists the tokens and what each role means, and a short "how to add a theme" section is kept up to date.

## How this is enforced

- Review checklist for every slice: Does a new reader follow it? Is there a new dependency, and is it justified? Any raw color values? Any logic hidden in a clever helper?
- Slices are small, so each change is reviewable in one sitting.
