# Visual system

## Identity

Tone: warm, loud, and legible. Carnaval colors on a warm paper background, with strong ink text. The wordmark in the UI is **Carnaval BH**. "Pied Piper" appears on the About page and footer only.

## Color tokens

Two themes, both required. The theme follows the OS setting by default, with a manual override in Conta (Automático, Claro, Escuro) saved per device. All text pairs pass WCAG AA. Ratios were computed.

Light:
- `--bg` #FBF8FF (lilac-white), `--surface` #EDE7F8, `--raised` #FFFFFF, `--line` #D8CFEA.
- `--ink` #1B1530 text on bg 16.7:1. `--muted` #625A78 on bg 6.1:1, on surface 5.3:1.
- `--primary` #B0125B (magenta): on bg 6.5:1, white on primary 6.8:1.
- `--accent` #FFC93C (yellow) with ink on it 11.4:1. `--teal` #0B6B6A on bg 6.0:1.
- `--warn-bg` #FFF1CC with `--warn-ink` #8A4B00, 6.1:1.

Dark:
- `--bg` #14101F, `--surface` #241C38, `--raised` #2E2447, `--line` #3A2F57.
- `--ink` #F4EFFA on bg 16.5:1. `--muted` #A9A0C2 on bg 7.6:1, on surface 6.5:1.
- `--primary` #FF6FAB: on bg 7.2:1, with bg-colored text on primary 7.2:1.
- `--accent` #FFC93C with dark text on it 12.2:1. `--teal` #45D6CF on bg 10.5:1.
- `--warn-bg` #3A2A10 with `--warn-ink` #FFD98A, 10.2:1.

The light background is a cool lilac-white rather than cream, to keep the identity from reading as a generic warm-paper template. Meaning is never carried by color alone: every state also has an icon or text.

## Type and spacing

- Display: Bricolage Grotesque (variable, self-hosted subset, weights 500, 700, 800) for the wordmark, headings, day numbers and every time. Body: system UI stack for speed. 16 px base, scale 13, 15, 17, 24, 30, 40. Times use tabular numbers.
- 4 px spacing grid. Tap targets at least 48 px. Sheet corners 16 px.

## Data-honesty labels

One pattern, three kinds, always a small chip with an icon and text:
- **Provisional** (yellow chip): "2026 (provisional)".
- **Unofficial** (warn chip): derived or user-added. Examples: "início estimado", "tag de usuário".
- **Estimativa** (warn chip): travel time and duration.
Official PBH values have no chip. Tapping any chip explains it in one sentence.

## Map

- Muted base map in both themes (OpenFreeMap `positron` for light, `dark` for dark) so pins stand out. The theme-to-style table is `frontend/src/theme/mapStyles.ts`.
- Pin: a ticket-shaped label showing the start time, with a pointer. The selected ticket is larger and magenta with a ring and shows the bloco name. Stationary Desfiles get a squarer ticket with a dashed inner border. Done entries turn grey.
- Percursos are deferred: official 2026 data has only a Concentração point per Desfile. Each Desfile is a pin. If prior-year routes are added later, they must carry the Unofficial label.
- Clustering at low zoom.

## Components

Day chips, filter chips, search field, bottom sheet (three snap points), Desfile card, Roteiro entry (drag handle, note, check), warning banner, status chip, tab bar, primary and secondary buttons, empty state, toast, form field.

## Accessibility

- Contrast as above, visible focus ring, logical focus order, full keyboard operation of lists and sheets.
- Pins have accessible names ("Bloco X, 14h, Savassi"), and the list view is the non-map equivalent.
- Drag reorder also has up and down buttons.
- Respect reduced motion. No color-only meaning.

## Theming (how to change the look later)

All look-and-feel values are CSS custom properties in one `theme/` folder, and components use only semantic tokens. To re-skin the app, edit the token values. To add a theme, add one token file and one entry in the theme list. The map style and the pin colors read from the same tokens. Details and the lint check that enforces this are in `../engineering-principles.md`.
