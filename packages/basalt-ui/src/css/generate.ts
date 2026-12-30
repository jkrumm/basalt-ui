/**
 * Renders the eight committed CSS entries (`tokens`, `typography`, `prose`, `fonts`, `tailwind`, `static`,
 * `archify`, `bridge`) from
 * the token table. Pure and deterministic: no clock, no environment. The provenance version is the
 * fixed contract major, so a release bump never dirties a committed file.
 *
 * `bun packages/basalt-ui/src/css/generate.ts` writes the files; `--check` exits 1 on drift.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { emitTokensCss, provenanceHeader } from '../tokens/emit'
import { bridgeEntries, isPair, resolveTokens } from '../tokens/table'
import {
  BRIDGE_BREAKPOINTS,
  BRIDGE_COLORS,
  BRIDGE_RADII,
  BRIDGE_SHADOWS,
  BRIDGE_TYPE_STEPS,
} from '../tokens/bridge-sheet'
import { MOTION_ENTER_FROM } from '../tokens/motion'
import { toEm, TOUCH_TABLET_PX } from '../tokens/size-classes'
import { SITE_TEXT_STEPS } from '../tokens/site-text'
import type { MotionPresetName } from '../tokens/motion'
import { STILL_SUBTREE } from '../common/motion-still'
import { GLYPH_PATHS } from '../static/glyphs'

export type CssFileName =
  | 'tokens.css'
  | 'typography.css'
  | 'prose.css'
  | 'fonts.css'
  | 'tailwind.css'
  | 'static.css'
  | 'archify.css'
  | 'bridge.css'

const CONTRACT_VERSION = '3.0.0'
const COMMAND = 'bun packages/basalt-ui/src/css/generate.ts'

const header = (): string => provenanceHeader(CONTRACT_VERSION, COMMAND)

const decl = (name: string, value: string): string => `  ${name}: ${value};\n`
const rule = (selector: string, body: string): string => `${selector} {\n${body}}\n`

// ── fonts.css, typography.css ───────────────────────────────────────────────────────────────────

/** A template's stylelint waivers are for the template: the generated sheet is not linted, so it ships none. */
const WAIVER_LINE = /^[ \t]*\/\* stylelint-(?:disable|enable)[^\n]*\*\/\n/gm

const template = (
  name: 'fonts' | 'typography' | 'prose' | 'static-article' | 'static-code',
): string =>
  readFileSync(join(import.meta.dir, 'templates', `${name}.css`), 'utf8').replace(WAIVER_LINE, '')

const fontsCss = (): string => header() + template('fonts')

/** The seven rungs' size and line height, straight from the table, then the static base. */
function typographyCss(): string {
  const vars = resolveTokens()
    .filter(({ def }) => def.family === 'type' && def.name.startsWith('text-'))
    .map(({ def, value }) => decl(`--basalt-${def.name}`, String(value)))
    .join('')
  const scale = `@layer basalt.type {\n${rule(':where(:root)', vars).replace(/^(?=.)/gm, '  ')}}\n`
  const motion = `@layer basalt.type {\n${indent(ENTER_KEYFRAMES + STILL_RULES)}}\n`
  return header() + scale + template('typography') + motion
}

// ── motion presets ──────────────────────────────────────────────────────────────────────────────

/**
 * The enter presets as CSS: each preset's keyframes start where `MOTION_ENTER_FROM` says and end on the
 * element's own style (`both` fill), and each animation reads the motion tokens. The keyframes exist only
 * under `prefers-reduced-motion: no-preference`: under reduce the name resolves to nothing, so no
 * animation is created at all (a 0 ms one with `both` fill would stay in `getAnimations()`) and the
 * element renders in its end state. A page without Tailwind writes the animation itself:
 * `animation: basalt-enter-item var(--basalt-dur-base) var(--basalt-ease-enter) both`.
 */
export const ENTER_ANIMATIONS: Readonly<Record<MotionPresetName, string>> = {
  overlay: 'basalt-enter-overlay var(--basalt-dur-fast) var(--basalt-ease-enter) both',
  item: 'basalt-enter-item var(--basalt-dur-base) var(--basalt-ease-enter) both',
  card: 'basalt-enter-card var(--basalt-spring) both',
}

function enterTransform(name: MotionPresetName): string {
  const { y, scale } = MOTION_ENTER_FROM[name]
  const parts = [y === 0 ? '' : `translateY(${y}px)`, scale === 1 ? '' : `scale(${scale})`]
  return parts.filter(Boolean).join(' ')
}

const indent = (css: string): string => css.replace(/^(?=.)/gm, '  ')

const ENTER_KEYFRAMES =
  '@media (prefers-reduced-motion: no-preference) {\n' +
  indent(
    (Object.keys(MOTION_ENTER_FROM) as MotionPresetName[])
      .map(
        (name) =>
          `@keyframes basalt-enter-${name} {\n  from {\n    opacity: ${MOTION_ENTER_FROM[name].opacity};\n    transform: ${enterTransform(name)};\n  }\n}\n`,
      )
      .join(''),
  ) +
  '}\n'

/**
 * Nothing under `data-motion="reduced"` moves. The zeroed tokens of `tokens.css` are not enough: a
 * `transition-colors` with no duration class, a spinner and a 0 ms enter with `both` fill all stay in
 * `getAnimations()`. Two things keep theirs: an autofilled field (its endless transition is what holds the
 * browser's fill off) and a scroll-driven bar (`data-scroll-driven`), which the reader's own scrolling
 * moves. The view-transition pseudo-elements hang off the root, so only `<html data-motion="reduced">`
 * reaches them, in a rule of their own: an engine without them drops the whole selector list.
 */
const STILL_RULES =
  [
    STILL_SUBTREE,
    `${STILL_SUBTREE}::before`,
    `${STILL_SUBTREE}::after`,
    `${STILL_SUBTREE} *:not(:-webkit-autofill, [data-scroll-driven])`,
    `${STILL_SUBTREE} ::before`,
    `${STILL_SUBTREE} ::after`,
    `${STILL_SUBTREE} ::backdrop`,
  ].join(',\n') +
  ' {\n  animation: none !important;\n  transition: none !important;\n  scroll-behavior: auto !important;\n}\n' +
  ['group', 'old', 'new']
    .map((part) => `:root${STILL_SUBTREE}::view-transition-${part}(*)`)
    .join(',\n') +
  ' {\n  animation: none !important;\n}\n'

/** A staggered item's delay: its index in steps of `--basalt-stagger`, at most `--basalt-dur-slow`. */
const staggerDelay = (index: string): string =>
  `min(calc(${index} * var(--basalt-stagger)), var(--basalt-dur-slow))`

/** The index is `--i`; where the browser has `sibling-index()`, an item that sets none takes its place among its siblings. */
const STAGGER_UTILITY =
  '@utility stagger {\n' +
  `  animation-delay: ${staggerDelay('var(--i, 0)')};\n  transition-delay: ${staggerDelay('var(--i, 0)')};\n` +
  '  @supports (animation-delay: calc(sibling-index() * 1ms)) {\n' +
  `    animation-delay: ${staggerDelay('var(--i, calc(sibling-index() - 1))')};\n` +
  `    transition-delay: ${staggerDelay('var(--i, calc(sibling-index() - 1))')};\n` +
  '  }\n}\n'

// ── prose.css ───────────────────────────────────────────────────────────────────────────────────

const proseCss = (): string => header() + template('prose')

// ── tailwind.css ────────────────────────────────────────────────────────────────────────────────

const block = (at: string, lines: readonly string[]): string =>
  `${at} {\n${lines.map((l) => `  ${l};\n`).join('')}}\n`

const RESETS = ['color', 'shadow', 'radius', 'text', 'breakpoint'] as const

/** `data-surface` value to the token it paints: a card is its face, the shell surface is `card`. */
const SURFACES = [
  ['canvas', 'canvas'],
  ['shell', 'card'],
  ['card', 'card-face'],
  ['inset', 'inset'],
  ['raised', 'raised'],
] as const

/**
 * A mark a page draws through `useChartFocus` (`focus.item(i)` sets `data-chart-mark`) dims as the
 * kit's own marks do: the number is `DIMMED` in `charts/core/theme.ts`, and a charts test holds the
 * two equal. A mark that is not drawn in an svg carries text (a linked row), and ink at half
 * strength reads 3.8:1 on the dark card: it dims to `DIMMED_TEXT` instead, which keeps the text at
 * the 4.5:1 the inks are gated at. The fade is skipped under reduced motion.
 */
const CHART_MARK_DIM = 0.5
const CHART_TEXT_MARK_DIM = 0.7
const chartMarkRules =
  '  /* A mark drawn through useChartFocus dims as the kit marks do (charts/core/theme DIMMED). */\n' +
  `  [data-chart-mark][data-dimmed] {\n    opacity: ${CHART_MARK_DIM};\n  }\n` +
  '  /* A marked row of text keeps its ink readable (charts/core/theme DIMMED_TEXT). */\n' +
  `  [data-chart-mark][data-dimmed]:not(:where(svg *)) {\n    opacity: ${CHART_TEXT_MARK_DIM};\n  }\n` +
  '  @media (prefers-reduced-motion: no-preference) {\n    [data-chart-mark] {\n      transition: opacity var(--basalt-dur-fast) var(--basalt-ease);\n    }\n  }\n'

/** German hyphenates in the narrow cells of a table, a fact list and a stat cell (`<html lang>`). */
const hyphenRules =
  "  /* German compounds hyphenate in narrow cells. */\n  :where(th, td, dt, dd, [data-slot='stat-cell']):lang(de) {\n    hyphens: auto;\n  }\n"

/** Han labels take no letter-spacing and no uppercase; unlayered utilities would win, so this is a utility too. */
const hanUtilities =
  '/* A Chinese label is never tracked or uppercased (a Latin word inside it reads as written). */\n' +
  '@layer utilities {\n' +
  '  .uppercase:lang(zh) {\n    text-transform: none;\n  }\n' +
  '  :is(.tracking-tight, .tracking-wide, .tracking-wider, .tracking-widest):lang(zh) {\n    letter-spacing: normal;\n  }\n' +
  '}\n'

/** The hero title: the word space tight tracking takes back, and no tracking for Chinese. */
const siteTitleRules =
  '/* The hero title tracks tight, so its word space gives some back; Chinese is never tracked. */\n' +
  "@layer utilities {\n  [data-slot='site-hero'] h1.text-hero {\n    word-spacing: 0.08em;\n  }\n" +
  "  @container (width >= 64rem) {\n    [data-slot='site-hero'] h1 {\n      word-spacing: 0.08em;\n    }\n  }\n" +
  "  [data-slot='site-hero'] h1:lang(zh) {\n    word-spacing: normal;\n  }\n" +
  // Every use of the two tracked steps, their variant forms included.
  "  :is([class*='text-hero'], [class*='text-masthead']):lang(zh) {\n    letter-spacing: normal;\n  }\n}\n"

/** The reading-progress bar's keyframes (`page/article-progress.tsx`): a scroll or view timeline plays them. */
const articleProgressRules =
  '  @keyframes basalt-article-progress {\n    to {\n      transform: scaleX(1);\n    }\n  }\n'

/**
 * Tailwind 4 draws a border with no color utility in currentColor, so a page's bare `border-b`,
 * `divide-y` or `border` painted full ink while every kit part (which names `border-border`) drew
 * the hairline. The default is the hairline token, in the `basalt` layer: after preflight, before
 * every utility, so a named color and a kit part still win. `outline` and `ring` stay currentColor
 * on purpose: they mark focus, where ink is the safe default (`focus-ring` names brand itself).
 */
const borderRules =
  '  /* A border with no color utility is the hairline, not ink (Tailwind 4 defaults to currentColor). */\n' +
  '  *,\n  ::after,\n  ::before,\n  ::backdrop,\n  ::file-selector-button {\n    border-color: var(--basalt-hairline);\n  }\n'

/**
 * The `@source` lines of `static.css`: the `basalt-ui/static` parts and the modules they take
 * classes from (the prose sheet's component, `Alert`, `Table`). Paths are relative to the sheet, so they resolve from `src/css` and from `dist/css`.
 */
const STATIC_SOURCES = [
  '../static',
  '../page/prose.{js,tsx}',
  '../ui/alert.{js,tsx}',
  '../ui/table.{js,tsx}',
] as const

/**
 * `tailwind.css` and `static.css` share every generated rule but `site-band`, `site-question-items` and `site-index`, which only the site sheet
 * carries; they differ in their imports. `tailwind.css`
 * carries basalt's own `@font-face` faces and the app's base rules (`base.css`, hand-written and
 * layered by itself, so it is imported without `layer()`); `static.css` leaves the faces to the host (the Astro
 * Fonts API through `basalt-ui/astro`), adds the prose sheet and the `@source` lines of the
 * static parts, so a site needs one import.
 */
function tailwindCss(variant: 'app' | 'static' = 'app'): string {
  const imports =
    variant === 'app'
      ? "@import './fonts.css';\n@import './touch.css' layer(basalt);\n@import './cursor.css' layer(basalt);\n@import './base.css';\n"
      : "@import './prose.css';\n@import './touch.css' layer(basalt);\n@import './cursor.css' layer(basalt);\n" +
        STATIC_SOURCES.map((s) => `@source '${s}';\n`).join('')
  const entries = bridgeEntries()
  const colors = entries.filter((e) => e.tw.startsWith('--color-'))
  const others = entries.filter((e) => !e.tw.startsWith('--color-'))

  const utilities = [
    ['h-ctl', ['height: var(--basalt-ctl-h)']],
    ['size-ctl', ['width: var(--basalt-ctl-h)', 'height: var(--basalt-ctl-h)']],
    ['min-h-ctl', ['min-height: var(--basalt-ctl-h)']],
    ['min-h-row', ['min-height: var(--basalt-row-h)']],
    ['size-icon', ['width: var(--basalt-icon)', 'height: var(--basalt-icon)']],
    // Hubot Sans at 88% stretch draws a word space of ~0.15em; with tracking-tight a heading reads as one word.
    // An app's own head face needs none, so `tokens:css --extra` sets the variable to 0em with `fonts.head`.
    ['word-head', ['word-spacing: var(--basalt-font-head-word-space, 0.12em)']],
  ] as const
  const utilityCss = utilities.map(([name, lines]) => block(`@utility ${name}`, lines)).join('')
  const focusRing =
    '@utility focus-ring {\n  /* Focus scrolls the element flush to its scrollport; the margin keeps the 2px ring + 2px offset in view. */\n  scroll-margin: 4px;\n  &:focus-visible {\n    outline: 2px solid var(--basalt-brand);\n    outline-offset: 2px;\n  }\n}\n'
  // Merged with the theme's `shadow-card` box shadow, so every card surface gets both from one class.
  // `:where` keeps the position under any `absolute` or `sticky` the element names. The card is its
  // own stacking context so the edge at -1 stays above the card's fill and below everything in it.
  const cardEdge =
    "@utility shadow-card {\n  /* The lit edge of a card (--basalt-card-lit): a 1 px frame behind its content, so it covers no focus ring or state. */\n  :where(&) {\n    position: relative;\n    isolation: isolate;\n  }\n  &::after {\n    content: '';\n    position: absolute;\n    inset: 0;\n    z-index: -1;\n    padding: 1px;\n    border-radius: inherit;\n    pointer-events: none;\n    background: var(--basalt-card-lit);\n    mask:\n      linear-gradient(black 0 0) content-box exclude,\n      linear-gradient(black 0 0);\n  }\n}\n"
  const link = '@utility link {\n  color: var(--basalt-brand);\n  text-underline-offset: 2px;\n}\n'
  // The bottom edge of a scroll list fades while more follows and is whole at the end; CSS alone, so
  // a list that does not scroll (an inactive timeline) and a browser without scroll timelines show no fade.
  const scrollMore =
    '@keyframes basalt-scroll-more {\n  from {\n    mask-size: 100% 100%;\n  }\n}\n@utility scroll-more {\n  @supports (animation-timeline: scroll()) {\n    mask-image: linear-gradient(black calc(100% - 2.5rem), transparent);\n    mask-repeat: no-repeat;\n    mask-size: 100% calc(100% + 2.5rem);\n    /* Longhands: a minifier folds the shorthand and the timeline into a value no browser accepts. */\n    animation-name: basalt-scroll-more;\n    animation-duration: auto;\n    animation-timing-function: linear;\n    animation-fill-mode: both;\n    animation-timeline: scroll(self);\n    animation-range: calc(100% - 2.5rem) 100%;\n    scroll-padding-bottom: 2.5rem;\n  }\n}\n'

  const surfaceRules = SURFACES.map(
    ([name, token]) =>
      `  [data-surface='${name}'] {\n    --basalt-surface: var(--basalt-${token});\n  }\n`,
  ).join('')

  // A site's root: the sheet a page loads is its only paint, so the canvas and ink live on the root here.
  // The app variant leaves its root to its own sheets, as before.
  const rootPaint =
    variant === 'static'
      ? '@layer basalt {\n  :where(:root) {\n    background-color: var(--basalt-canvas);\n    color: var(--basalt-ink);\n  }\n}\n'
      : ''

  // `base.css` holds this for an app; a site's sheet does not import it.
  const headStretch =
    variant === 'static'
      ? '@layer basalt {\n  :where(h1, h2, h3, h4, h5, h6, .font-head) {\n    font-stretch: var(--basalt-font-head-stretch);\n  }\n}\n'
      : ''

  const base =
    '@layer basalt {\n' +
    borderRules +
    surfaceRules +
    '  @media (forced-colors: active) {\n    [data-surface] {\n      border: 1px solid CanvasText;\n    }\n  }\n' +
    '  input:-webkit-autofill,\n  textarea:-webkit-autofill,\n  select:-webkit-autofill {\n' +
    '    box-shadow: 0 0 0 100vmax var(--basalt-field) inset;\n' +
    '    -webkit-text-fill-color: var(--basalt-ink);\n' +
    '    caret-color: var(--basalt-ink);\n' +
    // Holds the browser's own autofill background off for good: it cannot be overridden.
    '    transition: background-color 600000s 0s;\n' +
    '  }\n' +
    chartMarkRules +
    hyphenRules +
    articleProgressRules +
    indent(ENTER_KEYFRAMES) +
    indent(STILL_RULES) +
    '}\n'

  return (
    header() +
    // UI SDK's cascade layer is declared before every other, so any style of ours wins over it. No static part needs it.
    (variant === 'app'
      ? "@import '@ui-sdk/core/layer.css';\n@layer ui-sdk, theme, base, basalt, components, utilities;\n"
      : '@layer theme, base, basalt, components, utilities;\n') +
    "@import 'tailwindcss';\n" +
    "@import './tokens.css' layer(theme);\n" +
    imports +
    // A coarse pointer from `TOUCH_TABLET_PX` wide: a phone keeps the density's field height.
    `@custom-variant touch-tablet (@media (pointer: coarse) and (width >= ${toEm(TOUCH_TABLET_PX)}));\n` +
    '@custom-variant dark {\n' +
    "  &:where([data-theme='dark'], [data-theme='dark'] *) {\n    @slot;\n  }\n" +
    '  @media (prefers-color-scheme: dark) {\n' +
    '    &:where(:root:not([data-theme]), :root:not([data-theme]) *) {\n      @slot;\n    }\n  }\n' +
    '}\n' +
    block(
      '@theme',
      RESETS.map((r) => `--${r}-*: initial`),
    ) +
    block(
      '@theme inline',
      colors.map((e) => `${e.tw}: ${e.value}`),
    ) +
    block('@theme', [
      '--spacing: var(--basalt-space)',
      '--breakpoint-md: 840px',
      '--breakpoint-xl: 1200px',
      '--container-narrow: 15rem',
      '--container-regular: 30rem',
      '--container-wide: 50rem',
    ]) +
    block(
      '@theme inline',
      others.map((e) => `${e.tw}: ${e.value}`),
    ) +
    (variant === 'static'
      ? block(
          '@theme inline',
          SITE_TEXT_STEPS.flatMap(([step, size, lineHeight, tracking]) => [
            `--text-${step}: ${size}`,
            `--text-${step}--line-height: ${lineHeight}`,
            ...(tracking === undefined ? [] : [`--text-${step}--letter-spacing: ${tracking}`]),
          ]),
        ) + siteTitleRules
      : '') +
    block(
      '@theme inline',
      (Object.keys(ENTER_ANIMATIONS) as MotionPresetName[]).map(
        (name) => `--animate-enter-${name}: ${ENTER_ANIMATIONS[name]}`,
      ),
    ) +
    utilityCss +
    // `animate-enter-item stagger`: the CSS twin of `staggerDelay(index)`.
    STAGGER_UTILITY +
    focusRing +
    link +
    cardEdge +
    scrollMore +
    siteUtilities +
    // Only a site draws a band; an app's sheet stays inside its size ceiling without it.
    (variant === 'static' ? siteBand() : '') +
    (variant === 'static' ? siteQuestionItems() : '') +
    (variant === 'static' ? siteIndex() : '') +
    rootPaint +
    headStretch +
    base +
    hanUtilities +
    (variant === 'static' ? siteMotion + siteEffects : '')
  )
}

// ── the site parts' own utilities ───────────────────────────────────────────────────────────────

/*
 * A table of contents and a section nav stamp one entry per page or heading, and `SiteArticle` draws
 * each list once. Their looks are rules on the container, so an entry is a bare `<a>` and a page that
 * budgets its HTML pays for the words, not for the classes.
 */
const SITE_FOCUS = 'outline: 2px solid var(--basalt-brand);\n    outline-offset: 2px;\n  '
const SITE_LABEL =
  'font-size: var(--basalt-text-sm);\n    line-height: var(--basalt-text-sm-lh);\n    font-weight: var(--basalt-weight-medium);\n    color: var(--basalt-ink-muted);\n  '
const siteLinkRules =
  '  & a {\n    display: block;\n    margin-inline-start: -1px;\n    border-inline-start: 1px solid transparent;\n' +
  '    padding-block: var(--basalt-space);\n    padding-inline-start: calc(var(--basalt-space) * 3);\n' +
  '    font-size: var(--basalt-text-sm);\n    line-height: var(--basalt-text-sm-lh);\n    color: var(--basalt-ink-muted);\n' +
  '    text-decoration: none;\n    scroll-margin: 4px;\n  }\n' +
  '  @media (hover: hover) {\n    & a:hover {\n      border-color: var(--basalt-ink);\n      color: var(--basalt-ink);\n    }\n  }\n' +
  `  & a:focus-visible {\n    ${SITE_FOCUS}}\n`

/** The glyph `chevron` (`static/glyphs.tsx`) as a mask, so a summary carries no inline svg. */
const CHEVRON_MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='${GLYPH_PATHS.chevron}'/%3E%3C/svg%3E")`

type SiteAside = {
  from: string
  narrow: string
  /** The narrow content's inline padding. */
  inset: string
  column: string
  head: boolean
  /** The column of the later siblings that are no aside. */
  beside?: string
}

/**
 * A browser without `::details-content` cannot show a closed list, so there the rail stays a
 * disclosure.
 */
function siteAside(name: string, { from, narrow, inset, column, head, beside }: SiteAside): string {
  const heading = head
    ? `      &::before {\n  content: attr(aria-label);\n  display: block;\n  margin-block-end: calc(var(--basalt-space) * 2);\n  ${SITE_LABEL}}\n`
    : ''
  return (
    `@utility ${name} {\n  ${narrow}\n` +
    '  & > details {\n    border: 1px solid var(--basalt-hairline);\n    border-radius: var(--basalt-radius-inset);\n    background: var(--basalt-card);\n    font-size: var(--basalt-text-sm);\n    line-height: var(--basalt-text-sm-lh);\n  }\n' +
    '  & > details > summary {\n    display: flex;\n    list-style: none;\n    align-items: center;\n    gap: calc(var(--basalt-space) * 2);\n' +
    '    border-radius: var(--basalt-radius-inset);\n    padding: calc(var(--basalt-space) * 2) calc(var(--basalt-space) * 3);\n' +
    '    font-size: var(--basalt-text-sm);\n    line-height: var(--basalt-text-sm-lh);\n    font-weight: var(--basalt-weight-medium);\n    color: var(--basalt-ink);\n    scroll-margin: 4px;\n  }\n' +
    '  & > details > summary::-webkit-details-marker {\n    display: none;\n  }\n' +
    `  & > details > summary:focus-visible {\n    ${SITE_FOCUS}}\n` +
    `  & > details > summary::before {\n    content: '';\n    flex-shrink: 0;\n    width: calc(var(--basalt-space) * 4);\n    height: calc(var(--basalt-space) * 4);\n    background: var(--basalt-ink-muted);\n    mask: ${CHEVRON_MASK} center / contain no-repeat;\n    transition: rotate var(--basalt-dur-fast) var(--basalt-ease);\n  }\n` +
    // Forced colors paint an author background as Canvas; a system color is kept.
    '  @media (forced-colors: active) {\n    & > details > summary::before {\n      background: CanvasText;\n    }\n  }\n' +
    '  & > details > summary:dir(rtl)::before {\n    scale: -1 1;\n  }\n' +
    '  & > details[open] > summary::before {\n    rotate: 90deg;\n  }\n' +
    `  & > details > div {\n    border-block-start: 1px solid var(--basalt-hairline);\n    padding: calc(var(--basalt-space) * 2) ${inset};\n  }\n` +
    `  @container (width >= ${from}) {\n    position: sticky;\n    top: calc(var(--basalt-space) * 20);\n    align-self: start;\n    grid-column: ${column};\n    grid-row: 1 / span 3;\n` +
    (beside === undefined ? '' : `    & ~ :not(nav) {\n      grid-column: ${beside};\n    }\n`) +
    '    @supports selector(::details-content) {\n      padding-block-end: 0;\n' +
    heading +
    '      & > details {\n        border: 0;\n        background: none;\n        font-size: inherit;\n        line-height: inherit;\n      }\n' +
    '      & > details > summary {\n        display: none;\n      }\n' +
    '      & > details > div {\n        border: 0;\n        padding: 0;\n      }\n' +
    '      & > details::details-content {\n        content-visibility: visible;\n      }\n    }\n  }\n}\n'
  )
}

/** The step count `SiteStory` takes at most. */
const STORY_STEPS = 5

const STORY_HEIGHT = 'min(70svh, 40rem)'

/**
 * `SiteStory`: its children alternate text and stage. They stack in one column. From 64rem, where
 * scroll timelines work and motion is allowed, the texts take the first column and every stage the
 * second, sticky and on top of each other; a text's view timeline, cut to the screen's middle line,
 * shows its stage. Before the first and after the last step their stage stays (the fill modes).
 * Outside those conditions nothing is hidden: the fallback shows every step as a row, from 64rem
 * the text beside its picture on alternating sides, below it one column.
 */
function siteStory(): string {
  const steps = Array.from({ length: STORY_STEPS }, (_, i) => i + 1)
  const names = steps.map((n) => `--basalt-story-${n}`)
  const pairs = steps
    .map(
      (n) =>
        `          & > :nth-child(${2 * n - 1}) {\n            view-timeline-name: --basalt-story-${n};\n          }\n` +
        `          & > :nth-child(${2 * n}) {\n            animation-timeline: --basalt-story-${n};\n          }\n`,
    )
    .join('')
  return (
    '@utility site-story {\n' +
    '  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  gap: calc(var(--basalt-space) * 4);\n' +
    '  & > :nth-child(odd):not(:first-child) {\n    margin-block-start: calc(var(--basalt-space) * 8);\n  }\n' +
    '  @container (width >= 64rem) {\n' +
    // The fallback: dense packing puts each step's text and stage in the first row with room.
    '    grid-template-columns: repeat(2, minmax(0, 1fr));\n    grid-auto-flow: row dense;\n' +
    '    align-items: center;\n    column-gap: calc(var(--basalt-space) * 16);\n    row-gap: calc(var(--basalt-space) * 12);\n' +
    '    & > :nth-child(odd):not(:first-child) {\n      margin-block-start: 0;\n    }\n' +
    '    & > :nth-child(4n + 1),\n    & > :nth-child(4n + 4) {\n      grid-column: 1;\n    }\n' +
    '    & > :nth-child(4n + 2),\n    & > :nth-child(4n + 3) {\n      grid-column: 2;\n    }\n' +
    '    @media screen and (min-height: 36rem) and (prefers-reduced-motion: no-preference) {\n' +
    '      @supports (animation-timeline: view()) and (timeline-scope: --basalt-story-1) {\n' +
    // More steps than the rules pair would leave a stage hidden, so they stack.
    `        &:where(:not([data-motion='reduced'], [data-motion='reduced'] *)):not(:has(> :nth-child(${2 * STORY_STEPS + 1}))) {\n` +
    '          grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);\n          grid-auto-flow: row;\n          align-items: normal;\n' +
    '          column-gap: calc(var(--basalt-space) * 16);\n          row-gap: 0;\n' +
    `          timeline-scope: ${names.join(', ')};\n` +
    '          & > :nth-child(odd) {\n' +
    `            grid-column: 1;\n            justify-content: center;\n            min-height: ${STORY_HEIGHT};\n` +
    '            margin-block-start: 0;\n            view-timeline-inset: 50% 50%;\n          }\n' +
    '          & > :nth-child(even) {\n' +
    `            grid-column: 2;\n            grid-row: 1 / span ${STORY_STEPS};\n` +
    `            position: sticky;\n            top: calc((100svh - ${STORY_HEIGHT}) / 2);\n` +
    `            align-self: start;\n            height: ${STORY_HEIGHT};\n` +
    '            visibility: hidden;\n            animation-name: basalt-story-stage;\n            animation-timing-function: linear;\n' +
    '          }\n' +
    `          & > :nth-child(even) :is(img, video) {\n            max-height: ${STORY_HEIGHT};\n            object-fit: contain;\n          }\n` +
    pairs +
    '          & > :nth-child(2) {\n            animation-fill-mode: backwards;\n          }\n' +
    '          & > :last-child {\n            animation-fill-mode: forwards;\n          }\n' +
    '        }\n      }\n    }\n  }\n}\n' +
    '@keyframes basalt-story-stage {\n  from,\n  to {\n    visibility: visible;\n  }\n}\n'
  )
}

const bandBrand = (ink: string, share: number): string =>
  `color-mix(in srgb, var(--basalt-brand-fill) ${share}%, ${ink})`

const bandFaded = (name: string, share: number): string =>
  `      --basalt-${name}: color-mix(in srgb, var(--basalt-brand-band-ink) ${share}%, transparent);\n`

/**
 * `SiteBand`'s tokens for the other scheme, from the shipped table. A literal both schemes share is
 * inherited, so an accent still reaches it; a mix over another token resolves where it is declared,
 * so it is declared again here. `brand` is mixed from `brand-fill`, which every accent sets.
 */
function bandSchemes(): Record<'both' | 'light' | 'dark', string> {
  const side = { both: '', light: '', dark: '' }
  for (const { def, value } of resolveTokens()) {
    if (!isPair(value)) continue
    const line = (v: string): string => `    --basalt-${def.name}: ${v};\n`
    if (def.name === 'brand') {
      side.light += line(bandBrand('black', 80))
      side.dark += line(bandBrand('white', 50))
    } else if (value.light !== value.dark) {
      side.light += line(value.light)
      side.dark += line(value.dark)
    } else if (value.light.includes('var(')) {
      side.both += line(value.light)
    }
  }
  return side
}

const meshLight = (at: string, size: string, token: string, share: number): string =>
  `    radial-gradient(\n      ${size} at ${at},\n      color-mix(in srgb, var(--basalt-${token}) ${share}%, transparent),\n      transparent 70%\n    )`
const MESH_X = 'var(--basalt-mesh-x, 20%)'
const MESH_Y = 'var(--basalt-mesh-y, 10%)'

/* The kit's mesh, drawn by `mesh-field` and by the band's `mesh` backdrop, each at its own shares. */
const meshLights = (first: number, second: number, third: number): string =>
  [
    meshLight(`${MESH_X} ${MESH_Y}`, '60% 70%', 'brand-fill', first),
    meshLight(`calc(100% - ${MESH_X}) calc(${MESH_Y} * 2)`, '50% 60%', 'ink', second),
    meshLight(`calc(50% + ${MESH_X}) calc(70% - ${MESH_Y})`, '55% 65%', 'brand-fill', third),
  ].join(',\n')
const MESH_FEATURE = '(color: color-mix(in srgb, black, white))'
const MESH_DRIFT =
  'animation: basalt-mesh calc(var(--basalt-dur-slow) * 150) var(--basalt-ease) infinite alternate;\n'

/*
 * Fades on every side from the top edge, gone before the bottom one. The ellipse alone is still faint
 * at the two top corners, so the lines also stop one step short of each side.
 */
const BAND_FADE =
  '    inset-inline: calc(var(--basalt-space) * 6);\n' +
  '    mask: radial-gradient(ellipse 70% 90% at 50% 0%, black, transparent 80%);\n'

const BAND_PATTERNS = {
  grid: `    background-image:\n      linear-gradient(to right, var(--basalt-grid) 1px, transparent 1px),\n      linear-gradient(var(--basalt-grid) 1px, transparent 1px);\n    background-size: calc(var(--basalt-space) * 12) calc(var(--basalt-space) * 12);\n${BAND_FADE}`,
  dots: `    background-image: radial-gradient(circle, var(--basalt-dim-bar) 1px, transparent 1.5px);\n    background-size: calc(var(--basalt-space) * 5) calc(var(--basalt-space) * 5);\n${BAND_FADE}`,
  // Under the faint ink 4.5:1 holds up to this share (`static-band.layout.test.ts`).
  field: `    background-image: linear-gradient(\n      transparent 30%,\n      color-mix(in srgb, var(--basalt-brand-fill) 7%, transparent)\n    );\n`,
  // Under the faint ink 4.5:1 holds up to these shares. Masked, not faded to a color, so it ends on
  // whatever surface the tone sets.
  mesh: `    background-image:\n  ${meshLights(7, 2, 4).replaceAll('\n', '\n  ')};\n    mask: linear-gradient(black 55%, transparent);\n`,
} as const

/**
 * `SiteBand`: the section's own padding (the blocks inside drop theirs), a pattern on `::before`
 * and a tone as token overrides. `inverted`, `night` and `brand` are screen only, so paper stays light.
 */
function siteBand(): string {
  const scheme = bandSchemes()
  const inverted = "&[data-tone='inverted']"
  const night = "&[data-tone='night']"
  const light = `    color-scheme: light;\n${scheme.light}`
  const onFill = [
    'ink',
    'ink-muted',
    'ink-faint',
    'brand',
    'brand-fill',
    'good',
    'warn',
    'bad',
    'info',
  ]
    .map((name) => `      --basalt-${name}: var(--basalt-brand-band-ink);\n`)
    .join('')
  // The surfaces are the fill itself: a lighter or darker one costs contrast under one of the two
  // inks a retuned accent can take (white or near black). Their border and edge still draw them.
  const surfaces = ['canvas', 'card', 'card-face', 'inset', 'field', 'raised', 'segment']
    .map((name) => `      --basalt-${name}: var(--basalt-brand-band-fill);\n`)
    .join('')
  return (
    '@utility site-band {\n' +
    // One literal: a bare declaration line reads as a sentence to `messages.literals`.
    '  --basalt-surface: var(--basalt-canvas);\n  position: relative;\n  isolation: isolate;\n' +
    '  padding-block: clamp(calc(var(--basalt-space) * 12), 8vw, calc(var(--basalt-space) * 32));\n' +
    '  background-color: var(--basalt-surface);\n  color: var(--basalt-ink);\n' +
    // The blocks are sections; `SitePhoneFrame` is a div whose own div is the screen.
    "  & > section[data-slot^='site-'] > :is(div, dl) {\n    padding-block: 0;\n  }\n" +
    // The closing block is a band of its own: inside one it gives up its surface and rules.
    "  & > [data-slot='site-call-to-action'] {\n    border: 0;\n    background-color: transparent;\n  }\n" +
    '  & > * + * {\n    margin-block-start: calc(var(--basalt-space) * 16);\n  }\n' +
    "  &[data-tone='raised'] {\n    --basalt-surface: var(--basalt-raised);\n  }\n" +
    // The product is the last child and the field ends with it.
    "  &[data-backdrop='field']:not([data-tone='brand']) {\n    padding-block-end: 0;\n  }\n" +
    "  &:not([data-backdrop='none'])::before {\n    content: '';\n    position: absolute;\n    inset: 0;\n    z-index: -1;\n    pointer-events: none;\n  }\n" +
    Object.entries(BAND_PATTERNS)
      .map(([name, body]) => `  &[data-backdrop='${name}']::before {\n${body}  }\n`)
      .join('') +
    // A dark `raised` surface leaves the faint ink no room over 4.5:1 under a pattern: it reads muted there.
    "  &[data-tone='raised']:not([data-backdrop='none']) {\n    --basalt-ink-faint: var(--basalt-ink-muted);\n  }\n" +
    "  &[data-backdrop='mesh'][data-tone='raised']::before {\n    opacity: 0.5;\n  }\n" +
    motionGuard(MESH_FEATURE, `&[data-backdrop='mesh']::before {\n  ${MESH_DRIFT}}\n`) +
    '  @media print, (forced-colors: active) {\n    &::before {\n      display: none;\n    }\n  }\n' +
    '  @media screen {\n' +
    // `--basalt-ink-figure`: a series ink is solved for the page's scheme, so a figure here takes the band's (`seriesInk`).
    `    ${inverted}, ${night} {\n    color-scheme: dark;\n    --basalt-ink-figure: var(--basalt-ink);\n${scheme.both}${scheme.dark}    }\n` +
    `    :root[data-theme='dark'] ${inverted} {\n${light}    }\n` +
    `    @media (prefers-color-scheme: dark) {\n    :root:not([data-theme]) ${inverted} {\n${light}    }\n    }\n` +
    "    &[data-tone='brand'] {\n      --basalt-brand-band-fill: var(--basalt-brand-fill);\n      --basalt-brand-band-ink: var(--basalt-on-brand);\n" +
    '      --basalt-grid: color-mix(in srgb, var(--basalt-brand-band-ink) 14%, transparent);\n' +
    bandFaded('dim-bar', 30) +
    '      background-color: var(--basalt-brand-band-fill);\n      color: var(--basalt-brand-band-ink);\n    }\n' +
    // On the children: the band itself still needs the fill and its ink.
    "    &[data-tone='brand'] > * {\n" +
    '      --basalt-surface: var(--basalt-brand-band-fill);\n' +
    '      --basalt-on-brand: var(--basalt-brand-band-fill);\n' +
    '      --basalt-ink-figure: var(--basalt-brand-band-ink);\n' +
    onFill +
    surfaces +
    bandFaded('hairline', 30) +
    bandFaded('input', 60) +
    '      --basalt-hover: color-mix(in srgb, black 10%, transparent);\n' +
    '    }\n  }\n}\n'
  )
}

/**
 * `SiteIndex`: previews stand under their rows until the list is 56rem wide under a fine pointer, then
 * beside it. Without the script the first preview shows under its row, in flow; the script's root flag
 * hides them all behind the buttons and allows the beside layout, where it also reserves the tallest
 * preview's height. `siteScript()` reads the preview's position to tell the two layouts apart.
 */
function siteIndex(): string {
  const flag = ':root[data-basalt-js-index] &'
  const preview = "[data-slot='site-index-preview']"
  const cell = "[data-slot='site-index-cell']"
  const toggle = "[data-slot='site-index-toggle']"
  const space = (n: number): string => `calc(var(--basalt-space) * ${n})`
  return `@utility site-index {
  position: relative;
  container: site-index / inline-size;
  display: flex;
  flex-direction: column;
  gap: ${space(5)};
  & ${preview} {
    display: none;
    flex-direction: column;
    margin-block: ${space(2)} ${space(4)};
  }
  & > :first-child li:first-child > ${preview} {
    display: flex;
  }
  & ${toggle} {
    display: none;
  }
  ${flag} ${toggle} {
    display: grid;
    place-items: center;
    position: absolute;
    top: 0;
    inset-inline-end: 0;
    z-index: 1;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
    border-radius: var(--basalt-radius-ctrl);
    color: var(--basalt-ink-faint);
    font-size: 1.25rem;
    cursor: pointer;
  }
  ${flag} ${toggle}[aria-expanded='true'] > span {
    rotate: 45deg;
  }
  ${flag} li > ${cell}:has(> ${toggle}) {
    padding-inline-end: ${space(14)};
  }
  ${flag} li > ${preview} {
    display: none;
  }
  ${flag} li[data-open] > ${preview} {
    display: flex;
  }
  @media (hover: hover) and (pointer: fine) {
    @container site-index (min-width: 56rem) {
      ${flag} [data-slot='site-index-group'] {
        margin-inline-end: calc(24rem + ${space(8)});
      }
      ${flag} li > ${preview} {
        display: flex;
        position: absolute;
        top: 0;
        inset-inline-end: 0;
        width: 24rem;
        max-height: calc(100dvh - 1rem);
        margin: 0;
        overflow-y: auto;
        visibility: hidden;
        opacity: 0;
        transition:
          opacity var(--basalt-dur-fast),
          visibility var(--basalt-dur-fast);
      }
      ${flag}:not(:has([data-active])) > :first-child li:first-child > ${preview},
      ${flag} li[data-active] > ${preview} {
        visibility: visible;
        opacity: 1;
      }
      ${flag} li[data-active] > ${cell} {
        background: var(--basalt-hover);
      }
      ${flag} ${toggle} {
        display: none;
      }
      ${flag} li > ${cell}:has(> ${toggle}) {
        padding-inline-end: ${space(3)};
      }
    }
  }
}
`
}

/**
 * `SiteQuestionList`: each question is a details, a summary and a div. The chevron is a mask on the
 * summary's `::after`, drawn from the glyph path, and the list's rules and the summary's styles are one group.
 */
function siteQuestionItems(): string {
  const chevron = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23000' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 4l4 4-4 4'/%3E%3C/svg%3E")`
  return `@utility site-question-items {
  display: flex;
  flex-direction: column;
  border-block: 1px solid var(--basalt-hairline);
  & > details {
    border-bottom: 1px solid var(--basalt-hairline);
    &:last-child {
      border-bottom-width: 0;
    }
    & > summary {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: calc(var(--basalt-space) * 4);
      margin-inline: calc(var(--basalt-space) * -2);
      padding: calc(var(--basalt-space) * 4) calc(var(--basalt-space) * 2);
      border-radius: var(--basalt-radius-ctrl);
      color: var(--basalt-ink);
      font-weight: var(--basalt-weight-medium);
      list-style: none;
      scroll-margin: 4px;
      &::-webkit-details-marker {
        display: none;
      }
      &:focus-visible {
        outline: 2px solid var(--basalt-brand);
        outline-offset: 2px;
      }
      &::after {
        content: '';
        flex-shrink: 0;
        width: calc(var(--basalt-space) * 4);
        height: calc(var(--basalt-space) * 4);
        margin-top: calc(var(--basalt-space) * 0.5);
        background-color: var(--basalt-ink-muted);
        mask: ${chevron} center / 100% 100% no-repeat;
        transition: rotate var(--basalt-dur-fast) var(--basalt-ease);
      }
      @media (forced-colors: active) {
        &::after {
          background-color: CanvasText;
        }
      }
      &:dir(rtl)::after {
        scale: -1 1;
      }
    }
    &[open] > summary::after {
      rotate: 90deg;
    }
    & > div {
      display: flex;
      flex-direction: column;
      gap: calc(var(--basalt-space) * 3);
      max-width: 65ch;
      padding-inline-end: calc(var(--basalt-space) * 8);
      padding-bottom: calc(var(--basalt-space) * 5);
      color: var(--basalt-ink-muted);
    }
  }
}

`
}

const siteUtilities =
  // The list of `SiteToc` and `SiteArticle`'s table of contents; `data-sub` is a level 3 or deeper.
  '@utility site-toc {\n  display: flex;\n  flex-direction: column;\n  scroll-target-group: auto;\n  border-inline-start: 1px solid var(--basalt-hairline);\n' +
  siteLinkRules +
  '  & a[data-sub] {\n    padding-inline-start: calc(var(--basalt-space) * 6);\n  }\n}\n' +
  // `SiteNav`: titled groups of links, nested lists, the current page in neutral ink.
  '@utility site-links {\n  display: flex;\n  flex-direction: column;\n  gap: calc(var(--basalt-space) * 6);\n' +
  '  & > div {\n    display: flex;\n    flex-direction: column;\n    gap: calc(var(--basalt-space) * 2);\n  }\n' +
  `  & p {\n    ${SITE_LABEL}}\n` +
  '  & ul {\n    display: flex;\n    flex-direction: column;\n    border-inline-start: 1px solid var(--basalt-hairline);\n  }\n' +
  '  & li > ul {\n    margin-inline-start: calc(var(--basalt-space) * 3);\n  }\n' +
  '  & li > span {\n    display: block;\n    padding-block: var(--basalt-space);\n    font-weight: var(--basalt-weight-medium);\n    color: var(--basalt-ink);\n  }\n' +
  siteLinkRules +
  "  & a[aria-current='page'] {\n    border-color: var(--basalt-ink);\n    font-weight: var(--basalt-weight-medium);\n    color: var(--basalt-ink);\n  }\n}\n" +
  // `SiteArticle`'s two asides: `<nav><details><summary>label</summary><div>list</div></details></nav>`,
  // a disclosure on a narrow layout and the same list as a sticky rail from the given container width.
  // The toc takes the grid's last column and titles its rail; the section nav takes the first.
  siteAside('site-toc-aside', {
    from: '64rem',
    narrow: 'padding-block-end: calc(var(--basalt-space) * 6);',
    inset: 'var(--basalt-space)',
    column: '-2',
    head: true,
  }) +
  siteAside('site-nav-aside', {
    from: '80rem',
    narrow: 'padding-block-end: calc(var(--basalt-space) * 5);',
    inset: 'calc(var(--basalt-space) * 3)',
    column: '1',
    head: false,
    // The title and body take the middle column, with no class of their own in the HTML.
    beside: '2',
  }) +
  siteStory()

// ── the site's motion (static.css only) ─────────────────────────────────────────────────────────

/*
 * Motion for a static page in CSS alone. Every state that hides or moves content sits inside both
 * `prefers-reduced-motion: no-preference` and an `@supports` of the feature that finishes it, so the
 * fallback is the finished page. `data-motion="reduced"` stops the animations through `STILL_RULES`;
 * the one layout that clips without one (`marquee`) also steps aside by selector. A utility's class
 * rule reaches a page's sheet when the class is used; the keyframes and the registered count property
 * are in every one.
 */
const motionGuard = (feature: string, body: string, pad = '  '): string =>
  `${pad}@media (prefers-reduced-motion: no-preference) {\n${pad}  @supports ${feature} {\n` +
  body.replace(/^(?=.)/gm, `${pad}    `) +
  `${pad}  }\n${pad}}\n`

/**
 * An animation on the view timeline, in longhands: a minifier folds the `animation` shorthand and
 * `animation-timeline` into one value that no browser accepts, and the animation is gone.
 */
const scrollAnimation = (name: string): string =>
  `animation-name: ${name};\nanimation-duration: auto;\nanimation-timing-function: linear;\n` +
  'animation-fill-mode: both;\nanimation-timeline: view();\n'

/** Enters with the reader's scroll: done once 35% of its way into the viewport is behind it. */
const revealUtility =
  '@utility reveal {\n' +
  motionGuard(
    '(animation-timeline: view())',
    `${scrollAnimation('basalt-enter-card')}animation-range: entry 0% entry 35%;\n`,
  ) +
  '}\n'

/*
 * The number counts up once on load, in a copy drawn over the real one, which stays in the text for
 * screen readers, search and the fallback. On load and never on a scroll timeline: a scroll-linked
 * count comes to rest on a wrong figure.
 *
 * The copy counts in groups of three digits, so a figure over 999 shows its separator in every frame.
 * Which groups there are follows the final figure (`--count`): a count to 148,582 reads 0,000 at the
 * start and a count to 148 reads 0. A group a figure does not have is a counter out of range, which
 * its style draws as nothing; so is the separator after it. The separator is the symbol of one
 * `@counter-style`, which a site that writes another locale redefines whole (its range and fallback
 * included). Three groups hold up to 999,999,999: a larger figure draws a four-digit first group.
 */
const COUNT_TIME = 'calc(var(--basalt-dur-slow) * 3)'
const COUNT_NOW = 'var(--basalt-count-now)'
// 1 when the final figure has a group of thousands, a group of millions.
const COUNT_THOUSANDS = 'calc(min(1, round(down, var(--count, 0) / 1000, 1)))'
const COUNT_MILLIONS = 'calc(min(1, round(down, var(--count, 0) / 1000000, 1)))'
// A group counts from 0, or reads -1 (nothing) where the figure has none.
const COUNT_GROUPS: readonly (readonly [string, string])[] = [
  ['m', `calc(var(--basalt-count-g2) * (round(down, ${COUNT_NOW} / 1000000, 1) + 1) - 1)`],
  ['ms', 'var(--basalt-count-g2)'],
  ['t', `calc(var(--basalt-count-g2) * (mod(round(down, ${COUNT_NOW} / 1000, 1), 1000) + 1) - 1)`],
  [
    'td',
    `calc(var(--basalt-count-g1) * (1 - var(--basalt-count-g2)) * (round(down, ${COUNT_NOW} / 1000, 1) + 1) - 1)`,
  ],
  ['ts', 'var(--basalt-count-g1)'],
  ['u', `calc(var(--basalt-count-g1) * (mod(${COUNT_NOW}, 1000) + 1) - 1)`],
  ['ud', `calc((1 - var(--basalt-count-g1)) * (${COUNT_NOW} + 1) - 1)`],
]
const COUNT_CONTENT = [
  ['m', 'group'],
  ['ms', 'separator'],
  ['t', 'group-pad'],
  ['td', 'group'],
  ['ts', 'separator'],
  ['u', 'group-pad'],
  ['ud', 'group'],
]
  .map(([name, style]) => `counter(basalt-count-${name}, basalt-count-${style})`)
  .join(' ')
const countUpUtility =
  '@utility count-up {\n' +
  motionGuard(
    "(content: counter(a) / '') and (width: round(down, 1px, 1px))",
    'position: relative;\ndisplay: inline-block;\nfont-variant-numeric: tabular-nums;\n' +
      `animation: basalt-count-ink ${COUNT_TIME} backwards;\n` +
      '&::after {\n' +
      `  --basalt-count-g1: ${COUNT_THOUSANDS};\n  --basalt-count-g2: ${COUNT_MILLIONS};\n` +
      `  content: ${COUNT_CONTENT} / '';\n` +
      `  counter-reset: ${COUNT_GROUPS.map(([name, value]) => `basalt-count-${name} ${value}`).join(' ')};\n` +
      '  position: absolute;\n  inset-block-start: 0;\n  inset-inline-start: 0;\n  visibility: hidden;\n' +
      '  -webkit-text-fill-color: currentColor;\n' +
      `  animation: basalt-count ${COUNT_TIME} var(--basalt-ease) backwards;\n}\n`,
  ) +
  '}\n'

/** The styles of the count's groups: a number out of range is nothing, so a group the figure lacks is gone. */
const countStyles =
  "@counter-style basalt-count-blank {\n  system: cyclic;\n  symbols: '';\n}\n" +
  '@counter-style basalt-count-group {\n  system: extends decimal;\n  range: 0 infinite;\n  fallback: basalt-count-blank;\n}\n' +
  "@counter-style basalt-count-group-pad {\n  system: extends decimal;\n  range: 0 infinite;\n  pad: 3 '0';\n  fallback: basalt-count-blank;\n}\n" +
  "@counter-style basalt-count-separator {\n  system: cyclic;\n  symbols: ',';\n  range: 1 infinite;\n  fallback: basalt-count-blank;\n}\n"

/*
 * One group and its `aria-hidden` copy, side by side, each scrolling by its own width. Without motion,
 * and while the keyboard is inside, the copy is gone and the group wraps.
 */
const MARQUEE_GAP = 'calc(var(--basalt-space) * 8)'
const marqueeUtility =
  '@utility marquee {\n' +
  `  display: flex;\n  flex-wrap: wrap;\n  gap: ${MARQUEE_GAP};\n` +
  '  & > * {\n    display: flex;\n    flex-wrap: wrap;\n    align-items: center;\n    gap: inherit;\n  }\n' +
  "  & > [aria-hidden='true'] {\n    display: none;\n  }\n" +
  motionGuard(
    '(translate: 0)',
    // A link the keyboard reaches may be scrolled out of the clip, so the whole group wraps then.
    "&:where(:not([data-motion='reduced'], [data-motion='reduced'] *, :has(:focus-visible))) {\n" +
      // The padding keeps a focus ring inside the clip.
      '  flex-wrap: nowrap;\n  overflow: hidden;\n  padding-block: var(--basalt-space);\n' +
      '  & > * {\n    flex: none;\n    flex-wrap: nowrap;\n    justify-content: space-around;\n    min-width: 100%;\n' +
      '    animation: basalt-marquee var(--marquee-duration, calc(var(--basalt-dur-slow) * 80)) linear infinite;\n  }\n' +
      "  & > [aria-hidden='true'] {\n    display: flex;\n  }\n" +
      '  &:dir(rtl) > * {\n    animation-name: basalt-marquee-rtl;\n  }\n' +
      '  &:hover > *,\n  &:focus-within > * {\n    animation-play-state: paused;\n  }\n}\n',
  ) +
  '}\n'

const motionKeyframes =
  '@media (prefers-reduced-motion: no-preference) {\n' +
  indent(
    '@keyframes basalt-count-ink {\n  from,\n  to {\n    -webkit-text-fill-color: transparent;\n  }\n}\n' +
      '@keyframes basalt-count {\n  from {\n    visibility: visible;\n    --basalt-count-now: 0;\n  }\n  to {\n    visibility: visible;\n    --basalt-count-now: var(--count, 0);\n  }\n}\n' +
      `@keyframes basalt-marquee {\n  to {\n    translate: calc(-100% - ${MARQUEE_GAP});\n  }\n}\n` +
      `@keyframes basalt-marquee-rtl {\n  to {\n    translate: calc(100% + ${MARQUEE_GAP});\n  }\n}\n`,
  ) +
  '}\n'

const PAGE_FRAME = ['basalt-site-header', 'basalt-site-footer']
const frameParts = (part: 'group' | 'old' | 'new'): string =>
  PAGE_FRAME.map((name) => `::view-transition-${part}(${name})`).join(',\n')

/**
 * Same-origin navigations cross-fade the page body. The header and the footer are their own groups
 * and change in one frame. A browser without cross-document transitions ignores all of it.
 */
const pageTransition = motionGuard(
  '(view-transition-name: none)',
  '@view-transition {\n  navigation: auto;\n}\n' +
    "[data-slot='site-header'] {\n  view-transition-name: basalt-site-header;\n}\n" +
    "[data-slot='site-footer'] {\n  view-transition-name: basalt-site-footer;\n}\n" +
    '::view-transition-group(root),\n::view-transition-old(root),\n::view-transition-new(root) {\n  animation-duration: var(--basalt-dur-base);\n}\n' +
    `${frameParts('group')},\n${frameParts('new')} {\n  animation: none;\n}\n` +
    `${frameParts('old')} {\n  display: none;\n}\n`,
  '',
)

const siteMotion =
  "@property --basalt-count-now {\n  syntax: '<integer>';\n  inherits: false;\n  initial-value: 0;\n}\n" +
  countStyles +
  revealUtility +
  countUpUtility +
  marqueeUtility +
  motionKeyframes +
  pageTransition

// ── the landing page effect kit (static.css only) ───────────────────────────────────────────────

/*
 * Eight effects for a page that sells, in CSS alone and in the tokens' colors. What moves sits inside
 * `motionGuard` and only drifts or enters, so a still page is the finished one; the two `mark-*`
 * masks are no motion. A utility's class rule reaches a page's sheet when the class is used; the
 * keyframes and the registered properties are in every one.
 */
const BEAM_FEATURE = '(mask-composite: exclude)'
const BEAM_TURN = 'basalt-beam calc(var(--basalt-dur-slow) * 20) linear infinite'

/** `shadow-card`'s lit edge as a ring of light, on `::before` so one element takes both. */
const beamRing = (more = ''): string =>
  '  :where(&) {\n    position: relative;\n    isolation: isolate;\n  }\n' +
  `  @supports ${BEAM_FEATURE} {\n` +
  "    &::before {\n      content: '';\n      position: absolute;\n      inset: 0;\n      z-index: -1;\n" +
  '      padding: 1px;\n      border-radius: inherit;\n      pointer-events: none;\n' +
  '      background: conic-gradient(\n        from var(--basalt-beam-angle, 30deg),\n        transparent 0 70%,\n' +
  '        var(--basalt-beam-ink, var(--basalt-brand)) 86%,\n        transparent\n      );\n' +
  '      mask:\n        linear-gradient(black 0 0) content-box exclude,\n        linear-gradient(black 0 0);\n' +
  more +
  '    }\n  }\n'

const borderBeamUtility =
  '@utility border-beam {\n' +
  beamRing() +
  motionGuard(BEAM_FEATURE, `&::before {\n  animation: ${BEAM_TURN};\n}\n`) +
  '}\n'

/* The turn is paused, not absent, at rest: the ring fades out where it is instead of jumping back. */
const borderBeamHoverUtility =
  '@utility border-beam-hover {\n' +
  beamRing('      opacity: 0;\n') +
  '  &:hover::before,\n  &:focus-within::before {\n    opacity: 1;\n  }\n' +
  motionGuard(
    BEAM_FEATURE,
    `&::before {\n  animation: ${BEAM_TURN} paused;\n  transition: opacity var(--basalt-dur-fast) var(--basalt-ease);\n}\n` +
      '&:hover::before,\n&:focus-within::before {\n  animation-play-state: running;\n}\n',
  ) +
  '}\n'

/* Keyed to work, not to a pointer: shown and turning while the element is `aria-busy="true"`, and out where it is when the work ends. */
const borderBeamRunUtility =
  '@utility border-beam-run {\n' +
  beamRing('      opacity: 0;\n') +
  "  &[aria-busy='true']::before {\n    opacity: 1;\n  }\n" +
  motionGuard(
    BEAM_FEATURE,
    `&::before {\n  animation: ${BEAM_TURN} paused;\n  transition: opacity var(--basalt-dur-fast) var(--basalt-ease);\n}\n` +
      "&[aria-busy='true']::before {\n  animation-play-state: running;\n}\n",
  ) +
  '}\n'

/*
 * A call to action that answers a pointer: a band of light sweeps across the fill and a soft glow of the
 * brand color comes up round the edge, on hover and keyboard focus. The sweep is the `::before` layer (a
 * background that slides inside the box, so nothing needs `overflow`) and the glow is a box-shadow, both
 * the tokens' colors. `&&` raises the transition over a Button's own `transition-colors`. Without a
 * motion preference the glow still shows and the sweep stays out.
 */
/** Two rings of the glow ink, a wide soft one and a tight one, at the given strengths. */
const ctaGlow = (wide: string, tight: string): string => {
  const ink = (strength: string): string =>
    `color-mix(in srgb, var(--basalt-glow-ink, var(--basalt-brand)) ${strength}, transparent)`
  return (
    `box-shadow:\n  0 0 calc(var(--basalt-space) * 8) calc(var(--basalt-space) * -1) ${ink(wide)},\n` +
    `  0 0 calc(var(--basalt-space) * 2) ${ink(tight)};\n`
  )
}

const ctaShineUtility =
  '@utility cta-shine {\n' +
  '  :where(&) {\n    position: relative;\n    isolation: isolate;\n  }\n' +
  "  &::before {\n    content: '';\n    position: absolute;\n    inset: 0;\n    z-index: -1;\n" +
  '    border-radius: inherit;\n    pointer-events: none;\n' +
  '    background: linear-gradient(\n      105deg,\n      transparent 38%,\n' +
  '      color-mix(in srgb, var(--basalt-shine-ink, var(--basalt-brand-fill)) 55%, transparent) 50%,\n' +
  '      transparent 62%\n    )\n      no-repeat 150% 0 / 250% 100%;\n  }\n' +
  indent(ctaGlow('0%', '0%')) +
  '  &:hover,\n  &:focus-visible {\n' +
  indent(indent(ctaGlow('75%', '45%'))) +
  '  }\n' +
  motionGuard(
    '(background-position: 150% 0)',
    '&&::before {\n  transition: background-position calc(var(--basalt-dur-slow) * 2) var(--basalt-ease);\n}\n' +
      '&&:hover::before,\n&&:focus-visible::before {\n  background-position: -50% 0;\n}\n' +
      '&& {\n  transition: color var(--basalt-dur-base) var(--basalt-ease),\n    background-color var(--basalt-dur-base) var(--basalt-ease),\n    box-shadow var(--basalt-dur-base) var(--basalt-ease);\n}\n',
  ) +
  '}\n'

/** Ink that fades out around the pointer; with no script it rests at the top center of the element. */
const lightAt = (radius: string, strength: string): string =>
  `radial-gradient(\n      ${radius} circle at var(--basalt-light-x, 50%) var(--basalt-light-y, 0%),\n` +
  `      color-mix(in srgb, var(--basalt-ink) ${strength}, transparent),\n      transparent 70%\n    )`

const lightLayer = (extra: string, image: string): string =>
  "    content: '';\n    position: absolute;\n    inset: 0;\n" +
  extra +
  '    border-radius: inherit;\n    pointer-events: none;\n' +
  `    background: ${image};\n    opacity: 0;\n`

/*
 * A faint glow behind the content on `::before`, a 1 px edge on `::after`; nothing moves, only the light.
 * The glow only ever lightens: ink is dark in the light scheme and would stain the face, and `lighten`
 * drops it there on every scope (inverted and night bands too) with no scheme selector.
 */
const borderLightUtility =
  '@utility border-light {\n' +
  '  :where(&) {\n    position: relative;\n    isolation: isolate;\n  }\n' +
  '  &::before {\n' +
  lightLayer('    z-index: -1;\n    mix-blend-mode: lighten;\n', lightAt('18rem', '4%')) +
  '  }\n' +
  `  @supports ${BEAM_FEATURE} {\n    &::after {\n` +
  indent(
    lightLayer('    padding: 1px;\n', lightAt('14rem', '28%')) +
      '    mask:\n      linear-gradient(black 0 0) content-box exclude,\n      linear-gradient(black 0 0);\n',
  ) +
  '    }\n  }\n' +
  '  &:hover::before,\n  &:hover::after,\n  &:focus-within::before,\n  &:focus-within::after {\n    opacity: 1;\n  }\n' +
  motionGuard(
    BEAM_FEATURE,
    '&::before,\n&::after {\n  transition: opacity var(--basalt-dur-base) var(--basalt-ease);\n}\n',
  ) +
  '}\n'

/* The fade to the surface is a layer over the lights: a mask would take the text on the field with it. */
const meshFieldUtility =
  '@utility mesh-field {\n  background-image:\n    linear-gradient(transparent 55%, var(--basalt-surface)),\n' +
  meshLights(18, 6, 10) +
  ';\n' +
  motionGuard(MESH_FEATURE, MESH_DRIFT) +
  '}\n'

/*
 * free-planning-poker v1's spotlight (its `components/index/sportlight.tsx`), in v1's own px: per side
 * a 728 x 1794 box lifted 500 px and two 288 x 1794 boxes hung from the corner, all turned 45 degrees.
 * The three share the angle, so one rotated pseudo-element draws them as three background layers, each
 * the size and place of v1's box. Its origin is the block's top corner. Physical `left`/`right` on
 * purpose: a mirrored page would turn the beams outward.
 */
const spotlightBeam = (core: number, stop: number, at: string): string =>
  `      radial-gradient(\n        50% 50% at 50% 50%,\n        color-mix(in srgb, var(--basalt-brand) ${core}%, transparent),\n        color-mix(in srgb, var(--basalt-brand-fill) 1%, transparent) ${stop}%,\n        transparent\n      )\n      ${at} / 288px 1794px no-repeat`
const spotlightWide = (at: string): string =>
  `      radial-gradient(\n        68.54% 68.72% at 55.02% 31.46%,\n        color-mix(in srgb, var(--basalt-brand) 4%, transparent),\n        color-mix(in srgb, var(--basalt-brand-fill) 1%, transparent) 50%,\n        transparent 80%\n      )\n      ${at} / 728px 1794px no-repeat`
const spotlightSide = (
  at: '::before' | '::after',
  box: string,
  [outer, inner, wide]: readonly [string, string, string],
): string =>
  `  &${at} {\n${box}    background:\n` +
  [spotlightBeam(1.2, 80, outer), spotlightBeam(2.5, 80, inner), spotlightWide(wide)].join(',\n') +
  ';\n  }\n'
const spotlightUtility =
  '@utility spotlight {\n  :where(&) {\n    position: relative;\n    isolation: isolate;\n    contain: paint;\n  }\n' +
  '  &::before,\n  &::after {\n    content: "";\n    position: absolute;\n    top: -1255.8px;\n    z-index: -1;\n' +
  '    width: 859.4px;\n    height: 2691px;\n    pointer-events: none;\n  }\n' +
  spotlightSide(
    '::before',
    '    left: -518.4px;\n    transform-origin: 518.4px 1255.8px;\n    rotate: -45deg;\n',
    ['0 0', '532.8px 358.8px', '131.1px 896.9px'],
  ) +
  spotlightSide(
    '::after',
    '    right: -518.4px;\n    transform-origin: 341px 1255.8px;\n    rotate: 45deg;\n',
    ['571.4px 0', '38.6px 358.8px', '0.3px 896.9px'],
  ) +
  motionGuard(
    MESH_FEATURE,
    // 5 s in and a 9 s sway there and back, v1's, on the duration token a still page sets to zero.
    ['::before', '::after']
      .map(
        (at, side) =>
          `&${at} {\n  animation:\n    basalt-spotlight-in calc(var(--basalt-dur-slow) * 12.5) cubic-bezier(0.42, 0, 0.58, 1) both,\n` +
          `    basalt-spotlight${side ? '-back' : ''} calc(var(--basalt-dur-slow) * 22.5) cubic-bezier(0.42, 0, 0.58, 1) infinite;\n}\n`,
      )
      .join(''),
  ) +
  '}\n'

/** A child's place on the scroll timeline: later siblings start later, the ninth and on with the eighth. */
const STAGGER_STEP = 'min(sibling-index(), 8) * 4%'
const scrollStaggerUtility =
  '@utility scroll-stagger {\n' +
  motionGuard(
    '(animation-timeline: view()) and (width: calc(sibling-index() * 1px))',
    `& > * {\n${indent(scrollAnimation('basalt-enter-item'))}` +
      `  animation-range:\n    entry calc(${STAGGER_STEP})\n    entry calc(30% + ${STAGGER_STEP});\n}\n`,
  ) +
  '}\n'

/* A chart's plot draws in from the left once, after a short pause, and holds; a still page has it whole. */
const chartDrawUtility =
  '@utility chart-draw {\n' +
  motionGuard(
    '(clip-path: inset(0 100% 0 0))',
    'animation: basalt-chart-draw calc(var(--basalt-dur-slow) * 3) var(--basalt-ease)\n' +
      '  calc(var(--basalt-dur-slow) * 2) both;\n',
  ) +
  '}\n'

/*
 * For a mark already filled with its series color. A mask and no paint server: an SVG `fill` takes no
 * CSS gradient.
 */
const markUtility = (name: string, image: string): string =>
  `@utility ${name} {\n  @supports (mask-image: linear-gradient(black, transparent)) {\n    mask-image: ${image};\n  }\n}\n`

/* A dot of 1 px on a 5 px tile: the mask-size and repeat a plain `markUtility` has no slot for. */
const markDotsUtility =
  '@utility mark-dots {\n  @supports (mask-image: linear-gradient(black, transparent)) {\n' +
  '    mask-image: radial-gradient(circle at center, black 0 1px, transparent 1px);\n' +
  '    mask-size: 5px 5px;\n    mask-repeat: repeat;\n  }\n}\n'

/*
 * One marketing wordmark: the ink falls to the faint tone. The room under the line box is for
 * descenders at line height 1, where the clipped background would cut them; `:where` so a utility
 * still sets the margin. Forced colors, print and a browser without the clip keep the plain ink.
 */
const inkFallUtility =
  '@utility ink-fall {\n  :where(&) {\n    padding-block-end: 0.15em;\n    margin-block-end: -0.15em;\n  }\n' +
  '  @media screen and (forced-colors: none) {\n    @supports (background-clip: text) {\n' +
  '      background-image: linear-gradient(\n        to bottom,\n        var(--basalt-ink) 35%,\n        var(--basalt-ink-faint) 95%\n      );\n' +
  '      background-clip: text;\n      color: transparent;\n    }\n  }\n}\n'

const effectProperty = (name: string, syntax: string, initial: string): string =>
  `@property --basalt-${name} {\n  syntax: '${syntax}';\n  inherits: false;\n  initial-value: ${initial};\n}\n`

const effectKeyframes =
  '@media (prefers-reduced-motion: no-preference) {\n' +
  indent(
    '@keyframes basalt-beam {\n  from {\n    --basalt-beam-angle: 0deg;\n  }\n  to {\n    --basalt-beam-angle: 360deg;\n  }\n}\n' +
      '@keyframes basalt-chart-draw {\n  from {\n    clip-path: inset(0 100% 0 0);\n  }\n}\n' +
      '@keyframes basalt-mesh {\n  to {\n    --basalt-mesh-x: 40%;\n    --basalt-mesh-y: 30%;\n  }\n}\n' +
      '@keyframes basalt-spotlight-in {\n  from {\n    opacity: 0;\n  }\n}\n' +
      '@keyframes basalt-spotlight {\n  50% {\n    translate: 170px 0;\n  }\n}\n' +
      '@keyframes basalt-spotlight-back {\n  50% {\n    translate: -170px 0;\n  }\n}\n',
  ) +
  '}\n'

const siteEffects =
  effectProperty('beam-angle', '<angle>', '30deg') +
  effectProperty('mesh-x', '<percentage>', '20%') +
  effectProperty('mesh-y', '<percentage>', '10%') +
  borderBeamUtility +
  borderBeamHoverUtility +
  borderBeamRunUtility +
  borderLightUtility +
  ctaShineUtility +
  meshFieldUtility +
  spotlightUtility +
  scrollStaggerUtility +
  chartDrawUtility +
  inkFallUtility +
  markUtility('mark-fade', 'linear-gradient(to bottom, black, transparent)') +
  markUtility('mark-hatch', 'repeating-linear-gradient(135deg, black 0 2px, transparent 2px 5px)') +
  markDotsUtility +
  effectKeyframes

// ── archify.css ─────────────────────────────────────────────────────────────────────────────────

/**
 * The 32 variables archify's own `classic` theme block sets, each read from a token. A category's
 * stroke is its token and its fill is the same token at the kit's status tint (`--basalt-tint-pct`:
 * 12 % light, 16 % dark). No `[data-theme]` pair and no hex: the tokens already switch per scheme and
 * a `var()` resolves on the element, so the diagram follows the page. Unlayered on purpose: archify's
 * own theme blocks are unlayered and an unlayered rule out-ranks a layered one whatever the order.
 */
export const ARCHIFY_CATEGORIES = [
  ['frontend', 'chart-1'],
  ['backend', 'chart-3'],
  ['database', 'chart-4'],
  ['cloud', 'chart-2'],
  ['messagebus', 'chart-5'],
  ['security', 'bad'],
  ['external', 'line'],
] as const

export const ARCHIFY_VARS: Readonly<Record<string, string>> = {
  '--bg': 'var(--basalt-surface)',
  '--mask': 'var(--basalt-surface)',
  '--grid': 'var(--basalt-grid)',
  '--text': 'var(--basalt-ink)',
  '--text-muted': 'var(--basalt-ink-muted)',
  '--text-dim': 'var(--basalt-ink-faint)',
  '--text-faint': 'var(--basalt-ink-faint)',
  '--panel': 'var(--basalt-card)',
  '--panel-border': 'var(--basalt-hairline)',
  '--lane-fill': 'var(--basalt-hover)',
  '--lane-stroke': 'var(--basalt-dim-bar)',
  '--arrow': 'var(--basalt-line)',
  '--arrow-emphasis': 'var(--basalt-brand)',
  ...Object.fromEntries(
    ARCHIFY_CATEGORIES.flatMap(([name, token]) => [
      [
        `--${name}-fill`,
        `color-mix(in srgb, var(--basalt-${token}) var(--basalt-tint-pct), transparent)`,
      ],
      [`--${name}-stroke`, `var(--basalt-${token})`],
    ]),
  ),
  '--toolbar-bg': 'var(--basalt-raised)',
  '--toolbar-border': 'var(--basalt-hairline)',
  '--toolbar-text': 'var(--basalt-ink)',
  '--toolbar-hover': 'var(--basalt-hover)',
  '--toolbar-menu-bg': 'var(--basalt-raised)',
}

const archifyCss = (): string =>
  header() +
  '/* An archify diagram: put data-preset="basalt" on the svg or its wrapper, with tokens.css loaded. */\n' +
  rule(
    "[data-preset='basalt']",
    Object.entries(ARCHIFY_VARS)
      .map(([name, value]) => decl(name, value))
      .join(''),
  )

// ── bridge.css ──────────────────────────────────────────────────────────────────────────────────

const scaled = (namespace: string, values: Readonly<Record<string, string>>): string[] =>
  Object.entries(values).map(
    ([step, value]) => `--${namespace}${step === '' ? '' : `-${step}`}: ${value}`,
  )

const bridgeCss = (): string =>
  header() +
  '/* Opt-in, imported after tailwind.css (or static.css) and after shadcn/tailwind.css: the Tailwind scale names the basalt theme\n' +
  '   clears (sm, lg and 2xl; radius; shadow; text-xl and up) and the shadcn color names. md and xl stay\n' +
  '   840px and 1200px. primary becomes the brand fill, for basalt parts too: brand text is text-brand.\n' +
  '   data-selected matches an empty basalt part and the shadcn value "true"; a later @custom-variant wins, so shadcn comes first. */\n' +
  '@custom-variant data-selected (&:where([data-selected=""], [data-selected="true"]));\n' +
  block('@theme', [
    ...scaled('breakpoint', BRIDGE_BREAKPOINTS),
    ...scaled('radius', BRIDGE_RADII),
    ...Object.entries(BRIDGE_TYPE_STEPS).flatMap(([step, [size, lineHeight]]) => [
      `--text-${step}: ${size}`,
      `--text-${step}--line-height: ${lineHeight}`,
    ]),
  ]) +
  block('@theme inline', [
    ...scaled('shadow', BRIDGE_SHADOWS),
    ...Object.entries(BRIDGE_COLORS).map(
      ([name, token]) => `--color-${name}: var(--basalt-${token})`,
    ),
    '--font-heading: var(--basalt-font-head)',
  ])

// ── entry ───────────────────────────────────────────────────────────────────────────────────────

const staticCss = (): string =>
  tailwindCss('static') + template('static-article') + template('static-code')

/** The eight CSS entries, byte for byte as committed. */
export function generateCss(): Record<CssFileName, string> {
  return {
    'archify.css': archifyCss(),
    'bridge.css': bridgeCss(),
    'tokens.css': emitTokensCss({ version: CONTRACT_VERSION }),
    'typography.css': typographyCss(),
    'prose.css': proseCss(),
    'fonts.css': fontsCss(),
    'tailwind.css': tailwindCss(),
    'static.css': staticCss(),
  }
}

if (import.meta.main) {
  const check = process.argv.includes('--check')
  const dir = import.meta.dir
  let drifted = false
  for (const [name, css] of Object.entries(generateCss())) {
    const path = join(dir, name)
    if (!check) {
      writeFileSync(path, css)
      continue
    }
    if (readFileSync(path, 'utf8') === css) continue
    console.error(`drift: ${name} differs from the generator; run \`${COMMAND}\``)
    drifted = true
  }
  if (drifted) process.exit(1)
}
