export const SCHEMES = ['light', 'dark'] as const
export const STATES = [
  'rest',
  'hover',
  'focus',
  'keys',
  'tooltip',
  'empty',
  'loading',
  'error',
] as const
/** The states a page reaches with `?shot-state=<phase>`: an anchor declares them with `data-phase` or `data-shot-states`, a frame obeys by itself when its `phase` is the query, and `shotState` (`basalt-ui/data`) is for text drawn outside a frame. */
export const URL_STATES = ['empty', 'loading', 'error'] as const

/**
 * The open-overlay `data-slot`s (a dialog, an alert dialog, a sheet, a peek panel): each is a component of its own, and a
 * card inside one stays an anchor too. `readFactsInPage` tells them from the rest by the shape of the name (`peek`, or
 * `*-content`), because it runs in the page and cannot read this list.
 */
export const OVERLAY_SLOTS = ['dialog-content', 'alert-dialog-content', 'drawer-content', 'peek']

/** The public `data-slot`s that are anchors on their own: no consumer attribute needed. */
export const ANCHOR_SLOTS = [
  'stat-card',
  'chart-card',
  'data-table',
  'table-root',
  'section',
  'card',
  'board',
  ...OVERLAY_SLOTS,
]

/**
 * A content site's anchors, with no `data-shot` on the page: its article, each section outside an article, and the landing
 * blocks. An entry in angle brackets is an element (`<article>`), the rest a `data-slot`. The page chrome (a header, nav or
 * footer element itself) is no anchor; a section inside one is.
 */
export const SITE_ANCHORS = [
  '<article>',
  '<section>',
  'site-hero',
  'site-facts',
  'site-bento',
  'site-feature',
  'site-comparison',
  'site-question-list',
  'site-call-to-action',
  'site-split',
  'site-story',
]

/** What the manifest declares nothing for: a wide desktop and a phone. */
export const DEFAULT_VIEWPORTS = ['1800x1200', '390x844']

/** `--profile app`: a phone, a laptop at 1024, a laptop at 1280 and a wide desktop; the manifest's `viewports` do not apply. */
export const PROFILE_VIEWPORTS = ['390x844', '1024x768', '1280x800', '1800x1200']

/** The words the first window of a route may hold when the manifest names no number for it. */
export const WORD_BUDGET = 450

/** The one window the word number is held at. */
export const WORD_VIEWPORT = '1800x1200'

/** Where shot keeps `last.json`'s sibling `.basalt/last-shot.json`. */
export const LAST_SHOT = '.basalt/last-shot.json'

/** The two files a round writes into its out dir; lint leaves a directory holding both unscanned. */
export const SHOT_BOARD = 'board.html'
export const SHOT_METRICS = 'metrics.json'

/** The note of a URL-state shot skipped because no anchor on the route declares a phase. */
export const NO_STATES_NOTE = 'page declares no data-phase or data-shot-states'

/** The note of a URL-state shot equal to a rest crop that already draws the state: live data sits there. */
export const AT_REST_NOTE = 'the rest frame already draws this state'

/** The `name` of a route's full-page shot: not a valid anchor name. */
export const PAGE_ANCHOR = '_page'

/** The `name` of a route's first-screen crop: what one sees before scrolling. Not a valid anchor name. */
export const FOLD_ANCHOR = '_fold'

/** The `name` of a route's failed `--film`: there is no shot of it, only the error. Not a valid anchor name. */
export const FILM_ANCHOR = '_film'

export type Scheme = (typeof SCHEMES)[number]
export type ShotState = (typeof STATES)[number]
/** A viewport's label: the manifest's `WxH` string. */
export type Viewport = string
export type ViewportSpec = { label: Viewport; width: number; height: number; mobile: boolean }

/** `1440x900` as a spec; null for anything else. Under 600 px wide is a phone: touch, no hover. */
export function parseViewport(text: string): ViewportSpec | null {
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(text.trim())
  if (!m) return null
  const [width, height] = [Number(m[1]), Number(m[2])]
  return { label: `${width}x${height}`, width, height, mobile: width < 600 }
}

export type Sides = { top: number; right: number; bottom: number; left: number }

/** What the in-page measurer returns for one anchor. */
export type Measurement = {
  box: { width: number; height: number }
  /** The anchor's top-left corner on the page (its rect plus the scroll), px to 0.01. Absent in metrics written before it. */
  at?: { left: number; top: number }
  padding: Sides
  gap: { row: number; column: number }
  /** px, or `'full'` for a radius that rounds the box completely (`50%`, `9999px`). */
  radius: number | 'full'
  borderWidth: number
  /** The text ladder: distinct font sizes of the component's own text, chart text and figure numerals not included. */
  fontSizes: number[]
  /** The figure ladder: distinct font sizes of the numerals the shipped figure slots draw (`data-basalt-figure`). Absent in metrics written before it. */
  figureSizes?: number[]
  /** Each nested surface; `parent` is the index of its nearest nested ancestor (null: it sits on the anchor). Absent in metrics written before the index. */
  nested: {
    path: string
    radius: number | 'full'
    padding: Sides
    parent?: number | null
    /** Its top-left corner lies on its parent's: an equal radius there is the same corner, not a missing step. */
    flush?: true
    /** A control (button, field, select): held to the radius scale, never stepped against its parent. */
    control?: true
    /** A phone frame's body or screen: a picture of hardware, held to no radius step and stepped against nothing. */
    device?: true
  }[]
  emptyRatio: number
  /** Controls under the hit floor, as `path WxH`. */
  small?: string[]
  /** Text boxes that cover each other, as `pathA × pathB`. */
  overlaps?: string[]
  /** Controls whose visible boxes cover each other, as `<path> "<name>" × <path> "<name>"`. Absent in metrics written before it. */
  controlOverlaps?: string[]
  /** Text a picture covers at the overlap's centre, as `<text path> under <picture path>`. Absent in metrics written before it. */
  coveredText?: string[]
  /** Text or a picture that runs out of its tile, as `<path> leaves <tile path> by <n> px <side>`. Absent in metrics written before it. */
  leavingTile?: string[]
  /** The innermost boxes that clip or ellipsize text on the x axis, as `<path> "<text>" by <n> px`. Absent in metrics written before it. */
  cutText?: string[]
  /** Grid tiles with 40% or more of their height (and over 60 px) empty, as `<path> <n>% of <h> px`. Absent in metrics written before it. */
  emptyTiles?: string[]
  /** Grids of two or more columns whose last row fills under 60% of their width. Absent in metrics written before it. */
  loneTiles?: string[]
  /** Table columns the plan hides on a table wide enough to be a table, as `<table label>: <column id>`. */
  hiddenColumns?: string[]
  /** Table columns no phone card shows: they sit in the detail without asking for `card: 'detail'`. */
  cardLeftColumns?: string[]
  /** Frames the rest shot draws in their empty phase (`data-phase="empty"`), as `<slot> <label>`: a stat cell showing its empty text over loaded data reads here. */
  emptyAtRest?: string[]
}

export type AnchorMetrics = Measurement & {
  route: string
  name: string
  scheme: Scheme
  viewport: Viewport
  /** The anchor's contact sheets (`png/…__sheet-<n>.png`), in order: together they hold every state × scheme × viewport. */
  sheets?: string[]
}

/** What the `keys` state read: the host it focused, the key its role takes, and the page after each press. */
export type KeyLog = {
  host: string
  key: 'ArrowRight' | 'ArrowLeft' | 'ArrowDown'
  presses: { live: string; focused: string }[]
}

export type ShotRecord = {
  route: string
  name: string
  scheme: Scheme
  viewport: Viewport
  state: ShotState
  file: string | null
  /** `absent`: not a defect (declared with `data-shot-absent`, replaced by the wrapper holding its `data-phase`, or unreachable here). */
  status: 'ok' | 'not-declared' | 'absent' | 'skipped' | 'error'
  note?: string
  /** A declared state whose crop is byte-identical to the ready crop: the page ignored `?shot-state`. Unset where rest already draws the state: `note` says so. */
  ignored?: true
  /** The `keys` state's presses: kept on a failed frame too, so the defect shows what was read before it. */
  keys?: KeyLog
}

/** The page-level reading of one route × scheme × viewport. */
export type PageMetrics = {
  route: string
  scheme: Scheme
  viewport: Viewport
  /** px the document is wider than the viewport. */
  overflowX: number
  /** Figures (`data-basalt-figure`) whose text an ellipsis cuts at rest. Absent: none, or metrics written before it. */
  cutFigures?: CutFigure[]
  /** The names of the subtrees `data-shot-exclude` took out of the measured checks. Absent: none. */
  excluded?: string[]
  /** The reasons of the `data-shot-short` boxes, filled for the empty-region rule only. Absent: none. */
  short?: string[]
  /** Read on a route that sells only. */
  words?: PageWords
  /** How much the page says, read at rest on an app's page. Absent: a site's page, or metrics written before it. */
  density?: PageDensity
}

/** One list's rows as a reader sees them: what they repeat and which names are cut. */
export type ListDensity = {
  /** The list's accessible name, else its `data-slot` or element. */
  list: string
  rows: number
  /** Each text of two or more words on two or more rows; times, figures and a place column are left out. */
  repeated: { text: string; rows: number }[]
  /** Rows whose name is cut. */
  cut: number
  /** The cut names that no hover gives in full or explains. */
  bare: string[]
  /** The first cut names. */
  names: string[]
}

export type PageDensity = {
  /** Every visible word inside main in the first window. */
  words: number
  lists: ListDensity[]
}

/** The words and pictures of a page that sells, as served. Areas in px², `textArea` the summed line boxes. */
export type PageWords = {
  /** Prose words; headings count apart. */
  page: number
  headingWords: number
  /** Prose words per 900 px window from the top, the windows not overlapping. */
  screens: number[]
  /** The fullest 900 px window, slid in steps of 100 px. */
  maxWindow: { top: number; words: number }
  /** One per anchor of the page. */
  sections: {
    anchor: string
    words: number
    headingWords: number
    height: number
    /** Font size of the anchor's first `h2`. */
    h2px: number | null
    pictureArea: number
    textArea: number
  }[]
  /** The outermost tagged pictures against the text; `ratio` is `area / textArea`. */
  picture: { area: number; textArea: number; ratio: number }
}

export type CutFigure = {
  /** The anchor holding the figure, else the page's. */
  anchor: string
  /** The accessible name of the nearest labelled ancestor (a stat cell's title); empty when none. */
  name: string
  /** The figure's full text. */
  text: string
}

/** The theme's resolved steps (px) for one scheme × viewport; a missing custom property is omitted. */
export type Scale = {
  /** The route the steps were read on; absent: they stand for every route. */
  route?: string
  scheme: Scheme
  viewport: Viewport
  spacing: Record<string, number>
  radius: Record<string, number>
  fontSizes: Record<string, number>
}

/** One `--film` frame: a viewport shot at a time of the load animations, or a pair at a scroll position. */
export type FilmFrame = {
  kind: 'time' | 'scroll'
  /** ms of the animations' clock, or the scroll position in px. */
  at: number
  /** Relative to the out dir. */
  file: string
  hash: string
  /** The second shot of a scroll position, 600 ms after the first. */
  fileB?: string
  hashB?: string
  /** The two shots of a scroll position differ: something moved on its own. */
  moved?: boolean
}

export type FilmAnimation = {
  name: string
  kind: 'css-animation' | 'css-transition' | 'other'
  delay: number
  /** ms; 0 for one a scroll position drives. */
  duration: number
}

/** The live window of a route: the first tagged picture on the first screen, shot at four times of the load, and the layout shifts with no input over the same five seconds. */
export type FilmLive = {
  /** The picture's tag and its id or `data-slot`; null when the first screen holds none. */
  picture: string | null
  /** The picture's box, shot at each time from the load (`at` in ms). */
  frames: { at: number; file: string; hash: string }[]
  /** Each layout shift with no recent input: when it started, its shift score and the element it moved. */
  jumps: { at: number; value: number; node: string }[]
}

/** A selling route filmed at 1440×900, light scheme, motion on. */
export type FilmRoute = {
  route: string
  frames: FilmFrame[]
  animations: FilmAnimation[]
  /** Distinct frames among the time frames: 1, nothing moved. */
  timeFramesDistinct: number
  /** Scroll positions (0 to 4) whose two shots differ. */
  scrollFramesMoved: number
  /** Scroll positions where a scroll- or view-timeline animation moved on from the one before. */
  scrollLinkedMoved: number
  /** The live window: a second load with animations running, shot on every film of this round. */
  live?: FilmLive
}

export type ShotMetrics = {
  version: 1
  generatedAt: string
  base: string
  routes: string[]
  viewports: Viewport[]
  schemes: Scheme[]
  states: ShotState[]
  /** `--profile app`: each manifest state drawn against another, by the routes that reach them. */
  pairs?: { name: string; route: string; from: string }[]
  scale: Scale[]
  /** `content`: a site's round, read by the content rubric (no type-size cap, no empty-region rule). Absent: the app rubric. */
  rubric?: 'content'
  /** The routes that sell (`--landing`, default `/` on a content round): the site reviewer reads their `_fold` crops first. */
  landing?: string[]
  /** Why `scale` is empty or partial; absent when it was read. */
  scaleError?: string
  anchors: AnchorMetrics[]
  pages?: PageMetrics[]
  /** The manifest's `words`: the number each route's first window may hold. A route it does not name holds WORD_BUDGET. */
  wordBudgets?: Record<string, number>
  /** `--film`: one entry per selling route. */
  film?: FilmRoute[]
  shots: ShotRecord[]
}

/** The two viewports `openContext` takes by name. */
export const VIEWPORT_SPECS = {
  desktop: { label: '1440x900', width: 1440, height: 900, mobile: false },
  mobile: { label: '390x844', width: 390, height: 844, mobile: true },
} satisfies Record<string, ViewportSpec>
