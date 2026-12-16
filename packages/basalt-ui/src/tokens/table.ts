/**
 * The v3 token table: the ONE authored list (docs/v3/concepts/tokens-visual.md 3.2). `emit.ts`
 * generates `tokens.css`, the `BASALT` type, the `check-tokens` name list and the zone A denial from it;
 * `gates.ts` proves its colors. A name is public once it is a row here, so adding one is a
 * deliberate edit with a count test behind it (`table.test.ts`: 74 booked + `input`, the motion scale and the plain-CSS scales, ceiling 92).
 *
 * Color values come from `deriveV3` (HCT, hex out): the table never carries a hex. A value is a
 * `{ light, dark }` pair, or a scalar string for a scheme-free role. Pre-mixed alpha roles
 * (`hairline`, `hover`, `selected`, `scrim`, `input`, `grid`, `crosshair`) are `color-mix` strings
 * over `var(--basalt-ink)`, so `/NN` on them would compound; `tw-off-law` denies it on those flagged `premixed`.
 *
 * Pure: no React, no Tailwind, no `palette.ts`/`core.ts` (the 2.x modules this replaces).
 */
import { DEFAULT_DERIVE_V3_CONFIG, INK_MIX_PCT, TINT_PCT, deriveV3 } from './derive'
import type { ColorNameV3, DerivedV3, DeriveV3Config } from './derive'
import {
  MOTION_DURATION_MS,
  MOTION_EASE_ENTER,
  MOTION_EASE_EXIT,
  MOTION_EASE_STANDARD,
  MOTION_SPRING_CSS,
  MOTION_STAGGER,
  cubicBezier,
} from './motion'
import { PROSE_MEASURE } from './measure'

export type Scheme = 'light' | 'dark'
export type SchemePair = { light: string; dark: string }

export type TokenFamily =
  | 'surface'
  | 'interaction'
  | 'line'
  | 'ink'
  | 'brand'
  | 'status'
  | 'viz'
  | 'shadow'
  | 'radius'
  | 'size'
  | 'font'
  | 'weight'
  | 'tracking'
  | 'type'
  | 'motion'
  | 'rhythm'
  | 'layer'
  | 'contract'

export type TokenDef = {
  /** Name without the `--basalt-` prefix. */
  readonly name: string
  readonly family: TokenFamily
  /** One line: what the role is for. */
  readonly role: string
  readonly value: (derived: DerivedV3) => SchemePair | string
  /** Tailwind theme variables this token feeds directly, e.g. `--color-background`. */
  readonly tw?: readonly string[]
  /** 2.x names this replaces: the migration rows are generated from here. */
  readonly from?: readonly string[]
  /** Hue-bearing: the zone A `tw-off-law` denial is generated from every earned bridge target. */
  readonly earned?: true
  /**
   * A `color-mix` alpha role whose `/NN` modifier `tw-off-law` denies (it would compound). Only the
   * four roles the rule always denied carry it; `input`, `grid` and `crosshair` are alpha roles too
   * but stay unflagged until the rule widens on purpose (stock shadcn writes `bg-input/50`).
   */
  readonly premixed?: true
  /** Clears 3.0 for a fill but not 4.5 for text: `status-fill-as-text` denies `text-<name>`. */
  readonly fillOnly?: true
}

const ink = (pct: number): string => `color-mix(in srgb, var(--basalt-ink) ${pct}%, transparent)`
const inkMix = (key: keyof typeof INK_MIX_PCT) => (): SchemePair => ({
  light: ink(INK_MIX_PCT[key].light),
  dark: ink(INK_MIX_PCT[key].dark),
})
const canvasMix = (pct: number): string =>
  `color-mix(in srgb, var(--basalt-canvas) ${pct}%, transparent)`
/** Canvas share of the `scrim-wash` backdrop, per scheme: half strength in both. */
const WASH_PCT = { light: 50, dark: 50 } as const
const color =
  (name: ColorNameV3) =>
  (derived: DerivedV3): SchemePair =>
    derived.colors[name]
const scalar = (value: string) => (): string => value
/** The two stops keep a short card inside its upper third, and a tall one inside 6rem. */
const litEdge = (top: string, side: string): string =>
  `linear-gradient(to bottom, ${top}, ${side} min(14px, 20%), transparent min(33%, 6rem))`

const STATUS_NAMES = ['good', 'warn', 'bad', 'info'] as const
const TEXT_RUNGS = [
  ['micro', '0.6875rem', '1rem'],
  ['xs', '0.75rem', '1rem'],
  ['sm', '0.8125rem', '1.25rem'],
  ['md', '0.9375rem', '1.25rem'],
  ['base', '1rem', '1.5rem'],
  ['lg', '1.125rem', '1.5rem'],
  ['display', '1.875rem', '1'],
] as const

/** The stacking scale, lowest first (`--basalt-z-<name>`, the `z-<name>` class). */
export const LAYERS = [
  ['sticky', 10, 'Pinned inside scrolling content: a table head, a sticky form footer'],
  ['bar', 20, 'The sticky page bar, and a panel docked beside the page'],
  ['panel', 30, 'A panel over the page: peek, dock, the phone drawer and its backdrop'],
  ['chrome', 40, 'Chrome that stays over panels: the phone section bar, a floating window'],
  ['overlay', 50, 'Dialog, sheet, popover, menu, the skip link'],
  ['toast', 60, 'Toasts, over every popup'],
] as const

/** The Han faces ahead of the system faces, which would otherwise pick a Han variant of their own. */
const HAN = 'var(--basalt-font-han)'

const SANS_FALLBACK = `${HAN}, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`

export const TOKENS: readonly TokenDef[] = [
  // ── Surfaces ──────────────────────────────────────────────────────────────────────────────────
  {
    name: 'canvas',
    family: 'surface',
    role: 'Page, table head',
    value: color('canvas'),
    tw: ['--color-background'],
    from: ['surface-bg', 'surface-subtle'],
  },
  {
    name: 'inset',
    family: 'surface',
    role: 'The reading surface: data, rows, charts',
    value: color('inset'),
    tw: ['--color-inset'],
  },
  {
    name: 'field',
    family: 'surface',
    role: 'A form field: the fill of an input, select and picker trigger; never darker than its card',
    value: color('field'),
    tw: ['--color-field'],
  },
  {
    name: 'card',
    family: 'surface',
    role: 'The shell surface a page sits on, and the panels beside it',
    value: color('card'),
    tw: ['--color-card'],
    from: ['surface-panel', 'surface-field'],
  },
  {
    name: 'card-face',
    family: 'surface',
    role: 'A card on the surface: its frame, header and footer bands; a step under card',
    value: color('card-face'),
    tw: ['--color-card-face'],
  },
  {
    name: 'raised',
    family: 'surface',
    role: 'Controls, tiles, popovers, chips',
    value: color('raised'),
    tw: ['--color-popover'],
    from: ['surface-elevated', 'surface-overlay', 'tooltip-bg'],
  },
  {
    name: 'segment',
    family: 'surface',
    role: 'The selected option on a tinted track (Segmented, segment tabs, layout toggles); always lighter than its track',
    value: color('segment'),
    tw: ['--color-segment'],
  },
  {
    name: 'surface',
    family: 'surface',
    role: 'The current surface; Card and Inset re-point it per nesting level',
    value: scalar('var(--basalt-canvas)'),
    tw: ['--color-surface'],
  },
  // ── Interaction ───────────────────────────────────────────────────────────────────────────────
  {
    name: 'hover',
    family: 'interaction',
    role: 'Row/control hover: an ink mix, so one value works on card and inset',
    value: inkMix('hover'),
    tw: ['--color-accent'],
    from: ['surface-row-hover', 'surface-panel-hover'],
    premixed: true,
  },
  {
    name: 'selected',
    family: 'interaction',
    role: 'Selected row/segment: one ink step above hover, never blue',
    value: inkMix('selected'),
    tw: ['--color-selected'],
    from: ['surface-row-selected'],
    premixed: true,
  },
  {
    name: 'scrim',
    family: 'interaction',
    role: 'Overlay backdrop',
    value: () => ({
      light: ink(INK_MIX_PCT.scrim.light),
      dark: 'color-mix(in srgb, #000000 60%, transparent)',
    }),
    tw: ['--color-scrim'],
    premixed: true,
  },
  {
    name: 'scrim-wash',
    family: 'interaction',
    role: 'Backdrop of a Dialog: the canvas the frame is drawn on at half strength, so the page stays readable behind it',
    value: () => ({
      light: canvasMix(WASH_PCT.light),
      dark: canvasMix(WASH_PCT.dark),
    }),
    tw: ['--color-scrim-wash'],
    premixed: true,
  },
  // ── Line ──────────────────────────────────────────────────────────────────────────────────────
  {
    name: 'hairline',
    family: 'line',
    role: 'The ring and every seam: an ink alpha (9%, the 2.x divider), never a hex',
    value: inkMix('hairline'),
    tw: ['--color-border'],
    from: ['surface-border', 'surface-hairline', 'divider', 'tooltip-border'],
    premixed: true,
  },
  {
    name: 'input',
    family: 'line',
    role: 'Input boundary: ink at 20% in both schemes; the 3:1 gate is waived for inputs (owner, 2026-12-16)',
    value: inkMix('input'),
    tw: ['--color-input'],
  },
  // ── Inks ──────────────────────────────────────────────────────────────────────────────────────
  {
    name: 'ink',
    family: 'ink',
    role: 'Primary text; `primary` is ink, so action is ink and blue is data',
    value: color('ink'),
    tw: ['--color-foreground'],
    from: ['ink', 'ink2', 'tooltip-text'],
  },
  {
    name: 'ink-muted',
    family: 'ink',
    role: 'Secondary text',
    value: color('ink-muted'),
    tw: ['--color-muted-foreground'],
    from: ['muted', 'legend-text', 'line2', 'neutral', 'tooltip-muted'],
  },
  {
    name: 'ink-faint',
    family: 'ink',
    role: 'Tertiary text and the opaque chart axis; not gated on raised',
    value: color('ink-faint'),
    tw: ['--color-faint'],
    from: ['faint', 'axis', 'axis-stroke'],
  },
  // ── Brand ─────────────────────────────────────────────────────────────────────────────────────
  {
    name: 'brand',
    family: 'brand',
    role: 'Blue as ink: links, focus ring, active-nav icon; >= 4.5 on canvas, inset, card',
    value: color('brand'),
    tw: ['--color-brand', '--color-ring'],
    from: ['accent', 'accent-hover'],
    earned: true,
  },
  {
    name: 'brand-fill',
    family: 'brand',
    role: 'Blue as fill, one value in both schemes; legal on canvas and inset only',
    value: color('brand-fill'),
    tw: ['--color-brand-fill'],
    from: ['accent-fill'],
    earned: true,
    fillOnly: true,
  },
  {
    name: 'on-brand',
    family: 'brand',
    role: 'Label on brand-fill, >= 4.5',
    value: color('on-brand'),
    tw: ['--color-on-brand'],
    from: ['on-accent'],
    earned: true,
  },
  // ── Status (+ tint) ───────────────────────────────────────────────────────────────────────────
  ...STATUS_NAMES.map((name): TokenDef => ({
    name,
    family: 'status',
    role: `${name}: ink solved to 4.5:1 on every text surface and on its own tint`,
    value: color(name),
    tw: name === 'bad' ? ['--color-bad', '--color-destructive'] : [`--color-${name}`],
    from: [`status-${name}`, `${name}-soft`],
    earned: true,
  })),
  {
    name: 'tint-pct',
    family: 'status',
    role: 'Share of a status ink in its `-tint` (16% dark, 12% light)',
    value: () => ({ light: `${TINT_PCT.light}%`, dark: `${TINT_PCT.dark}%` }),
  },
  // ── Viz ───────────────────────────────────────────────────────────────────────────────────────
  {
    name: 'line',
    family: 'viz',
    role: 'The neutral data line',
    value: color('line'),
    tw: ['--color-line'],
    earned: true,
  },
  {
    name: 'dim-bar',
    family: 'viz',
    role: 'A bar that is not the highlighted one; >= 2.0 on inset',
    value: color('dim-bar'),
    tw: ['--color-dim-bar'],
    fillOnly: true,
  },
  {
    name: 'grid',
    family: 'viz',
    role: 'Gridlines: an ink alpha',
    value: inkMix('grid'),
    tw: ['--color-grid'],
  },
  {
    name: 'crosshair',
    family: 'viz',
    role: 'Cursor crosshair: an ink alpha',
    value: inkMix('crosshair'),
    tw: ['--color-crosshair'],
  },
  ...([1, 2, 3, 4, 5] as const).map((n): TokenDef => ({
    name: `chart-${n}`,
    family: 'viz',
    role: `Categorical series ${n}, in the fill band: >= 3:1 on canvas and inset`,
    value: color(`chart-${n}`),
    tw: [`--color-chart-${n}`],
    earned: true,
    fillOnly: true,
  })),
  ...([1, 2, 3, 4, 5] as const).map((n): TokenDef => ({
    name: `seq-${n}`,
    family: 'viz',
    role: `Sequential ramp step ${n}, monotonic in lightness`,
    value: color(`seq-${n}`),
    tw: [`--color-seq-${n}`],
    earned: true,
    fillOnly: true,
  })),
  // ── Shadow ────────────────────────────────────────────────────────────────────────────────────
  // A card draws no ring: its face tone, a lit edge and a soft drop tell it from its surface. The lit
  // edge is `card-lit`, painted by the `shadow-card` utility's `::after` (css/generate.ts), since an
  // inset shadow stops at the corner. It sits behind the card's content: no focus ring or state is ever
  // covered, and a flush opaque child hides it. Very subtle is the point: the edge is felt more than
  // seen (invariants.test.ts holds the bounds).
  {
    name: 'shadow-card',
    family: 'shadow',
    role: 'Card drop: soft, at most 3 px below the card and no ring; its utility also paints card-lit',
    value: () => ({
      light: '0 1px 2px rgba(0, 0, 0, 0.08)',
      dark: '0 1px 2px rgba(0, 0, 0, 0.3)',
    }),
    tw: ['--shadow-card'],
    from: ['shadow-card'],
  },
  {
    name: 'card-lit',
    family: 'shadow',
    role: 'Card lit edge: 1 px, lightest at the top, gone within the upper third of the sides',
    value: () => ({
      light: litEdge('#ffffff', 'color-mix(in srgb, #ffffff 70%, transparent)'),
      dark: litEdge(
        'color-mix(in srgb, #ffffff 6%, transparent)',
        'color-mix(in srgb, #ffffff 3.5%, transparent)',
      ),
    }),
  },
  // THE TWO SCHEMES ARE SHAPED DIFFERENTLY, and the asymmetry is the whole design — do NOT "tidy"
  // them into one shape (2.x d9). Dark = drop + a full inset rim: its edge is a lightening, so it
  // cannot collide with the drop. Light = drop ONLY: every position for a darkening edge reads as a
  // border or a double bottom edge. S2 (docs/v3/spikes/token-surfaces.md) re-tested a light ring
  // on the warm ramp and refuted it: it adds a second edge on canvas, inset and card, so the
  // light `secondary` is `raised` + this drop and no hairline.
  {
    name: 'shadow-raised',
    family: 'shadow',
    role: 'Controls and tiles; light is drop-only on purpose',
    value: () => ({
      light: '0 1px 2px rgba(28, 25, 23, 0.1)',
      dark: '0 1px 2px rgba(0, 0, 0, 0.35), inset 0 0 0 1px color-mix(in srgb, #ffffff 8%, transparent)',
    }),
    tw: ['--shadow-raised'],
    from: ['shadow-ctrl'],
  },
  {
    name: 'shadow-overlay',
    family: 'shadow',
    role: 'Popovers, menus, tooltips, modals: a real lift',
    value: () => ({
      light: '0 8px 24px rgba(28, 25, 23, 0.1)',
      dark: '0 8px 24px rgba(0, 0, 0, 0.5)',
    }),
    tw: ['--shadow-overlay'],
    from: ['tooltip-shadow'],
  },
  // ── Radius ────────────────────────────────────────────────────────────────────────────────────
  // 14/10/8/5, no knob in 3.0 (DPO 5e): the owner's pick edits these four rows and nothing else.
  {
    name: 'radius-card',
    family: 'radius',
    role: 'Card',
    value: scalar('14px'),
    tw: ['--radius-card'],
  },
  {
    name: 'radius-inset',
    family: 'radius',
    role: 'Inset (flush edges are not concentric)',
    value: scalar('10px'),
    tw: ['--radius-inset'],
    from: ['radius-floating'],
  },
  {
    name: 'radius-ctrl',
    family: 'radius',
    role: 'Controls',
    value: scalar('8px'),
    tw: ['--radius-ctrl'],
  },
  {
    name: 'radius-chip',
    family: 'radius',
    role: 'Chips, segmented indicator',
    value: scalar('5px'),
    tw: ['--radius-chip'],
    from: ['radius-tight'],
  },
  // ── Size (density values live in DENSITY / COARSE) ────────────────────────────────────────────
  { name: 'ctl-h', family: 'size', role: 'Control height (`h-ctl`)', value: scalar('1.75rem') },
  {
    name: 'row-h',
    family: 'size',
    role: 'Row minimum height (`min-h-row`)',
    value: scalar('2rem'),
  },
  { name: 'icon', family: 'size', role: 'Icon box (`size-icon`)', value: scalar('1rem') },
  {
    name: 'hit',
    family: 'size',
    role: 'Hit target floor for icon-only controls in dense rows',
    value: scalar('1.5rem'),
  },
  // ── Fonts, weights ────────────────────────────────────────────────────────────────────────────
  {
    name: 'font-sans',
    family: 'font',
    role: 'Body and UI',
    value: scalar(`'Nunito Sans Variable', ${SANS_FALLBACK}`),
    tw: ['--font-sans'],
  },
  {
    name: 'font-head',
    family: 'font',
    role: 'Headings; digits come from Nunito via the Head Digits face',
    value: scalar(`'Head Digits', 'Hubot Sans Variable', ${SANS_FALLBACK}`),
    tw: ['--font-head'],
  },
  {
    name: 'font-mono',
    family: 'font',
    role: 'Machine strings, ids; ligatures off',
    value: scalar(`'JetBrains Mono Variable', ui-monospace, 'SF Mono', Menlo, ${HAN}, monospace`),
    tw: ['--font-mono'],
  },
  {
    name: 'font-han',
    family: 'font',
    role: 'The system Han faces, set per `:lang(zh)` (Simplified or Traditional); elsewhere a name no face has',
    value: scalar("'Basalt Han'"),
  },
  {
    name: 'font-head-stretch',
    family: 'font',
    role: 'Hubot-only `font-stretch`',
    value: scalar('88%'),
  },
  {
    name: 'weight-body',
    family: 'weight',
    role: 'Body',
    value: scalar('400'),
    tw: ['--font-weight-normal'],
  },
  {
    name: 'weight-medium',
    family: 'weight',
    role: 'Labels',
    value: scalar('500'),
    tw: ['--font-weight-medium'],
  },
  {
    name: 'weight-strong',
    family: 'weight',
    role: 'Titles, hero figures',
    value: scalar('600'),
    tw: ['--font-weight-semibold'],
  },
  {
    name: 'tracking-head',
    family: 'tracking',
    role: 'Letter spacing of a large heading in the head face',
    value: scalar('-0.01em'),
    tw: ['--tracking-head'],
  },
  {
    name: 'tracking-label',
    family: 'tracking',
    role: 'Letter spacing of an uppercase label',
    value: scalar('0.06em'),
    tw: ['--tracking-label'],
  },
  // ── Type: seven rem rungs, each with its line height ──────────────────────────────────────────
  ...TEXT_RUNGS.flatMap(([rung, size, lineHeight]): TokenDef[] => [
    {
      name: `text-${rung}`,
      family: 'type',
      role: `Type rung ${rung}`,
      value: scalar(size),
      tw: [`--text-${rung}`],
    },
    {
      name: `text-${rung}-lh`,
      family: 'type',
      role: `Line height of ${rung}`,
      value: scalar(lineHeight),
      tw: [`--text-${rung}--line-height`],
    },
  ]),
  // ── Motion, rhythm, contract ──────────────────────────────────────────────────────────────────
  // Values come from `motion.ts`, the one source the JS constants share; `0ms` under reduced motion (emit.ts).
  {
    name: 'dur-fast',
    family: 'motion',
    role: 'Hover, press, small overlays',
    value: scalar(`${MOTION_DURATION_MS.fast}ms`),
    tw: ['--transition-duration-fast'],
  },
  {
    name: 'dur-base',
    family: 'motion',
    role: 'Enter, exit, reveal',
    value: scalar(`${MOTION_DURATION_MS.base}ms`),
    tw: ['--transition-duration-base'],
  },
  {
    name: 'dur-slow',
    family: 'motion',
    role: 'Large surfaces: sheet, dock, peek',
    value: scalar(`${MOTION_DURATION_MS.slow}ms`),
    tw: ['--transition-duration-slow'],
  },
  {
    name: 'ease',
    family: 'motion',
    role: 'Standard curve',
    value: scalar(cubicBezier(MOTION_EASE_STANDARD)),
    tw: ['--ease-standard'],
  },
  {
    name: 'ease-enter',
    family: 'motion',
    role: 'Decelerate: an element arriving',
    value: scalar(cubicBezier(MOTION_EASE_ENTER)),
    tw: ['--ease-enter'],
  },
  {
    name: 'ease-exit',
    family: 'motion',
    role: 'Accelerate: an element leaving',
    value: scalar(cubicBezier(MOTION_EASE_EXIT)),
    tw: ['--ease-exit'],
  },
  {
    name: 'spring',
    family: 'motion',
    role: 'Spring, no overshoot: duration and curve (`transition: transform var(--basalt-spring)`)',
    value: scalar(MOTION_SPRING_CSS.standard),
  },
  {
    name: 'spring-bouncy',
    family: 'motion',
    role: 'Spring, light overshoot: duration and curve',
    value: scalar(MOTION_SPRING_CSS.bouncy),
  },
  {
    name: 'stagger',
    family: 'motion',
    role: 'Delay between two items of a staggered list',
    value: scalar(`${MOTION_STAGGER * 1000}ms`),
  },
  {
    name: 'space',
    family: 'rhythm',
    role: 'The spacing unit: `calc(var(--basalt-space) * n)` in CSS, and the `--spacing` the classes read',
    value: scalar('0.25rem'),
  },
  {
    name: 'measure',
    family: 'rhythm',
    role: '`.basalt-prose` line length',
    value: scalar(PROSE_MEASURE),
  },
  { name: 'rhythm-1', family: 'rhythm', role: 'Tight block gap', value: scalar('0.75rem') },
  { name: 'rhythm-2', family: 'rhythm', role: 'Block gap', value: scalar('1.25rem') },
  { name: 'rhythm-3', family: 'rhythm', role: 'Section gap', value: scalar('2rem') },
  // ── Layers: what the package stacks, in order. 0 to 3 stays a number: local order inside one part. ──
  ...LAYERS.map(([name, z, role]): TokenDef => ({
    name: `z-${name}`,
    family: 'layer',
    role,
    value: scalar(String(z)),
    tw: [`--z-index-${name}`],
  })),
  {
    name: 'contract',
    family: 'contract',
    role: 'Token contract version; a value shift needs a `valueShifts` row',
    value: scalar('3'),
  },
]

/** Control and row heights per `data-density` (3.6). `dense` is the default and sits on `:root`. */
export const DENSITY = {
  dense: { 'ctl-h': '1.75rem', 'row-h': '2rem' },
  normal: { 'ctl-h': '2rem', 'row-h': '2.5rem' },
  comfortable: { 'ctl-h': '2.5rem', 'row-h': '3rem' },
} as const
export type Density = keyof typeof DENSITY

/**
 * Primary-pointer overrides: the hit floor only. A control keeps its density's drawn height on a
 * phone; touch reach is an invisible 44px `::after` hit area (asserted in the layout suite, d14).
 */
export const COARSE = { hit: '2.75rem' } as const

/** Tailwind-only color aliases, which name no `--basalt-*` of their own (3.2). */
export const COLOR_ALIASES: readonly { readonly tw: string; readonly token: string }[] = [
  { tw: '--color-primary', token: 'ink' },
  { tw: '--color-primary-foreground', token: 'canvas' },
  // S2: raised with the drop-only `shadow-raised`; the hairline ring is refuted on the warm ramp.
  { tw: '--color-secondary', token: 'raised' },
  { tw: '--color-muted', token: 'card' },
]

/** `foreground` roles and the fill each is painted on; every pair is gated (d33). */
export const FOREGROUND_PAIRS = [
  { foreground: 'on-brand', fill: 'brand-fill', tw: '--color-on-brand' },
  { foreground: 'canvas', fill: 'ink', tw: '--color-primary-foreground' },
] as const

export type BridgeEntry = {
  /** The Tailwind theme variable, e.g. `--color-good-tint`. */
  readonly tw: string
  /** Its value: always a reference to `--basalt-*`, so `@theme inline` keeps one truth. */
  readonly value: string
  /** The token the entry resolves to. */
  readonly token: string
  readonly earned: boolean
}

const BY_NAME: ReadonlyMap<string, TokenDef> = new Map(TOKENS.map((t) => [t.name, t]))

export function tokenByName(name: string): TokenDef {
  const token = BY_NAME.get(name)
  if (!token) throw new Error(`unknown token --basalt-${name}`)
  return token
}

/**
 * Every Tailwind theme variable the table feeds: direct targets, the color aliases, and the
 * `-tint` of each status tone (and `destructive`). Order is table order, so output is stable.
 */
export function bridgeEntries(): BridgeEntry[] {
  const entries: BridgeEntry[] = []
  const tint = (name: string): string =>
    `color-mix(in srgb, var(--basalt-${name}) var(--basalt-tint-pct), transparent)`
  for (const token of TOKENS) {
    for (const tw of token.tw ?? []) {
      entries.push({
        tw,
        value: `var(--basalt-${token.name})`,
        token: token.name,
        earned: !!token.earned,
      })
      if (token.family === 'status' && tw.startsWith('--color-')) {
        entries.push({ tw: `${tw}-tint`, value: tint(token.name), token: token.name, earned: true })
      }
    }
  }
  for (const { tw, token } of COLOR_ALIASES) {
    entries.push({
      tw,
      value: `var(--basalt-${token})`,
      token,
      earned: !!tokenByName(token).earned,
    })
  }
  return entries
}

export type ResolvedToken = { readonly def: TokenDef; readonly value: SchemePair | string }

/** The table resolved against a config: one value per token, pair or scalar. */
export function resolveTokens(
  config?: Partial<DeriveV3Config>,
  derived: DerivedV3 = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, ...config }),
): ResolvedToken[] {
  return TOKENS.map((def) => ({ def, value: def.value(derived) }))
}

export function isPair(value: SchemePair | string): value is SchemePair {
  return typeof value !== 'string'
}
