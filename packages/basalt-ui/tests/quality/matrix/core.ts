/**
 * Which cells a run keeps (docs/validation.md § The two quality matrices).
 *
 * The whole matrix is every route at two quality cells, every page at two hover cells (each runs the hover guard and the steady guard) and every playground route at
 * 390 in each shipped language. It runs once a night on master. `make check` runs the core, a pull request's CI run only when it fits its 10 minutes: one cell for each thing the matrix guards (a
 * component family, a shell layout, a hover behaviour), at the view where that thing breaks. The list is hand-picked
 * from 30 days of red runs (2026-11-01 to 2026-11-30: 35 of 502 cells ever failed): a view that never failed and
 * checks what another cell checks is left to the night. A new family or hover behaviour earns a line here with what it
 * guards; the list holds at most CORE_CAP cells.
 */

import { TOUR_STOPS, readsEnglish } from './english'

/** The shipped packs, each a kind of cell: the layout checks at 390 wide in that language (`labelCut`, `labelOverlap`). */
export const MATRIX_LANGUAGES = ['de', 'es', 'fr', 'zh-Hans'] as const
export type MatrixLanguage = (typeof MATRIX_LANGUAGES)[number]

export type CellKind = 'quality' | 'hover' | MatrixLanguage

export const isLanguage = (kind: CellKind): kind is MatrixLanguage =>
  (MATRIX_LANGUAGES as readonly string[]).includes(kind)
/** `desktop`: 1800 x 1200, fine pointer, light, English. `phone`: 390 wide; a quality cell is dark, pseudo-locale, coarse. */
export type CellView = 'desktop' | 'phone'

export interface CoreCell {
  kind: CellKind
  route: string
  view: CellView
  guards: string
}

/** A language cell that also reads a tour stop for English words: a named route runs it (`keepsCell`). */
export const isTourLanguageCell = (kind: CellKind, route: string): boolean =>
  TOUR_STOPS[route] !== undefined && readsEnglish(kind)

/** The cap on the cells of a pull request's CI run (one job); only a changed tour stop or a new route goes past it. */
export const CORE_CAP = 60

const quality = (view: CellView, route: string, guards: string): CoreCell => ({
  kind: 'quality',
  route,
  view,
  guards,
})
const hover = (view: CellView, route: string, guards: string): CoreCell => ({
  kind: 'hover',
  route,
  view,
  guards,
})

const language = (kind: MatrixLanguage, route: string, guards: string): CoreCell => ({
  kind,
  route,
  view: 'phone',
  guards,
})

export const CORE: readonly CoreCell[] = [
  // one per shipped language, on a page dense in built-in words; the night runs every route
  language('de', '/table', 'long German words in the toolbar, headers and pager'),
  language('es', '/kit/controls', 'Spanish in pills, segments and toggles'),
  language('fr', '/kit/forms/whole', 'French in the phone shell and its section bar'),
  language('zh-Hans', '/settings', 'Han faces, untracked labels and the form rows'),
  // desktop: the fine-pointer floor, focus rings inside clipping containers, the overflow sweep
  quality('desktop', '/table', 'data table and its pager: the 24 px floor (failed: hitFloor)'),
  quality(
    'desktop',
    '/kit/aside',
    'the app shell with an aside: focus ring on the resize handle (failed: ringWalk)',
  ),
  quality(
    'desktop',
    '/kit/top-layout',
    'AppShell layout="top", its only page (failed: focusNotObscured)',
  ),
  quality('desktop', '/ref/parts', 'page layouts: rings under a clipping main (failed: ringWalk)'),
  quality('desktop', '/kit/prospects', 'table toolbar and pager rings (failed: ringWalk)'),
  quality('desktop', '/kit/projects', 'column head hints in a scrolling table (failed: ringWalk)'),
  quality(
    'desktop',
    '/kit/reach/service-visits',
    'a wide day grid in the overflow sweep (failed: overflow)',
  ),
  quality(
    'desktop',
    '/ref/schedule',
    'calendar and date stepper: target size (failed: axe, hitFloor)',
  ),
  quality('desktop', '/kit/forms/inputs', 'text and number fields (failed: hitFloor)'),
  quality('desktop', '/kit/forms/whole', 'a whole form with field groups'),
  quality('desktop', '/kit/controls', 'the controls kit: buttons, toggles, segmented, select'),
  quality('desktop', '/kit/overlays', 'dialog, sheet, popover, menu and toast under axe'),
  quality('desktop', '/kit/dashboard', 'dashboard composition: stat cards beside charts'),
  quality('desktop', '/kit/board', 'board columns and cards'),
  // phone: dark scheme, pseudo-locale (+40 % text), coarse pointer
  quality('phone', '/table', 'data table as a list on a phone (failed: hitFloor)'),
  quality('phone', '/kit/forms/whole', 'the phone shell and its section bar (failed)'),
  quality('phone', '/charts', 'chart cards and a recipe chart (failed: focusNotObscured)'),
  quality('phone', '/cards', 'cards and card groups, stat cards'),
  quality('phone', '/ref/parts', 'list rows under the fixed bar (failed: focusNotObscured)'),
  quality('phone', '/kit/states', 'empty, error and loading states (failed: hitFloor)'),
  quality('phone', '/ref/flow', 'the flow canvas at 320 px (failed: overflow)'),
  quality('phone', '/kit/forms/dates', 'date and range pickers'),
  quality('phone', '/kit/forms/choices', 'checkbox, radio, switch and combobox'),
  quality('phone', '/ref/mail', 'three-pane list and reader: the split view'),
  quality('phone', '/ref/assistant', 'the agent chat thread and composer'),
  quality('phone', '/kit/content', 'prose, markdown and code blocks'),
  quality('phone', '/scenarios/mdx', 'an authored MDX page'),
  quality('phone', '/scenarios', "the expression app, the second shell's only page"),
  quality('phone', '/settings', 'the settings page'),
  quality('phone', '/sign-in', 'a page outside the shell'),
  quality('phone', '/kit/aside', 'page aside and panel controls'),
  quality('phone', '/kit/peek', 'peek over a list'),
  quality('phone', '/kit/account', 'a nested layout with its own tabs'),
  // hover: one page per thing the sweep guards
  hover(
    'desktop',
    '/charts',
    'every kind, strips and interval tracks: the plot stays, the tooltip keeps its side',
  ),
  hover('phone', '/charts', 'the same kinds and the hand-drawn marks at the narrow width'),
  hover('desktop', '/cards', 'stat card sparklines: the card text does not change'),
  hover('desktop', '/kit/dashboard', 'linked focus across many plots: no plot moves'),
  hover('desktop', '/kit/frames', 'chart frames with readout lines'),
  hover('desktop', '/kit/projects', 'sparklines in table cells'),
  hover('desktop', '/table', 'the Display and view menus open below the trigger and move nothing'),
  hover('desktop', '/kit/overlays', 'dialog, sheet, popover and menu open without a jump'),
  hover('phone', '/scenarios/expr-n13', 'a hover chip over a tick label (failed: chip)'),
  hover('phone', '/scenarios/expr-n63', 'a tooltip that changes side (failed: tooltip)'),
]

export const cellId = (kind: CellKind, route: string, view: CellView): string =>
  `${kind} ${route} ${view}`

const CORE_IDS: ReadonlySet<string> = new Set(CORE.map((c) => cellId(c.kind, c.route, c.view)))

/**
 * `sampled`: the core, and of the routes named every quality and hover cell plus a tour stop's de and zh-Hans cells
 * (any other language cell is the core's or the night's). `whole` and `full`: every cell, narrowed to the routes named.
 */
export type MatrixRun = 'sampled' | 'whole' | 'full'

export interface CellFilter {
  run: MatrixRun
  /** BASALT_MATRIX_ROUTES, or null when unset */
  routes: ReadonlySet<string> | null
  /** BASALT_MATRIX_CORE=1: keep the core beside the named routes. A sampled run with no routes is the core anyway. */
  core: boolean
}

export function keepsCell(
  filter: CellFilter,
  kind: CellKind,
  route: string,
  view: CellView,
): boolean {
  const { run, routes, core } = filter
  if (run !== 'sampled') return routes === null || routes.has(route)
  if (routes?.has(route) && (!isLanguage(kind) || isTourLanguageCell(kind, route))) return true
  return (routes === null || core) && CORE_IDS.has(cellId(kind, route, view))
}
