/**
 * The framework's colors, and the shipped radius and spacing values. Pure data: no React, no browser
 * APIs. The token layer (`core.ts`) emits CSS custom properties from it.
 *
 * GENERATED: the accent family, the 12 categorical fills, the surface stops, the ink ramp and the
 * status solids come from `deriveTokens(DEFAULT_DERIVE_CONFIG)` (`./derive.ts`). Never hand-edit a
 * hex for one of those: retune the derive config or its constants. Shadows, the divider, the overlay
 * surface, chart chrome and `STATUS.excellent`/`neutral` are authored here.
 */

import { RAMPS } from './ramps'
import { SPACE_SCALE_LEVEL0 } from './space-scale'
import { DEFAULT_DERIVE_CONFIG, deriveTokens } from './derive'
import type { ColorPair } from './core'

/** The raw hue families (`ramps.ts`) plus black and white. A filled control paints `FILL`/`ACCENT`, not these. */
export const BP = {
  black: '#18181b',
  white: '#ffffff',
  ...RAMPS,
} as const

/** A per-scheme shade pair from a family: index 2 on light, 3 on dark, so a hue does not glow on dark. */
export const p = (fam: readonly string[], light = 2, dark = 3): ColorPair => ({
  light: fam[light]!,
  dark: fam[dark]!,
})

/** Depth is a shadow, never a separate `border`. */
export const SHADOW = {
  /** The 1px ring is part of the shadow value. */
  card: {
    light: '0 1px 2px rgba(28, 25, 23, 0.05), 0 0 0 1px var(--basalt-surface-hairline)',
    dark: '0 1px 3px rgba(0, 0, 0, 0.4), inset 0 0 0 1px color-mix(in srgb, #ffffff 4%, transparent)',
  },
  ctrl: {
    light: '0 1px 2px rgba(28, 25, 23, 0.12)',
    dark: '0 1px 2px rgba(0, 0, 0, 0.35)',
  },

  /**
   * Controls. Not `card`: its outset ring draws a pale outline around a filled button. The schemes
   * differ on purpose. Dark is a drop plus an inset rim, which lightens and so never meets the drop.
   * Light is the drop only: a darkening edge reads as a border, or as a double bottom line.
   */
  raised: {
    light: '0 1px 2px rgba(28, 25, 23, 0.1)',
    dark: '0 1px 2px rgba(0, 0, 0, 0.35), inset 0 0 0 1px color-mix(in srgb, #ffffff 8%, transparent)',
  },
  /** Floating layers: no ring, they carry a real 1px border that the arrow inherits. */
  overlay: {
    light: '0 8px 24px rgba(28, 25, 23, 0.1)',
    dark: '0 8px 24px rgba(0, 0, 0, 0.5)',
  },
} as const

/** The two radius tiers: cards (and chart cards), and controls. */
export const RADIUS = {
  card: 10,
  ctrl: 6,
} as const

/** Every other radius: `floating` is one above `card`, `tight` and `fine` one and two below `ctrl`. */
export const RADIUS_STEP = {
  floating: 11,
  tight: 5,
  fine: 4,
  scaleXs: 2,
  scaleLg: 16,
  scaleXl: 32,
  pill: 9999,
} as const

/** A `size: 'md'` input, button and icon button share one height. */
const CONTROL_HEIGHT_BASE = 42

/** Semantic spacing anchors in px: a row's insets, the 4px stack rhythm and the control tiers. */
export const SPACE = {
  rowInsetX: 10,
  rowInsetY: 6,
  stackXs: 4,
  stackSm: 8,
  stackMd: 12,
  stackLg: 16,
  stackXl: 24,
  inputHeight: CONTROL_HEIGHT_BASE,
  controlHeight: CONTROL_HEIGHT_BASE,

  /** A count tag beside a chip or in a table cell. */
  controlHeightTag: 20,
  controlHeightWidget: 24,

  /** Bar, section and toolbar controls: the same 32 as a rail row, so a band reads as one height. */
  controlHeightCtl: 32,

  /** Toolbar rows at a fine pointer; 24 is the WCAG 2.5.8 floor. */
  controlHeightDense: 28,
}

/** The generic `xs`..`xl` scale, apart from the anchors: retuning a row inset must not move it. */
export const SPACE_SCALE = SPACE_SCALE_LEVEL0

/** Named one-offs in px. A value that only happens to equal another site's gets its own key. */
export const SPACE_STEP = {
  // Timeline and navigation
  timelineBullet: 22,
  navIconGap: 10,
  railRegionGap: 12,

  // Prose
  proseQuoteInsetY: 2,
  proseQuoteIndent: 12,
  proseInlineCodeInsetY: 1.5,
  proseInlineCodeInsetX: 5,
  proseCodeBlockInsetY: 10,
  proseCodeBlockInsetX: 12,
  proseHeadingAnchorGap: 6,
  proseTableCellInsetY: 5,
  proseTableCellInsetX: 8,
  proseChatListGapBottom: 10,
  proseChatListIndent: 20,
  proseChatListItemGap: 3,
  proseChatNestedListGap: 2,
  proseChatHeadingGapTop: 14,
  proseChatHeadingGapBottom: 6,
  proseArticleParagraphGap: 14,
  proseArticleListGapTop: 6,
  proseArticleListGapBottom: 14,
  proseArticleListIndent: 22,
  proseArticleH1GapTop: 6,
  proseArticleH1GapBottom: 14,
  proseArticleHeadingGapTop: 30,
  proseArticleHeadingGapBottom: 10,
  proseArticleH2RuleGap: 6,
  proseArticleBlockGap: 18,

  // Article layout
  articleColumnGap: 56,
  articleTocRailWidth: 220,
  articleHeaderGap: 10,
  articleHeaderPaddingBottom: 20,
  articleHeaderMarginBottom: 28,
  articleMetaRowGap: 6,
  articleFooterGap: 12,
  articleFooterMarginTop: 40,
  articleFooterPaddingTop: 20,
  articleNavTargetGap: 6,

  // Code block, callout, table of contents, article card, guide
  codeBlockHeaderGap: 8,
  codeBlockHeaderInsetY: 6,
  codeBlockHeaderInsetRight: 10,
  codeBlockContentInsetX: 14,
  codeBlockHeaderRightGap: 6,
  codeBlockBodyInsetY: 10,
  codeBlockFloatingCopyOffset: 6,
  calloutInsetY: 10,
  calloutInsetX: 14,
  calloutTitleRowGap: 8,
  tocRootGap: 6,
  tocLinkInsetY: 4,
  tocLinkIndent: 12,
  tocSubIndent: 24,
  articleCardTagsGap: 4,
  articleCardTagInsetY: 1,
  articleCardTagInsetX: 6,
  articleCardMetaGapTop: 2,
  guideBodyGapBottom: 8,
  guideFooterGapTop: 20,
  guideFooterInsetTop: 16,

  // Sidebar search, settings rows, diagrams
  railSearchGap: 7,

  /** At least 24 (WCAG 2.5.8). */
  railSearchTriggerHeight: 32,
  settingsRowInsetY: 10,
  settingsRowGap: 16,
  mermaidContainerInset: 16,

  // Sidebar
  railBrandInsetX: 7,

  /** More space above a section label than below it (`railSectionLabelGap`), so it titles its list. */
  railSectionGap: 16,
  railAccountInsetTop: 9,
  railAccountInsetX: 7,
  railAccountInsetBottom: 2,
  railAvatarSize: 28,
  railSectionLabelGap: 6,
  railChildListGapTop: 2,
  railChildListGapBottom: 3,
  railChildListIndent: 15,
  railChildRowInsetY: 4,
  railChildRowIndent: 12,
  railAccountMenuWidth: 220,
  railSettingsMenuWidth: 200,

  // App shell
  /** One row at every viewport; 44 is the touch floor (WCAG 2.5.5). */
  appShellHeaderHeight: 44,
  appShellNavbarWidth: 256,
  appShellNavbarRailWidth: 48,
  appShellAsideWidth: 300,
  appShellAsideRailWidth: 36,

  /** The page gutter at the medium size class; the shell's `--basalt-shell-gutter` is the same number. */
  appShellInset: 12,
  appShellInsetExpanded: 16,
  appShellInsetMobile: 8,
  appShellHeaderLeadMin: 96,

  // Phone section bar
  mobileNavTabGap: 3,

  /** Without the safe-area inset. At least 49: the seam border takes 1px of a 48px target. */
  mobileNavBarHeight: 56,
  mobileNavIconSize: 24,
  mobileNavTabInsetY: 2,
  mobileNavTabInsetX: 12,

  /** The 44px touch target (WCAG 2.5.5). */
  mobileNavRowHeight: 44,
  mobileNavMenuWidth: 232,

  // Charts (`BASALT.legendGap`, `.margin`, `.dotR`)
  chartLegendGap: 22,
  chartMarginTop: 12,
  chartMarginRight: 16,
  chartMarginBottom: 30,
  chartMarginLeft: 44,
  chartDotR: 5,

  // Progress, agent transcript, badges, stat cards, virtual list
  progressBarSize: 6,
  agentRailInsetX: 10,
  agentPartGapTop: 6,
  agentCodeInset: 8,
  agentErrorInsetY: 8,
  agentErrorInsetX: 10,
  agentScrollButtonGapTop: 8,
  agentMessageInsetY: 10,
  agentMessageInsetX: 12,
  agentTranscriptInset: 16,
  badgeInsetY: 2,
  badgeInsetX: 7,
  statCardGap: 8,
  virtualRowInsetY: 8,
  virtualRowInsetX: 12,

  // The card and section insets (`spaceMobileDecls` in `core.ts` steps them in a compact container)
  /** A stat card and a chart card share a grid row, so both read these two. */
  cardInsetY: 12,
  cardInsetX: 16,
  sectionGap: 12,

  // Controls
  /** A step below the 44px header, so the two bands rank. */
  pageBarRowHeight: 36,
  sectionHeaderHeight: 36,
  widgetHeaderHeight: 28,
  railBlockRowHeight: 32,
  controlGap: 6,

  /** The 44px touch target (WCAG 2.5.5). */
  sheetRowHeight: 44,
  tableHeaderHeight: 36,

  /** One step taller than the header, so the header reads as a label band. */
  tableRowHeight: 40,

  /** Room above a scrolled-to heading: no header height, the app header is outside the scrollport. */
  stickyHeaderClearance: SPACE.stackMd,
}

/** Structurals that never scale with density, so they get no `--basalt-*` var. */
export const SPACE_FIXED = {
  hairline: 1,
  readingProgressHeight: 2,
  segmentedTrackInset: 2,
} as const

/** NavLink row line-height, unitless: a 20px line at `sm`. */
export const ROW_LINE_HEIGHT = 1.54

function hexToRgbTriplet(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function inkRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgbTriplet(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function derivePaletteData() {
  const DERIVED = deriveTokens(DEFAULT_DERIVE_CONFIG)

  const SUCCESS: ColorPair = DERIVED.status.good
  const WARNING: ColorPair = DERIVED.status.warn
  const DANGER: ColorPair = DERIVED.status.bad

  const SEMANTIC = {
    good: SUCCESS,
    bad: DANGER,
    warn: WARNING,
  } as const

  /** `excellent` is fill-only (about 3:1 on a light card): text uses `good`. */
  const STATUS = {
    excellent: p(BP.forest),
    good: SUCCESS,
    warn: WARNING,
    bad: DANGER,
    neutral: p(BP.gray, 1, 2),
  } as const

  // Light-scheme alphas sit on the derived ink, so they follow a retuned seed; dark ones on white.
  const inkLight = DERIVED.ink.ink.light

  const NEUTRAL = {
    line: { light: BP.gray[0], dark: BP.gray[4] },
    line2: { light: BP.gray[1], dark: BP.gray[2] },
    // Opaque faint ink, 4.5:1 on every text surface: an ink alpha measured below that.
    axis: DERIVED.ink.faint,
    axisStroke: { light: inkRgba(inkLight, 0.12), dark: 'rgba(255, 255, 255, 0.12)' },
    grid: { light: inkRgba(inkLight, 0.07), dark: 'rgba(255, 255, 255, 0.06)' },
    crosshair: { light: inkRgba(inkLight, 0.32), dark: 'rgba(255, 255, 255, 0.42)' },
    dotStroke: { light: BP.white, dark: BP.darkGray[1] },
    tooltipBg: { light: BP.white, dark: 'rgba(39, 39, 42, 0.96)' },
    tooltipText: { light: inkRgba(inkLight, 0.88), dark: 'rgba(255, 255, 255, 0.88)' },
    tooltipMuted: { light: inkRgba(inkLight, 0.5), dark: 'rgba(255, 255, 255, 0.5)' },
    tooltipBorder: { light: `1px solid ${BP.lightGray[1]}`, dark: 'none' },
    tooltipShadow: {
      light: `0 2px 8px ${inkRgba(inkLight, 0.1)}`,
      dark: '0 2px 8px rgba(0, 0, 0, 0.35)',
    },
    legendText: { light: inkRgba(inkLight, 0.82), dark: 'rgba(255, 255, 255, 0.92)' },
    // The dimmed-text base, the same value as `INK.muted`.
    neutral: DERIVED.ink.muted,
  } as const

  const INK = {
    ink: DERIVED.ink.ink,
    ink2: DERIVED.ink.ink2,
    muted: DERIVED.ink.muted,
    faint: DERIVED.ink.faint,
  } as const

  /**
   * Two roles, two colors. `accent` is ink, read against the page: light on dark, deep on light.
   * `accentFill` is a surface that carries `onAccent`: one hex for both schemes, held at 3:1 against
   * both pages and, where white, against its label (`derive.ts`).
   */
  const ACCENT = {
    accent: DERIVED.accent,
    accentHover: DERIVED.accentHover,
    accentFill: DERIVED.accentFill,
    accentFillHover: DERIVED.accentFillHover,
    onAccent: DERIVED.onAccent,
  } as const

  /**
   * The fill band: every family at one luminance (`FILL_LUMINANCE` in `derive.ts`), so a white label
   * and both pages hold. `blue` is absent: it is the accent (`ACCENT.accentFill`).
   */
  const FILL = {
    gray: DERIVED.fill.gray.light,
    red: DERIVED.fill.red.light,
    pink: DERIVED.fill.pink.light,
    grape: DERIVED.fill.grape.light,
    violet: DERIVED.fill.violet.light,
    indigo: DERIVED.fill.indigo.light,
    cyan: DERIVED.fill.cyan.light,
    teal: DERIVED.fill.teal.light,
    green: DERIVED.fill.green.light,
    lime: DERIVED.fill.lime.light,
    yellow: DERIVED.fill.yellow.light,
    orange: DERIVED.fill.orange.light,
  } as const

  /** `border` draws layout and control edges; `hairline` is only the ring inside `SHADOW.card`. */
  const SURFACE = {
    bg: DERIVED.surface.bg,
    panel: DERIVED.surface.panel,
    panelHover: DERIVED.surface.panelHover,
    // One ink step off the panel, visible in both schemes, which `panelHover` is not in light.
    rowHover: DERIVED.surface.rowHover,
    rowSelected: DERIVED.surface.rowSelected,
    elevated: DERIVED.surface.elevated,
    border: DERIVED.surface.border,
    hairline: DERIVED.surface.hairline,
    subtle: DERIVED.surface.subtle,
    // Floating layers: the generator has no such stop.
    overlay: {
      light: '#ffffff',
      dark: 'color-mix(in srgb, #3f3f46 50%, #27272a)',
    },
    field: DERIVED.surface.field,
    // Region seams and row rules: an alpha, so it keeps its polarity under any neutral.
    // `divider-contrast.test.ts` holds the floor.
    divider: { light: inkRgba(inkLight, 0.09), dark: 'rgba(255, 255, 255, 0.08)' },
  } as const

  return { ACCENT, FILL, SURFACE, INK, NEUTRAL, SEMANTIC, STATUS }
}

export type PaletteData = ReturnType<typeof derivePaletteData>

// Pure calls and pure reads: a bare property read would keep the derivation in a bundle that imports only `BP` or `p`.
export const PALETTE_DATA = /* @__PURE__ */ derivePaletteData()

export const SEMANTIC = /* @__PURE__ */ (() => PALETTE_DATA.SEMANTIC)()

export const STATUS = /* @__PURE__ */ (() => PALETTE_DATA.STATUS)()

export const NEUTRAL = /* @__PURE__ */ (() => PALETTE_DATA.NEUTRAL)()

export const INK = /* @__PURE__ */ (() => PALETTE_DATA.INK)()

export const ACCENT = /* @__PURE__ */ (() => PALETTE_DATA.ACCENT)()

export const FILL = /* @__PURE__ */ (() => PALETTE_DATA.FILL)()

export const SURFACE = /* @__PURE__ */ (() => PALETTE_DATA.SURFACE)()
