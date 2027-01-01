/**
 * Every custom property the package may declare or read outside `--basalt-*`: the ONE list
 * `custom-properties.test.ts` holds the source to. A new name of the package's own takes the
 * `--basalt-` prefix (and a `PART_VARS` row); it joins this list only as one of the three below.
 */
import { ARCHIFY_VARS } from '../src/css/generate'

/** Tailwind theme variables and namespaces: the generated `@theme` blocks declare them. */
export const TAILWIND_THEME: readonly RegExp[] = [
  // The theme keys of the bare `rounded` and `shadow` utilities (`bridge.css`).
  /^--(?:radius|shadow)$/,
  /^--(?:color|radius|shadow|font|text|animate|ease|transition-duration|breakpoint|container|z-index|tracking)-[a-z0-9*-]*$/,
  /^--spacing$/,
]

/** Another library's contract: its names, which the package reads or has to set. */
export const FOREIGN: readonly RegExp[] = [
  // Base UI popups, accordion and collapsible.
  /^--(?:anchor|available)-(?:width|height)$/,
  // UI SDK toast: the stack offset, index and swipe distance the region sets on each toast.
  /^--toast-(?:offset|index|swipe-[xy])$/,
  /^--transform-origin$/,
  // UI SDK slider: the length of the filled range, which `Slider`'s `origin` is measured against.
  /^--slider-indicator-size$/,
  /^--(?:accordion|collapsible)-panel-height$/,
  // TanStack Charts, Shiki and the Mermaid renderer.
  /^--(?:ts-chart|shiki|pele)-/,
  // The diff renderer `DiffView` themes from its host element (`@pierre/diffs`).
  /^--diffs-/,
]

/** archify's `classic` theme variables: its sheet and the generator that writes it. */
export const ARCHIFY_FILES: readonly string[] = ['src/css/archify.css', 'src/css/generate.ts']
export const ARCHIFY_NAMES: ReadonlySet<string> = new Set(Object.keys(ARCHIFY_VARS))

/**
 * A per-instance input: one part computes it and sets it on its own element for its own classes
 * (`--i`, the stagger index, is also the page's to set, as are `--count` and `--marquee-duration`
 * of the static motion classes). A name a second part reads, or an app may set, is not one.
 */
export const INSTANCE_INPUTS: ReadonlySet<string> = new Set([
  '--a',
  '--at',
  '--board-row',
  // `SiteTimeline` pins: offset, side, text edge and area height, one per solved strip width.
  ...['a', 'f', 'o', 'h'].flatMap((name) => [0, 1, 2, 3, 4].map((tier) => `--${name}${tier}`)),
  '--f',
  '--cell',
  '--chart-h',
  '--count',
  '--dock-w',
  '--facts-gap',
  '--flow-h',
  '--flow-scale',
  '--flow-w',
  '--flow-x',
  '--flow-y',
  '--from',
  '--grid-h',
  '--h',
  '--hour-h',
  '--i',
  '--indent',
  '--marquee-duration',
  '--page-aside-w',
  '--page-fill-min',
  '--panel-cards',
  '--belt-columns',
  '--part',
  '--peek-drawer-h',
  '--o',
  '--peek-w',
  '--readout',
  '--row-value-cap',
  '--sheet-rest-h',
  '--sheet-offset',
  '--sheet-inset',
  '--site-dir',
  '--site-picture-narrow',
  '--site-picture-ratio',
  '--site-picture-wide',
  '--span',
  '--split-max',
  '--split-min',
  '--split-w',
  '--sub-h',
  '--swatch',
  '--tree-depth',
  '--tree-drop-left',
  '--tree-drop-top',
  '--tree-drop-width',
  '--swatch-dark',
  '--swatch-fill',
  '--swatch-light',
  '--tabs-h',
  '--textarea-pad',
  '--textarea-rows',
  '--tick',
  '--w',
  '--win-h',
  '--win-w',
  '--win-x',
  '--win-y',
  '--x',
  '--y',
])
