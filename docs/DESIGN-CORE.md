# Basalt Design Core — The Design Source (internal)

This is basalt-ui's **internal design rationale** — the universal law in full, with the reasoning
behind it. It governs the chart system, the token architecture, and the
colour/elevation discipline that make a basalt app read as a calm, professional terminal.

**It is NOT shipped to consumers.** The consumer-facing, enforceable subset is distilled into the
shipped `basalt-*` agent rules (which `basalt-ui init` writes into each repo) and the `/basalt-design`
skill. This file is the source those are kept in sync with — a developer reference for building
basalt-ui, not a file an agent loads in a consumer.

It is deliberately **identity-agnostic**. It declares the _rules_ — what earns a colour, how tokens
flow, how depth is built, what every chart composes — not the concrete hues. A consumer's own
`DESIGN.md` instantiates the palette (the brand voltage, the per-series data dictionary) on top of
the shipped rules.

**Precedence**: root `AGENTS.md` § Precedence. This file is the lowest: when it and a shipped rule, `MAINTAINING.md` or `docs/v3/CONTRACT.md`
disagree, fix this file (or update both deliberately).

> **This file governs the system, not the data.** Per-metric colour assignments live only in the
> consumer's palette source (the executable `{light,dark}` source of truth), never here.

## Identity

Modern zinc. Cool-neutral zinc surfaces, low-contrast panel lift on a slightly darker page, depth
via a tone step, a soft lit edge and a whisper shadow (no ring, never a bare hairline), one saturated
sky-blue accent (no hex here — `deriveV3` at `DEFAULT_DERIVE_V3_CONFIG` is ground truth, never
a prose table), and a three-font typographic system: body (`'Nunito Sans Variable'`), head
(`'Hubot Sans Variable'`, `font-stretch: 88%`, headings and brand; card titles take the body face), mono
(`'JetBrains Mono Variable'`, captions, times and code only). Chrome stays quiet; data and headings
carry the character.

## Accent discipline

The accent appears on: the primary data series, active-nav **icons** and active **child** labels,
links, focus rings, and the leader bar in meters. Chrome (borders, inactive
states, backgrounds, general icons) stays zinc-neutral, and the primary button and the Slider's
range and thumbs are ink. Status colours stay reserved for status.
One accent, used with intent. Never spend it on UI selection state (active nav row, selected tab)
— that's not a data signal; the active row is an ink tint, not the accent fill (a filled surface
keeps a deep accent + white label in BOTH schemes — a light fill can't carry white text and a
darker one drops below 3:1 on the dark page; never trust a library's auto-contrast, which resolves
scheme-blindly via a brightness heuristic — the label is a `--basalt-on-*` token, resolved in CSS).

A checked form control is state, not data, so it is ink too: the checked fill of `Switch`, `Checkbox`
(checked and indeterminate) and `RadioGroup` is `bg-primary` with a `primary-foreground` mark, the same
ink as the primary button. The `Slider` range and thumb follow the same rule (Issue 4175). There is no
control-state exception, so a settings form never mixes an ink slider with accent switches. The focus
ring keeps the accent.

## Five principles (priority order)

These are settled doctrine, drawn from studied systems and stated to be promotable as-is.

1. **Ink earns its colour.** Colour is a _signal_, never decoration. A mark is coloured only for a
   **trend** (up/down), a **signal/status** (good/warn/bad), or **categorical separation**
   (genuinely distinct series in one frame). Everything else is neutral. — IBM Carbon: _"every
   colour should have a reason"_; Datawrapper: _"grey is the most important colour in data
   visualization."_
2. **Neutral by default.** A single value, a single-series sparkline, one stat tile → neutral
   (`BASALT.line`: grey on light, near-white on dark). The label says what it is; the colour says
   nothing, on purpose. One exception: a figure may wear the hue of its series, so the same thing has
   one hue as a mark and as a number (§ The consumer-series boundary).
3. **One identity, reused everywhere.** A small, harmonious accent palette from one designed source,
   reused across every page. Accents are spent sparingly. Never raw Material/AntD/Tailwind
   primaries.
4. **Tokens only — no raw values.** Every colour comes from a token. No `hex`/`rgb()`/`hsl()` in
   component or chart source; opacity via `alpha(token, a)`, never `rgba()`. Enforced, not requested.
5. **Theme is data, not branching.** Light/dark differ by _shade_, not code path. Each token is a
   `{light,dark}` pair resolved in pure CSS off the colour-scheme selector. Never branch on scheme
   in JS; never read `localStorage.getItem('theme')`.

## Token architecture (three tiers)

Three tiers, matching the W3C Design Tokens model. The structure is the law; basalt's `--basalt-*`
prefix is the framework instantiation.

| Tier          | What                 | Where (basalt)                                                      | Example                                     |
| ------------- | -------------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| **Primitive** | Raw designed hues    | palette data (`BP`, `p()`)                                          | a designed hue stop                         |
| **Semantic**  | Intent-bearing pairs | `STATUS`/`SEMANTIC`/`NEUTRAL`/`SURFACE` → `--basalt-*` → `BASALT.*` | `BASALT.good`, `BASALT.line`, `BASALT.card` |
| **Component** | Element-specific     | `ui/*` primitives + chart primitives                                | `ChartCard`, `Button` variant `primary`     |

**Flow** — three layers, strictly separated:

Palette data (pure `{light,dark}` pairs, no React) → `buildPaletteCss()` emits `--basalt-*` vars → `BASALT.*` refs.

Because the tokens are CSS variables, `BASALT.*` works identically in components **and** non-component
files (constants, formulas) — no hook required. The `ui/*` primitives read the
**same** `--basalt-*` variables through the Tailwind `@theme inline` bridge, so chrome and charts
share one scheme-reactive identity.

## When a hue is earned

Spend a colour only for one of these. Otherwise the mark is neutral (`BASALT.line`).

| Reason                     | Example                                            | Treatment                                              |
| -------------------------- | -------------------------------------------------- | ------------------------------------------------------ |
| **Trend**                  | Hero-card up/down, momentum arrow                  | trend-up / trend-down (direction, not metric), as text |
| **Signal / status**        | Zone bands, thresholds, good/warn/bad              | `BASALT.good` / `BASALT.warn` / `BASALT.bad`           |
| **Categorical separation** | Stages, intensity ramp, multi-toggle (2+ series)   | per-series accent (from the consumer's series map)     |
| **The figure of a series** | A stat beside the chart that draws its series      | the series' `-ink`, on the figure alone                |
| _none of the above_        | Single sparkline, one stat tile, single-metric bar | **neutral** `BASALT.line`                              |

Worked rule: a multi-toggle bar chart colours bars `isMulti ? series.x : BASALT.line`.

## Light / dark, opacity, and reactivity

- **Same hue, different shade** — never the same hex in both. On dark, step **one shade lighter**
  (less glow); on light, **one shade deeper** (contrast). Encoded as the `{light,dark}` pair in the
  palette data.
- **Opacity is always `alpha(token, a)`** = `color-mix(in srgb, token a%, transparent)` — never
  `rgba()`. `rgba()` freezes a literal colour and breaks per-scheme resolution.
- **Reactivity is pure CSS.** The `--basalt-*` variables are redeclared under the light/dark selector,
  so toggling the colour scheme restyles every chart and surface with **no React re-render**. Read
  `BASALT.*` (var refs) directly. Never branch on colour scheme in JS; never read `localStorage` theme.

## Layout, elevation, shapes

- **Density is the point.** A terminal, not a marketing page: sections separate by an edge and a
  shared plane, not air. Every inset, gap and radius is a step of the scales below.
- **Two planes.** The frame (`canvas`) carries the top row and the rail: the brand zone over the
  rail and, beside it in the same row, the breadcrumb strip (the crumb trail, the global controls,
  the global actions and status at its end). One work surface (`card`) under the strip carries the
  page, its `PageBar` band (tabs, controls, page actions) as its first line, with the aside and the
  dock inside it, clipped to its corners. `AppShell frame="panel"` (the default) insets the surface
  6 px from the window on its end and bottom (its top meets the strip, its start the rail), rounds it
  at `radius-card` and draws its hairline, from the `md` shell tier up; `frame="flush"` draws it edge
  to edge with one hairline toward the rail and one under the strip. A phone has no rail and one
  plane: its frame, safe areas and header strip take the surface's colour, the strip closing on a
  rule. `html` and `body` carry the frame's colour at every width (an installed iOS app takes its
  status bar from them). No hairline cuts one colour in two: the rail
  and the surface differ in plane. Under `chrome="native-overlay"` the header is the window's title
  bar, a frame row above both.
  `tokens/gates.ts` holds the planes apart (`plane-step-*`) and the hairline visible on both
  (`hairline-on-card`, `hairline-on-canvas`).
- **A page is padded or `fill`.** A dashboard, a form and a settings page keep the gutter and sit
  their cards on the surface. A list, a split page and a canvas fill: no gutter, the band flush, the
  one main part (a `DataTable`, a `SplitPage`, a map) edge to edge with no card around it.
- **Depth = one surface step and a soft lit edge.** Elevation tiers:

  | Level        | Treatment                                         | Use                                    |
  | ------------ | ------------------------------------------------- | -------------------------------------- |
  | 0 (flat)     | No edge                                           | Body text, the frame, the work surface |
  | 1 (card)     | `card-face` + `shadow-card` (lit edge, soft drop) | Cards, sections' frames, chart cards   |
  | 2 (floating) | `raised` + `shadow-raised` or `shadow-overlay`    | Menus, popovers, tooltips, open panels |
  | 3 (focus)    | 2px primary outline                               | Focused input / control                |

  `Card` and every frame on it carry the `shadow-card` utility: a drop of at most 3 px, and on its
  `::after` the `card-lit` gradient, 1 px lightest at the top and gone within the upper third, behind
  the content (the card is its own stacking context). It draws no ring and costs no geometry, so a card's inset stays concentric. A card on the work surface paints
  `card-face`, a small step darker than the surface in both schemes; inside a card a sub-panel is `inset`,
  a step darker again (`face-step-*`, `card-step-*` in `tokens/gates.ts`). Never add a `border` beside
  `shadow-card`: two edges. A frame that scrolls puts `shadow-card` on a wrapper, or its edge scrolls
  away.

- **Tight radii.** Small radii read precise, not soft; nested surfaces step by at least 3 px. Fixed values with no
  knob. Values: § Scales.
- **Type carried by size + weight.** A three-font system, not a single system-sans: body
  (`'Nunito Sans Variable'`, card titles included), head (`'Hubot Sans Variable'`, headings and brand at
  `font-stretch: 88%`), and mono (`'JetBrains Mono Variable'`) for captions, times and code only.
  **Numerals are the sans face**: hero values, deltas, bar-list figures, table columns and axis ticks add
  `tabular-nums`; body text does not. The heading face keeps lining figures
  and no slashed zero. The CSS ladder (`--basalt-text-*`, the `text-*` classes) is `TEXT_RUNGS` in `src/tokens/table.ts`; `BASALT.text.*` (numbers for inline styles) is `TEXT` in `src/tokens/basalt.ts` — no font-size literals at call sites.
- **Responsive is three independent axes, not one breakpoint.** (1) **Size class** — the viewport,
  `compact` < 840 / `medium` < 1200 / `expanded` (`SIZE_CLASSES`); **shell chrome only** (bottom bar,
  rail, sidebar, aside docking), the Tailwind breakpoints `md` (840) and `xl` (1200). (2) **Container class** — a
  component's own inline size (`CONTAINER_CLASSES`, the `@narrow`, `@regular` and `@wide` variants) via `@container`; card chrome and chart tiers
  never read the viewport, and a query resolves against the nearest container.
  (3) **Pointer tier** — modality, not width: `--basalt-hit` 24px (WCAG 2.5.8), 44px under `(pointer:
  coarse)` (2.5.5); hover gates on `(hover: hover)`. A narrow desktop is not a phone. One exception: a
  chart legend caps the block axis at its row gap (`--basalt-hit-gap-block`), so a wrapped legend's rows never
  overlap. The row gap is 4px by default and 20px under `(pointer: coarse)`, where the legend also keeps
  10px of room below itself, so a toggle's 44px hit area stays clear of the next row. A part
  that stacks against its neighbours (a rail row), a tab, or one that cannot own an overlay (an `Input`, a table row) draws
  44px instead, only from `TOUCH_TABLET_PX` wide, so a phone keeps the density.

## Runtime attributes (the reader's appearance)

Four attributes on `<html>` carry the reader's choice, each written by one setter and stamped before paint by
`basalt-ui/theme-script`, so a reload never flashes:

- `data-theme`: `light` or `dark`, absent for the system scheme. `setScheme`, key `basalt:scheme`.
- `data-density`: `dense` (the default, no attribute), `normal` or `comfortable`. It works on any subtree, and
  a table view's row height sits nearer the rows, so it wins inside the table.
- `data-frame`: `panel` or `flush`. It overrides `AppShell frame`, the app's default, from `md` up; compact
  is always flush.
- `data-accent`: one of six names (`ACCENT_NAMES`, basalt-ui/core/appearance; the type `AccentName` on basalt-ui/tokens): `blue` (the `#0077bd` default), `violet`,
  `rose`, `orange`, `green`, `teal`. Each is a seed derived at build time through the same gates. An app
  ships the ones it offers with `tokens:css --accents` (a `tokens` output of `.basalt/manifest.json`), one
  `:root[data-accent]` block each, so an app that offers none pays no byte. It sits on `<html>` only, because the Tailwind bridge resolves at `:root`.

`setAppearance` (basalt-ui) writes the last three and stores them under `basalt:appearance`;
`AppearanceSwitcher` (basalt-ui/controls) is the one part that offers all four. There is no runtime derive and no
custom accent: a colour outside the set is a retune of the app's base (`tokens:css --accent`).

## Scales (decided values)

Every change goes through the derive config and `src/tokens/` constants, never a hand-edited value.
The derive config an app sets is one accent seed, a neutral preset, vibrancy and a surface set
(`default`; `bright`: frame, page and well apart; `deep`: `bright` in light, near black in dark); radius has no knob, and density is the
`data-density` attribute (§ Runtime attributes).

| Scale         | Value                                                                                                                                                                                                                                                                                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spacing grid  | xs 8, sm 12, md 16, lg 20, xl 24 (`space-scale.ts`); gap between sibling cards 12, 1 inside a joined strip                                                                                                                                                                                                                                                              |
| Card inset    | 12 vertical, 16 horizontal; 12 horizontal in a compact container                                                                                                                                                                                                                                                                                                        |
| Page gutter   | 16 expanded, 12 medium, 8 compact, on all four sides                                                                                                                                                                                                                                                                                                                    |
| Radius        | `--basalt-radius-card`, `-inset`, `-ctrl` and `-chip` (values: `src/tokens/table.ts`); the card's gutter is card minus inset, so the inset is concentric                                                                                                                                                                                                                |
| Row text      | `sm` 13 / 20 line for dense rows (table, nav, list, event, menu), inputs and form labels, on every pointer; `md` 15 for card, chart and section titles; prose is `base` 16                                                                                                                                                                                              |
| Meta, caption | `xs` 12 / 16 line (article figure captions are 14); `micro` 11 mono uppercase +0.06em faint; `nano` 10 only inside drawn objects                                                                                                                                                                                                                                        |
| Hero figure   | `text-display`, sans, `--basalt-weight-strong`, tabular (values: `src/tokens/table.ts`); `text-lg` for a long figure below `regular`; the page title is `text-lg`, an article's h1 `text-display`                                                                                                                                                                       |
| Controls      | `h-ctl` 28 dense (default), 32 normal, 40 comfortable; rows 32, 40, 48; coarse pointers keep the height and get a 44 px hit area; what can own none (an `Input` and the palette search, a tab, a stacked rail or table row) is 44 px tall from 600 px wide, `touch-tablet`; a rail list's head, label line and one-line row are 44 px on any coarse pointer; nav row 32 |
| Aside         | 360 by default; 320, 480 and 640 are the other sanctioned widths                                                                                                                                                                                                                                                                                                        |

## Expression and review

- **Data shape picks the encoding.** The decision is in `packages/basalt-ui/agent/skills/basalt-design/references/encoding.md`
  and `chart-form.md`; this file keeps no copy.
- **A fresh reviewer scores every component on Craft, Expression and Communication.** One failed item
  fails the component; [measured] items read `metrics.json`, never the eye. Items, banned filler and
  severity: `packages/basalt-ui/agent/reviewer/rubric.md`. Only a pass merges.
- **Reconciled decisions.** A delta is the `DeltaBadge` pill, the verdict's ink on its tint; accent never marks selection; a
  single-series sparkline is neutral; card captions are sentence-case sans; `Meter` and
  `BarList` are not chart kinds (`src/ui/meter.tsx`, `src/cards`).

## Data visualization — the chart contract

The signature surface. Ownership and the rung: `docs/v3/CONTRACT.md` § 1 and `packages/basalt-ui/MAINTAINING.md` § Layering.

### Kinds vs bespoke (Rule of Three)

A **kind** is a recurring chart shape (`Lines`, `Bars`, `Heatmap`, `Scatter`) with declarative,
config-first props. One that fits no kind composes `CartesianChart` with custom marks (the shipped `basalt-charts` rule).

### Design rules for the marks

- **Restraint over decoration.** Neutral structure (hairline grids ~6–8% neutral, thin crosshairs,
  restrained tooltips), coloured data. Structure-first chart selection (FT Visual Vocabulary): pick
  the chart for the data relationship, then apply the minimum colour.
- **Area gradients.** A soft single-hue vertical gradient under a line is the series option `area: 'fade'`
  (`'zones'` takes each y zone's fill); the host draws it at the fixed strengths `AREA_TOP` and `AREA_BOTTOM`
  (`charts/core/theme.ts`). Off by default; leave it off where the chart already carries zone fills (double-fill haze).

### The consumer-series boundary

Series colours are **domain data**, not framework identity — so they live **app-side**, not in
basalt. The framework ships the primitives; the consumer defines its own series and wires them in:

Define the series map in ONE app-side file, `src/basalt.tokens.ts`; `basalt-ui tokens:css --extra` emits it as
`--basalt-<group>-<key>` and `groupTokens` mints the refs. A group entry is a `{ light, dark }` pair or a ramp entry `{ hue, light?, dark? }`; `groupTokens` mints the same ref for both, and `tokens:css --extra` is what writes a ramp entry into the sheet.

`buildPaletteCss()` with no options already emits **every framework var** (status scale, semantic
solids, neutral line/axis/grid/tooltip chrome, legend text, surface ramp). There is **no built-in
`BASALT.series`** — the framework deliberately doesn't ship a domain dictionary. A consumer rebuilds its
series map in one guard-exempt file (`src/basalt.tokens.ts`) and reads it through `groupTokens`.

**Figures.** A series colour is a fill, too weak for text. Beside each one `tokens:css --extra` writes
`--basalt-<group>-<key>-ink`: the same hue, walked in lightness to at least 4.5:1 on every text surface of
its scheme. `StatCard`, `StatCell` and a `SiteFacts` fact take the ref as `series` and colour the figure
with that ink; label, unit and delta keep their own. The ink is solved for the page's scheme, so a figure in
an `inverted`, `night` or `brand` `SiteBand` takes the band's ink instead. Prose, headings and surfaces stay neutral, and one
page shows at most three hues of figures.

## Guardrails (mechanical enforcement)

The teeth that keep the law from drifting:

- **`basalt-ui lint`** and the shipped oxlint and stylelint presets — fail on colours bypassing the
  central palette and on off-ladder spacing. Scoped by the `roots` of `.basalt/manifest.json`; the escape hatch is a
  waiver comment with a reason.
- **Import boundaries** — in an app `basalt/import-boundary` bans `@visx/*` and every engine import outside its
  allowlist. In this repo's own source `no-restricted-imports` overrides (`scripts/gen-oxlint.ts`) do it, and
  `scripts/check-dist-layering.mjs` with `scripts/pack-test.sh` proves on the built package that `charts` and `tokens` reach no UI library.
- **The `ChartCard` contract is social** — it's easier to compose the
  primitives than to work around them. A markdown rule alone drifts; the colour/spacing guard is the
  failing build that makes the rest stick.
