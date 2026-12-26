/**
 * `BASALT`, `alpha` and the type scale: the token refs a component or chart file reads.
 *
 * No import, so a chart bundle that reads `BASALT` never loads `palette.ts` and its color derivation.
 * The spacing numbers are literals for that reason, typed `number` as an app has always read them;
 * `density.test.ts` holds them equal to `SPACE_STEP`.
 */

/**
 * Apply opacity to any palette token, theme-aware. Use instead of raw `rgba()` so the
 * underlying hue still resolves per color scheme.
 *
 *   alpha(BASALT.inkMuted, 0.5)      // muted hairline
 *   alpha(BASALT.warn, 0.1)          // zone-band fill
 */
export const alpha = (token: string, a: number): string =>
  `color-mix(in srgb, ${token} ${Math.round(a * 100)}%, transparent)`

/**
 * BASALT tokens — `var(--basalt-*)` string refs + non-color sizing constants. Colors resolve per
 * color scheme in CSS, so `BASALT.*` works in components AND in non-component files. Never
 * reference raw hex in chart files — use `BASALT.*` / `alpha()`.
 *
 * The framework ships ONLY generic primitives — no domain `BASALT.series` tree (apps rebuild
 * that with `seriesTokens` / `groupTokens` against their own series maps).
 */
/**
 * The type scale — the ONE owned ladder, in px.
 *
 * Type is a token axis like color / spacing / radius / motion: a single edit point, never a
 * hardcoded literal at a call site. Every font-size in the framework resolves to a step here.
 *
 * `TEXT_LINE` (below) pins the two dense rungs to grid-aligned line boxes.
 *
 * Two representations are DERIVED from this one object, so they cannot drift:
 *  • `BASALT.text.*` — plain numbers, for inline `style` objects and visx SVG props (React appends
 *    `px`; SVG presentation attributes can't resolve `var()`, so a ref string would break charts).
 *  • `--basalt-text-*` — the CSS-var form (`11px`, …), for CSS modules and components.
 *
 * `md` is the body step; `lg` is pinned at exactly 16px because it doubles as
 * the iOS input floor (Safari zooms the viewport on focus below 16px).
 *
 * ## Adding a rung
 *
 * The ladder is hand-tuned per ROLE, not generated — but it is not arbitrary either, and the
 * constraint is what keeps a "just add the size I need" request from dissolving it. Every adjacent
 * pair sits between **1.06× and 1.17×**, so a new rung must too:
 *
 *  • Below the range, two rungs are visually the same size and the ladder stops being a choice —
 *    the guard would then report a size for which two tokens are equally "right".
 *  • Above it, the jump reads as a different type system rather than the next step of this one.
 *
 * That test is what admitted `nano` (11/10 = 1.10) and `display` (30/26 = 1.154, the second-widest
 * step, which is the shape a display tier is supposed to have), and what rejected a 20px rung
 * between `xl` (18) and `h2` (21): 21/20 = 1.05 is below the floor, and `h2` is already 1px away
 * from any 20px site. A size the ladder declines to grow a rung for is a size that should snap to
 * its nearest step — not a `theme-allow`.
 *
 * A rung is also a ROLE, not just a number. `nano` and `display` are both deliberately named for
 * where they belong (a label engraved inside a drawn object; a numeral read from across a room)
 * rather than for a position, because the failure mode of a bare `xxs`/`xxl` is that it becomes the
 * escape hatch for every size the ladder was meant to prevent.
 */
export const TEXT = {
  nano: 10, // engraved/graphic label INSIDE a drawn object (a plate face, a dial, a chip) — never UI copy or prose
  micro: 11, // mono uppercase micro-label (table th, Menu.Label, sidebar/section headers, axis ticks)
  xs: 12, // delta badges, tooltip meta, dense chrome, StatCard labels — 16px line (`TEXT_LINE.xs`)
  sm: 13, // DENSE ROWS — table cells, nav rows, list/event rows, menu items; numerals, tooltip, legend — 20px line (`TEXT_LINE.sm`)
  md: 15, // BODY — prose and form labels; chart/card titles
  lg: 16, // breadcrumb current — ALSO the iOS input floor (do not lower)
  xl: 18, // section titles
  h2: 21, // article-density Prose h2 (docs/CONTENT-SPEC.md §5)
  kpi: 22, // the StatCard hero numeral (mono 500; 31 → 24 → 22, tighter/less shouty)
  h1: 26, // article-density Prose h1 (docs/CONTENT-SPEC.md §5)
  display: 30, // a numeral read at arm's length (a keypad readout, a timer, a kiosk figure) — not a heading
} as const

/** Grid-aligned line boxes (px) for the two dense rungs: a `sm` row is a 20px box and a meta line 16px. */
export const TEXT_LINE = { xs: 16, sm: 20 } as const
export const BASALT = {
  // Non-color sizing constants
  // Stroke WEIGHTS, not spacing — deliberately fixed, never density-tracking (see
  // `SPACE_STEP_BASE`'s "charts" group doc in tokens/palette.ts).
  lineWidth: 2.5,
  line2Width: 2,
  axisFont: TEXT.micro,
  // A discrete visual footprint (not a stroke weight), so — unlike `lineWidth`/`line2Width` above —
  // it is `SPACE_STEP.chartDotR` (`density.test.ts` holds the two equal).
  dotR: 5 as number,
  // The ONE dashed pattern — plotted stroke, legend swatch, tooltip swatch all read this.
  dashArray: '6 4' as const,
  // Legend layout: `SPACE_STEP.chartLegendGap`. A raw number here (not `var()`): the chart legend
  // applies it via inline `style`.
  legendGap: 22 as number,

  // The type scale (px numbers — see TEXT above). Use in inline styles and visx SVG props;
  // use `var(--basalt-text-*)` in CSS modules.
  text: TEXT,

  // Every ref below is a name `css/tokens.css` defines (`tokens.test`-held: `basalt-resolves.test.ts`), so
  // a consumer that loads only the v3 sheet paints it. The 2.x names this replaces are `tokens.json`
  // migration rows (`BASALT.accent` -> `BASALT.brand`, `BASALT.muted` -> `BASALT.inkMuted`, `BASALT.surface.panel` -> `BASALT.card`, …).

  // Single source for the card corner radius — one knob, so cards never diverge.
  radiusCard: 'var(--basalt-radius-card)',
  // Single source for the control corner radius (inputs, search, buttons, segmented track).
  radiusCtrl: 'var(--basalt-radius-ctrl)',
  // The pointer-tier hit floor: 44px under `(pointer: coarse)` (WCAG 2.5.5), 24px otherwise (2.5.8).
  hit: 'var(--basalt-hit)',

  // Surfaces: the page, the shell surface (`card`), a card on it, a raised layer, then the two row states.
  canvas: 'var(--basalt-canvas)',
  card: 'var(--basalt-card)',
  cardFace: 'var(--basalt-card-face)',
  raised: 'var(--basalt-raised)',
  hover: 'var(--basalt-hover)',
  selected: 'var(--basalt-selected)',
  hairline: 'var(--basalt-hairline)',
  // The page-colored surface a mark sits on: a dot's ring, a halo.
  surface: 'var(--basalt-surface)',

  // Ink ramp — primary, secondary, quietest body text.
  ink: 'var(--basalt-ink)',
  inkMuted: 'var(--basalt-ink-muted)',
  inkFaint: 'var(--basalt-ink-faint)',

  // The brand as INK (links, active nav, primary series, focus ring) and as FILL (a control that
  // carries a label, with `onBrand` on it). Fills use `brandFill`, never `brand`: `brand` inverts across
  // schemes and is unreadable as a fill on dark.
  brand: 'var(--basalt-brand)',
  brandFill: 'var(--basalt-brand-fill)',
  onBrand: 'var(--basalt-on-brand)',

  // Status INK (text, marks, zones). The tint is `--basalt-tint-pct` in a `color-mix`, not a name here.
  good: 'var(--basalt-good)',
  warn: 'var(--basalt-warn)',
  bad: 'var(--basalt-bad)',

  // Neutral data line, grid and crosshair.
  line: 'var(--basalt-line)',
  grid: 'var(--basalt-grid)',
  crosshair: 'var(--basalt-crosshair)',

  // Depth — a whisper shadow, a raised control's drop + inset edge, a floating layer's drop.
  shadowCard: 'var(--basalt-shadow-card)',
  shadowRaised: 'var(--basalt-shadow-raised)',
  shadowOverlay: 'var(--basalt-shadow-overlay)',

  // Shared sizing: the four chart steps of `SPACE_STEP`, one per side.
  margin: { top: 12, right: 16, bottom: 30, left: 44 } as Readonly<
    Record<'top' | 'right' | 'bottom' | 'left', number>
  >,
  minPxPerTick: 55,
  /**
   * Floor on a chart's plot rect height, in px (the 1.x chart frame). A legend wrapping to five rows at
   * phone width used to eat a fixed `height={240}` toward zero and the plot simply stopped
   * rendering — the plot never shrinks past this, the frame grows instead (or, under `fill`, the
   * legend rolls up).
   */
  minPlotHeight: 120,
  /** Every floating chart overlay portalled to `document.body` — a pinned tooltip, the legend's
   * `All N` disclosure and its backdrop — shares one stacking value, so they always stack the same
   * way relative to page chrome and to each other. */
  zIndexFloating: 9999,
} as const
