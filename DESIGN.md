---
name: Talent Explorer — Chroma Optics Duality
mode: operate
platform: web
themes:
  - light
  - dark
fonts:
  display: Bodoni Moda
  sans: Schibsted Grotesk
  mono: Fragment Mono
---

# Design System — Chroma Optics Duality

## 1. Visual World & Intent
Talent Explorer serves Engineering Managers and Technical Recruiters narrowing hundreds of candidate profiles down to a 3–5 person shortlist. The **Chroma Optics Duality** visual identity pairs two cohesive optical worlds derived directly from the approved fluted-glass and botanical-crimson art references:

- **Light Mode (`[data-theme='light']` — Prism CAD Atelier):** Stark Gallery White (`#FFFFFF`) canvas, Frosted Pearl (`#FAF9FD`) planes, `Schibsted Grotesk` technical precision paired with `Bodoni Moda` editorial accents and `Fragment Mono` tabular metrics, fluted lavender-apricot (`#9370DB` / `#C4B5FD` / `#E59872`) optical sculpture, botanical olive-sage matched-skill tags, and an **Electric Orchid** (`#D946EF` 4-sided `1px` frame, `#7C1D6F` label ink) CAD selection leader line linking the active candidate row to the right-hand Fluted-Glass Specimen Studio.
- **Dark Mode (`[data-theme='dark']` — Chroma Optics Studio):** Velvet Archival Obsidian (`#0B0A10`) canvas, Elevated Darkroom Plane (`#13121B`), high-contrast `Bodoni Moda` Didone serif names and brand wordmark paired with `Schibsted Grotesk` UI and `Fragment Mono` specs, fluted peony-crimson / iris / apricot (`#E0486C` / `#9370DB` / `#E59872`) optical refraction, botanical olive-sage (`#1F2819` / `#C8DE9F`) matched skills, crimson-rose (`#9F1239` solid action / `#F47C98` ink) shortlist indicators, and `#EC4899` 4-sided `1px` CAD callout frame + diagonal SVG leader line.

## 2. Typography (Self-Hosted WOFF2, Zero External CDNs)
All fonts live in `frontend/src/assets/fonts/` and are bundled via Vite with `font-display: swap`:
- **Display Serif:** `Bodoni Moda` (weights 400, 500, 600) — brand wordmark, Dark mode candidate names, specimen title, editorial `<h1>` contrast.
- **UI Sans:** `Schibsted Grotesk` (weights 400, 500, 600, 700) — Light mode headings & body copy, navigation, controls, filter facets, dossier text.
- **Data Mono:** `Fragment Mono` (weight 400) — experience years, salary ranges, timing telemetry, pagination counters, keyboard hints, CAD indices. Always use `font-variant-numeric: tabular-nums`.

## 3. Color Tokens & WCAG 2.1 AA Contrast
Every text/background pair maintains `>= 4.5:1` for normal text and `>= 3:1` for large text and UI controls.

| Token | Light (*Prism CAD Atelier*) | Dark (*Chroma Optics Studio*) | Role |
|---|---|---|---|
| `--surface-canvas` | `#FFFFFF` | `#0B0A10` | Page canvas |
| `--surface-plane` | `#FAF9FD` | `#13121B` | Sidebar, studio, panels |
| `--surface-card` | `#FFFFFF` | `#171521` | Candidate rows/cards & dialogs |
| `--surface-hover` | `#F4F1FA` | `#1E1B2B` | Hover plane |
| `--surface-inset` | `#EFEBF7` | `#0F0E16` | Inputs, tracks, code chips |
| `--ink-primary` | `#121217` | `#F5F3F7` | Primary text |
| `--ink-secondary` | `#474454` | `#B8B3C4` | Supporting labels |
| `--ink-muted` | `#5F5B6D` | `#948FA3` | Placeholder & secondary specs |
| `--line-hairline` | `#E4E0EC` | `#2B2838` | Architectural 1px dividers |
| `--line-strong` | `#C7C0D6` | `#433E56` | Focus/active hairline |
| `--accent-solid` | `#121217` | `#9F1239` | Primary solid action buttons (white ink) |
| `--accent-solid-hover` | `#272434` | `#881337` | Primary hover state |
| `--cad-callout` | `#D946EF` | `#EC4899` | 4-sided 1px CAD active frame & leader line |
| `--cad-ink` | `#7C1D6F` | `#F9A8D4` | High-contrast CAD badge ink |
| `--cad-bg` | `#FCEBF9` | `#361328` | CAD tag fill |
| `--optic-crimson` | `#9F1239` | `#F47C98` | Shortlist & peony accent ink |
| `--optic-iris` | `#6D48C7` | `#B59DF5` | Fluted glass iris highlight |
| `--optic-apricot` | `#B8613C` | `#E59872` | Fluted glass warm caustic |
| `--sage-bg` | `#ECF4E4` | `#1F2819` | Matched skill tag background |
| `--sage-ink` | `#2F5214` | `#C8DE9F` | Matched skill tag text |
| `--sage-border` | `#C7D9B4` | `#354528` | Matched skill tag hairline |
| `--danger-ink` | `#A61B3B` | `#FDA4AF` | Validation & error copy |

## 4. Layout & Signature Optical Mechanics
- **Single architectural grid:** `max-width: 1440px` desktop container (`width: 100%` fluid up to `1680px` on widescreens for comfortable 4-column grid).
- **View Modes:**
  - `list` at `>= 1280px`: 3-column workbench (`260px` facet rail + flexible candidate ledger + `320px` sticky `LiveOpticsStudio`) joined by the live SVG `CadSelectionLeader` diagonal ray from the active row's 4-sided `1px` `--cad-callout` frame to the specimen preview.
  - `grid`: pure responsive card grid — 1 col mobile, 2 cols tablet, 3 cols desktop, **4 columns at `>= 1920px`** (`LiveOpticsStudio` hidden so grid spans full width).
  - `table`: full-width tabular comparison view (`LiveOpticsStudio` hidden).
- **Fluted Reeded-Glass Art (`FlutedPrismArt`):** Pure CSS `repeating-linear-gradient` lenticular glass ribs layered over sculpted optical SVG silhouettes with subtle caustic drift animation (`prismCaustic`) disabled automatically under `prefers-reduced-motion: reduce`.
- **Restraint Rules:** Zero eyebrow/kicker labels above headings, zero one-sided colored left borders, zero decorative corner arrows on preset buttons, zero `·` interpunct chains in metadata bars/footer, zero fake pulsing indicators, zero external network dependencies.

## 5. Motion & Touch Ergonomics
- Motion budget: subtle, purposeful caustic drift in `FlutedPrismArt`, crisp `160ms` ease-out CAD callout transitions, drawer slide transitions. Zero animations running under `prefers-reduced-motion: reduce`.
- Touch targets (`@media (pointer: coarse)`): every visible interactive control (`a`, `button`, `input`, `select`) measures at least `44px × 44px`.

## 6. Architecture Boundaries
Adapted 5-layer React 18 + Vite 7 structure:
- `src/lib/models/`: pure TypeScript domain types
- `src/lib/validations/`: URL & ingest validation
- `src/lib/api/`: strict HTTP API client
- `src/lib/queries/`: React data-fetching & health hooks
- `src/lib/states/`: theme, URL-synced workspace, and in-memory shortlist state
- `src/lib/hooks/`: reusable UI hooks (`useDebounce`, `useSearchHistory`)
- `src/lib/helpers/`: `cn`, formatters, RFC-4180 CSV/JSON exporters
- `src/components/ui/`: pure reusable primitives + `FlutedPrismArt`
- `src/features/{shell,discovery,profile-inspector,shortlist,ingest}/`: colocated vertical feature slices
- `src/app/`: root `App` and `Providers`
