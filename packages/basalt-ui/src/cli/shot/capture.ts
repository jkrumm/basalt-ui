/** Per route × scheme × viewport: full-page shot, then every anchor through every state. */
import { createHash } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'

import { SHOT_FLAG } from '../../data/shot-state'
import { buildSheet, planSheets, SHEET_CELL_WIDTH, SHEET_WIDTH } from './board'
import { filmRoute } from './film'
import { finishMeasurement, measureAnchor } from './measure'
import type {
  Box,
  ContextOptions,
  PwBrowser,
  PwContext,
  PwLocator,
  PwPage,
  ShotOptions,
} from './playwright'
import { SEED_FLAG, seedScript } from './real-data'
import type { Pair } from './real-data'
import { stitch } from './stitch'
import { PICTURE, readDensityInPage, readWordsInPage } from './words'
import {
  ANCHOR_SLOTS,
  AT_REST_NOTE,
  FILM_ANCHOR,
  FOLD_ANCHOR,
  SITE_ANCHORS,
  NO_STATES_NOTE,
  PAGE_ANCHOR,
  SCHEMES,
  URL_STATES,
  VIEWPORT_SPECS,
} from './types'
import type {
  AnchorMetrics,
  CutFigure,
  FilmRoute,
  KeyLog,
  Measurement,
  PageMetrics,
  Scale,
  Scheme,
  ShotMetrics,
  ShotRecord,
  ShotState,
  ViewportSpec,
} from './types'

const NAV_TIMEOUT_MS = 30_000
/** Every Playwright wait on one anchor: a hidden or tall target costs this, not 30 s. */
const STEP_MS = 5_000
const SHOT_TIMEOUT_MS = 15_000
const SETTLE_MS = 60

/**
 * Where the pointer rests between crops: outside the viewport, so no anchor is hovered. (0, 0) is inside any anchor at the
 * page's top-left, and a headless shell that starts there reads a `(hover: hover)` rule into the `rest` crop.
 */
const PARK = { x: -1, y: -1 } as const
/** After a focus or an arrow press: a live region and a focus mark settle within this. */
const KEYS_MS = 250
/** Chromium refuses screenshots past ~16k px. */
const MAX_PX = 16_000
/**
 * A full-page shot taller than this is taken in bands and stitched: one shot rasters the whole page at once, which
 * costs hundreds of MB on a tall page, and a band costs only its own height.
 */
export const BAND_PX = 2000
/** A page navigates to `load`, then waits this long at most for its first anchor: data-driven anchors render after load. */
const ANCHOR_WAIT_MS = 3000
/** The pause between anchor reads, and the settle once the first one is there. */
const POLL_MS = 100
const LOAD_SETTLE_MS = 300
/** `--wait networkidle`: the longest a page is given to go idle. */
const IDLE_MS = 5000
/** In the page: no frame is still in its loading phase. */
const NOT_LOADING = '!document.querySelector(\'[data-phase="loading"]\')'
const FRAMES = 'new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))'

export type CaptureInput = {
  browser: PwBrowser
  base: string
  routes: readonly string[]
  viewports: readonly ViewportSpec[]
  states: readonly ShotState[]
  pngDir: string
  /** Seeded before any page script runs (values may be secrets: never logged or written). */
  localStorage?: readonly Pair[]
  /** Set on the context for the app origin before the first request (values may be secrets). */
  cookies?: readonly Pair[]
  /** Extra settle in ms after the page's anchors have rendered. */
  wait?: number
  /** Also wait for the network to go idle, up to `IDLE_MS`; a page with an open stream never does, and shoots anyway. */
  networkIdle?: boolean
  /**
   * A content site: anchor the page's article, sections and blocks without `data-shot`, and fall back to `main`.
   * `detect` asks each served page (`isSitePageInPage`).
   */
  site?: boolean | 'detect'
  /** Drains the proxied calls that failed since the last read (401/403, no answer). */
  apiProblems?: () => string[]
  /** Ends the proxy's answer cache: called before the film pass. */
  apiStopCaching?: () => void
  /** `--landing`'s routes (absent: `/` of a content round): walked before the full page, shot at both first screens. */
  landing?: readonly string[]
  /** `--film`: where the frames of each selling route go; absent, nothing is filmed. */
  filmDir?: string
  /** On a page with no anchor, tag each large card and table as one. */
  autoAnchors?: boolean
  /** The longest the first read of a page waits for an anchor to render (tests shorten it). */
  anchorWaitMs?: number
  /** The pause once the anchors are there, before they are read for good (default 300; tests shorten it). */
  settleMs?: number
  /** Replaces the in-page measurer (tests). */
  measure?: (anchor: PwLocator) => Promise<Measurement>
  log: (line: string) => void
}

type PageFacts = {
  anchors: string[]
  /** Anchor → its URL states: `data-shot-states`, else all three when a `data-phase` is on, in or above it. */
  states: Record<string, string[]>
  /** Anchor → the states it declares itself absent in (`data-shot-absent`). */
  absent: Record<string, string[]>
  /** Anchors whose URL states come only from a `data-phase` above them: that wrapper may draw a state in their place. */
  inherited?: string[]
  /** Anchor → the `data-phase` values it draws (on or in it, else of the wrapper above), when it draws any. */
  phases?: Record<string, string[]>
  /** Plain `card` slots past the sibling cap: no anchor, in the full-page shot only. */
  capped?: number
  content: string
  /** px the document is wider than the viewport. */
  overflowX: number
  /** Figures an ellipsis cuts, when there is one. */
  cut?: CutFigure[]
  /** The outermost `data-shot-exclude` subtrees, by name, when there is one. */
  excluded?: string[]
  /** The reasons of the `data-shot-short` boxes, when there is one. */
  short?: string[]
}

/** Everything one page visit shares. */
type Ctx = {
  page: PwPage
  input: CaptureInput
  route: string
  scheme: Scheme
  spec: ViewportSpec
  /** The viewport's current height: a tall anchor grows it for one shot. */
  height: number
  facts: PageFacts
  anchors: AnchorMetrics[]
  shots: ShotRecord[]
  measured: Set<string>
  /** What the data itself got wrong: a failed seed, a 401/403, no API answer. */
  problems: string[]
  /** The page was read as a content site's. */
  site?: boolean
}

type Outcome = Pick<ShotRecord, 'name' | 'state' | 'status'> &
  Partial<Pick<ShotRecord, 'note' | 'ignored'>> & { file?: string }

/** The anchor has no such target: recorded `not-declared`, not `error`. */
class NotDeclared extends Error {}
/** The anchor is not rendered at this viewport: recorded `absent` with the reason. */
class Absent extends Error {}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** `work`, rejected after `ms`: one hung Playwright call never spends the 30 s default. */
function within<T>(what: string, work: Promise<T>, ms = STEP_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms / 1000} s`)), ms)
  })
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

export const SAME_CONTENT_WARNING =
  '[shot] warning: every route rendered the same content — a lock screen or auth wall? see --api'

const hash = (data: string | Buffer): string =>
  createHash('sha1').update(data).digest('hex').slice(0, 6)
const slug = (text: string): string => text.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '')
const firstLine = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? ''
/** An error's message and its first stack frames on one line: what threw, and where. */
function stackLine(error: Error): string {
  const frames = (error.stack ?? '')
    .split('\n')
    .filter((line) => /^\s+at /.test(line))
    .slice(0, 3)
    .map((line) => line.trim().replace(/^at /, ''))
  return `${error.message.split('\n')[0]}${frames.length > 0 ? ` (${frames.join(' < ')})` : ''}`
}
/** A shot of the page itself, not of a component on it. */
const isPageShot = (name: string): boolean =>
  name === PAGE_ANCHOR || name === FOLD_ANCHOR || name === FILM_ANCHOR
const sel = (name: string): string => `[data-shot-anchor=${JSON.stringify(name)}]`
const anchorOf = (c: Ctx, name: string): PwLocator => c.page.locator(sel(name)).first()
const routeStem = (route: string): string => `${slug(route) || 'root'}-${hash(route)}`
const stem = (route: string, name: string): string =>
  `${routeStem(route)}__${slug(name)}-${hash(name)}`

/** `<route>-<hash>__<name>-<hash>__…`: the hash of the RAW text keeps `/a/b` and `/a-b` apart. */
export const fileName = (
  route: string,
  name: string,
  scheme: Scheme,
  viewport: string,
  state: ShotState,
): string => `${stem(route, name)}__${scheme}__${viewport}__${state}.png`

/** `<stem>__sheet-<part>.png`: an anchor's contact sheets, numbered from 1, beside its crops. */
export const sheetName = (route: string, name: string, part: number): string =>
  `${stem(route, name)}__sheet-${part}.png`

/** The state URL: the query goes before any `#fragment`. */
export function withParam(route: string, state: ShotState): string {
  const at = route.indexOf('#')
  const [path, fragment] = at < 0 ? [route, ''] : [route.slice(0, at), route.slice(at)]
  return `${path}${path.includes('?') ? '&' : '?'}shot-state=${state}${fragment}`
}

/** The union of `boxes` grown by `margin` and clamped to the viewport (`tall`: its live height); null when none of it is inside. */
export function unionClip(
  boxes: readonly Box[],
  margin: number,
  spec: Pick<ViewportSpec, 'width' | 'height'>,
  tall?: number,
): Box | null {
  const left = Math.max(0, Math.min(...boxes.map((b) => b.x)) - margin)
  const top = Math.max(0, Math.min(...boxes.map((b) => b.y)) - margin)
  const right = Math.min(spec.width, Math.max(...boxes.map((b) => b.x + b.width)) + margin)
  const bottom = Math.min(
    tall ?? spec.height,
    Math.max(...boxes.map((b) => b.y + b.height)) + margin,
  )
  return right <= left || bottom <= top
    ? null
    : { x: left, y: top, width: right - left, height: bottom - top }
}

const snap = (
  target: { screenshot(options: ShotOptions): Promise<unknown> },
  path: string,
  extra: { fullPage?: boolean; clip?: Box } = {},
): Promise<unknown> =>
  target.screenshot({
    path,
    animations: 'disabled',
    caret: 'hide',
    timeout: SHOT_TIMEOUT_MS,
    ...extra,
  })

/** A clip of `targets` against the live page height (it goes stale after a reflow); an empty one is retried once after a frame. */
export async function snapClip(c: Ctx, path: string, targets: readonly PwLocator[]): Promise<void> {
  for (let retry = true; ; retry = false) {
    const live = await c.page.evaluate<number>('window.innerHeight')
    const boxes = (await Promise.all(targets.map((t) => t.boundingBox()))).filter((b) => b !== null)
    const clip = boxes.length === targets.length && unionClip(boxes, 8, c.spec, live)
    if (clip) return void (await snap(c.page, path, { clip }))
    if (!retry) throw new Error('Clipped area is either empty or outside the resulting image')
    await c.page.evaluate(FRAMES)
  }
}

function record(c: Ctx, { name, state, status, file, note, ignored }: Outcome): void {
  const { route, scheme } = c
  const shot = { route, name, scheme, viewport: c.spec.label, state, file: file ?? null, status }
  c.shots.push({ ...shot, ...(note ? { note } : {}), ...(ignored ? { ignored } : {}) })
  if (status === 'error')
    c.input.log(`[shot] ${route} ${name} ${scheme}/${c.spec.label}/${state}: ${note}`)
}

/** Navigates to `load` (never network idle: an open stream never goes idle), with the fonts ready; `idle` adds a best-effort wait for the network. */
async function load(page: PwPage, url: string, idle = false): Promise<void> {
  await page.goto(url, { waitUntil: 'load' })
  if (idle) await page.waitForLoadState('networkidle', { timeout: IDLE_MS }).catch(() => undefined)
  await page.evaluate('document.fonts.ready.then(() => undefined)')
}

/**
 * Runs in the page, on a page with no anchor: tags each card and table over 120×60 px `auto-<heading slug>` (`auto-NN` when it has no heading, a numeric one or a repeated one), else each
 * `section`, `header` and `form`, and `main` only when none of those is there: `main` stretches to the
 * viewport, so on a short page it would score the space under the content as a void the page shot already shows.
 */
export function tagAutoAnchors(mainOnly = false): void {
  // A heading names its anchor, so a card absent in one state does not renumber the rest. A heading that repeats in the DOM, or a card with none, keeps its position.
  const slugOf = (el: Element): string =>
    (el.querySelector('h1, h2, h3, h4, h5, h6')?.textContent ?? '')
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  const tag = (selector: string): number => {
    const all = Array.from(document.querySelectorAll(selector)).filter(
      (el) => el.closest('[data-shot-exclude]') === null,
    )
    const slugs = all.map(slugOf)
    const count = new Map<string, number>()
    for (const slug of slugs) count.set(slug, (count.get(slug) ?? 0) + 1)
    let tagged = 0
    all.forEach((el, i) => {
      const { width, height } = el.getBoundingClientRect()
      if (width <= 120 || height <= 60) return
      const slug = slugs[i] ?? ''
      // A digits-only slug could equal a positional `auto-NN`, so it keeps its position too.
      const headed = slug !== '' && count.get(slug) === 1 && !/^\d+$/.test(slug)
      el.setAttribute(
        'data-shot',
        headed ? `auto-${slug}` : `auto-${String(i + 1).padStart(2, '0')}`,
      )
      tagged++
    })
    return tagged
  }
  // A site page with no article, section or block has its words in `main`: the header and nav are chrome, never its anchor.
  if (mainOnly) return void tag('main')
  if (tag('[data-slot="card"], table') === 0 && tag('section, header, form') === 0) tag('main')
}

/**
 * Runs in the page: names every anchor (`data-shot="<name>"`, else the outermost public slot as
 * `<slot>-<n>` in DOM order; an entry of `slots` in angle brackets is an element, named by its tag) with
 * `data-shot-anchor`, and reads what each declares. Of the plain cards of one `card-grid` (else of one
 * parent) only the first six are anchors: a catalogue repeats one shape hundreds of times. Every figure of
 * the page (`data-basalt-figure`), in an anchor or not, is read for an ellipsis that cuts it.
 */
export function readFactsInPage(slots: string[]): PageFacts {
  const words = (el: Element | null, attr: string): string[] =>
    (el?.getAttribute(attr) ?? '').split(/\s+/).filter(Boolean)
  const overlay = (slot: string): boolean => slot === 'peek' || slot.endsWith('-content')
  const tagged = (slot: string): boolean => slot.startsWith('<')
  const selector = (list: string[]): string[] =>
    list.map((s) => (tagged(s) ? s.slice(1, -1) : `[data-slot="${s}"]`))
  // An overlay is outermost among overlays only: the cards inside it stay anchors of their own.
  const nest = ['[data-shot]', ...selector(slots.filter((s) => !overlay(s)))].join(', ')
  const nestOverlay = selector(slots.filter(overlay)).join(', ')
  const all = [nest, nestOverlay].filter(Boolean).join(', ')
  const counts: Record<string, number> = {}
  const siblings = new Map<Element, number>()
  const inherited: string[] = []
  const phases: Record<string, string[]> = {}
  const facts: PageFacts = { anchors: [], states: {}, absent: {}, content: '', overflowX: 0 }
  for (const el of Array.from(document.querySelectorAll(all))) {
    if (el.closest('[data-shot-exclude]')) continue
    let name = el.getAttribute('data-shot')
    if (!name) {
      const declared = el.getAttribute('data-slot') ?? ''
      // A known slot names the anchor; else the element's tag, when `slots` lists it.
      const slot = slots.includes(declared) ? declared : `<${el.tagName.toLowerCase()}>`
      if (!slots.includes(slot)) continue
      const outer = overlay(slot) ? nestOverlay : nest
      if (el.parentElement?.closest(outer)) continue
      const group = slot === 'card' && (el.closest('[data-slot="card-grid"]') ?? el.parentElement)
      if (group) {
        const seen = siblings.get(group) ?? 0
        siblings.set(group, seen + 1)
        if (seen >= 6) {
          facts.capped = (facts.capped ?? 0) + 1
          continue
        }
      }
      // A DataTable's root is `table-root`; the anchor carries the name the help gives it.
      const base = slot === 'table-root' ? 'data-table' : tagged(slot) ? slot.slice(1, -1) : slot
      counts[base] = (counts[base] ?? 0) + 1
      name = `${base}-${counts[base]}`
    }
    if (facts.anchors.includes(name)) continue
    el.setAttribute('data-shot-anchor', name)
    facts.anchors.push(name)
    const own = el.closest('[data-shot-states]') ?? el.querySelector('[data-shot-states]')
    const above = el.closest('[data-phase]')
    const phased = above ?? el.querySelector('[data-phase]')
    facts.states[name] = own
      ? words(own, 'data-shot-states')
      : phased
        ? ['empty', 'loading', 'error']
        : []
    facts.absent[name] = words(el, 'data-shot-absent')
    // A wrapper's phase counts only where the anchor prints none: `ready` around an empty card is not the card's.
    const drawn = [el, ...Array.from(el.querySelectorAll('[data-phase]'))].flatMap((node) =>
      words(node, 'data-phase'),
    )
    const tags = drawn.length > 0 ? drawn : words(above, 'data-phase')
    if (tags.length > 0) phases[name] = tags
    // A frame that prints its phase below its root (a stat card) owns it, wrapped or not.
    if (!own && above && above !== el && !el.querySelector('[data-phase]')) inherited.push(name)
  }
  facts.inherited = inherited
  facts.phases = phases
  // A figure is the answer: unlike a title or a cell, it is never cut by design.
  const isCut = (el: Element): boolean => {
    if (el.clientWidth <= 1 || el.scrollWidth <= el.clientWidth) return false
    const style = getComputedStyle(el)
    return (
      style.textOverflow === 'ellipsis' &&
      style.overflowX !== 'visible' &&
      style.visibility !== 'hidden'
    )
  }
  const cut = Array.from(document.querySelectorAll('[data-basalt-figure]'))
    .filter(
      (figure) =>
        !figure.closest('[data-shot-exclude]') &&
        [figure, ...Array.from(figure.querySelectorAll('*'))].some(isCut),
    )
    .map((figure) => ({
      anchor: figure.closest('[data-shot-anchor]')?.getAttribute('data-shot-anchor') ?? '_page',
      name: (
        figure.closest('[aria-label]')?.getAttribute('aria-label') ??
        figure.closest('dd')?.previousElementSibling?.textContent ??
        ''
      ).trim(),
      text: (figure.textContent ?? '').trim(),
    }))
  if (cut.length > 0) facts.cut = cut
  const excluded = Array.from(document.querySelectorAll('[data-shot-exclude]'))
    .filter((el) => !el.parentElement?.closest('[data-shot-exclude]'))
    .map(
      (el) =>
        el.getAttribute('data-shot-exclude') ||
        el.getAttribute('aria-label') ||
        [el.tagName.toLowerCase(), el.classList.item(0)].filter(Boolean).join('.'),
    )
  if (excluded.length > 0) facts.excluded = excluded
  const short = Array.from(document.querySelectorAll('[data-shot-short]')).flatMap(
    (el) => el.getAttribute('data-shot-short')?.trim() || [],
  )
  if (short.length > 0) facts.short = short
  const root = document.documentElement
  facts.content = document.body ? document.body.innerText : ''
  facts.overflowX = Math.max(0, root.scrollWidth - root.clientWidth)
  return facts
}

/**
 * Runs in the page: whether it is a content site's, in a directory that holds a site beside an app. Only static
 * parts carry a `site-*` slot; `article-layout` is the app's `ArticleLayout` too, so it counts outside a `Page`
 * and a shell. Static HTML holds both at `load`.
 */
export function isSitePageInPage(): boolean {
  if (document.querySelector('[data-slot^="site-"]')) return true
  return (
    document.querySelector('[data-slot="article-layout"]') !== null &&
    document.querySelector('[data-slot="page"], [data-slot="shell-main"]') === null
  )
}

const addProblem = (c: Ctx, problem: string): void => {
  if (!c.problems.includes(problem)) c.problems.push(problem)
}

/** Moves the proxied calls that failed since the last read into this visit's problems. */
const collect = (c: Ctx): void => c.input.apiProblems?.().forEach((p) => addProblem(c, p))

/** One load of `url`: settle, auto-anchor a page that has none, read its facts, collect what is wrong with the data. */
async function visit(c: Ctx, url: string, ready?: string): Promise<PageFacts> {
  const { input, page } = c
  await load(page, url, input.networkIdle)
  await page.mouse.move(PARK.x, PARK.y)
  const site =
    input.site === 'detect'
      ? (await page.evaluate(isSitePageInPage, undefined)) === true
      : input.site === true
  c.site = site
  const slots = (site ? SITE_ANCHORS : ANCHOR_SLOTS) as string[]
  const read = (): Promise<PageFacts> => page.evaluate(readFactsInPage, slots)
  // Anchors of a data-driven page render after `load`: wait for the first, then let the page settle.
  let facts = await read()
  const until = Date.now() + (input.anchorWaitMs ?? ANCHOR_WAIT_MS)
  while (facts.anchors.length === 0 && Date.now() < until) {
    await sleep(POLL_MS)
    facts = await read()
  }
  // A forced empty waits on its query: the frame leaves `loading` once the data is there, so poll for that, bounded like the anchors.
  const readyBy = Date.now() + (input.anchorWaitMs ?? ANCHOR_WAIT_MS)
  while (ready && Date.now() < readyBy && (await page.evaluate<boolean>(ready)) === false)
    await sleep(POLL_MS)
  await sleep((input.settleMs ?? LOAD_SETTLE_MS) + (input.wait ?? 0))
  facts = await read()
  if ((input.autoAnchors || site) && facts.anchors.length === 0) {
    await page.evaluate(tagAutoAnchors, site)
    facts = await read()
  }
  collect(c)
  if (input.localStorage?.length) {
    const failed = await page.evaluate<unknown>(`globalThis.${SEED_FLAG} ?? ''`)
    if (failed === 'origin') {
      input.log(`[shot] ${c.route}: page left the app origin; not seeded`)
    } else if (typeof failed === 'string' && failed !== '') {
      addProblem(c, `localStorage seed failed (${failed})`)
      input.log(`[shot] ${c.route}: localStorage seed failed (${failed})`)
    }
  }
  return facts
}

/** Turns every good shot into an error carrying `note`. */
const spoil = (shots: readonly ShotRecord[], note: string): void => {
  for (const shot of shots) if (shot.status === 'ok') Object.assign(shot, { status: 'error', note })
}

/** When this visit's data is untrustworthy, every shot of it becomes an error carrying the problem. */
function flagProblems(c: Ctx): void {
  if (c.problems.length === 0) return
  const note = c.problems.join('; ')
  spoil(c.shots, note)
  if (!c.shots.some((s) => isPageShot(s.name) && s.state === 'rest'))
    record(c, { name: PAGE_ANCHOR, state: 'rest', status: 'error', note })
  c.input.log(`[shot] ${c.route} ${c.scheme}/${c.spec.label}: ${note}`)
}

/**
 * Runs in the page: why the anchor paints nothing (`display: none` on it or an ancestor, hidden,
 * zero size), or '' after scrolling it into view itself (Playwright's own wait cost 30 s on a hidden pane).
 */
export function revealInPage(el: Element): string {
  for (let node: Element | null = el; node; node = node.parentElement) {
    const where = node === el ? '' : ' on an ancestor'
    const style = getComputedStyle(node)
    if (style.display === 'none') return `display: none${where}`
    if (node.hasAttribute('hidden')) return `hidden attribute${where}`
    if (style.visibility === 'hidden' && node === el) return 'visibility: hidden'
  }
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return 'zero size'
  el.scrollIntoView({
    block: rect.height > window.innerHeight ? 'start' : 'center',
    inline: 'nearest',
    behavior: 'instant',
  })
  return ''
}

/**
 * Runs in the page: what covers the anchor's centre, or '' when nothing does. Only an open overlay counts (a dialog, a sheet
 * or a peek panel the anchor is not part of): Playwright's hover would wait out its timeout on the pointer it intercepts.
 */
export function coveredInPage(el: Element): string {
  const open = Array.from(
    document.querySelectorAll(
      '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="drawer-content"], [data-slot="peek"]',
    ),
  ).find((o) => o.getBoundingClientRect().width > 0)
  if (!open) return ''
  const covered = `covered by an open overlay (${open.getAttribute('data-slot') ?? 'overlay'})`
  // A modal makes the page behind inert: the point then hits an ancestor, above all once `hideChrome` hid the scrim.
  if (el.closest('[inert]')) return covered
  const rect = el.getBoundingClientRect()
  const x = Math.min(Math.max(rect.left + rect.width / 2, 0), window.innerWidth - 1)
  const y = Math.min(Math.max(rect.top + rect.height / 2, 0), window.innerHeight - 1)
  const hit = document.elementFromPoint(x, y)
  if (!hit || el.contains(hit) || hit.contains(el)) return ''
  return covered
}

/** Runs in the page: hides every fixed or sticky element that is not (in, around) the anchor or an open popup. */
export function hideChrome(name: string): void {
  const anchor = document.querySelector(`[data-shot-anchor=${JSON.stringify(name)}]`)
  const popup = '[role="tooltip"], [role="dialog"], [role="listbox"], [role="menu"]'
  const shown = (e: Element): boolean => e.getBoundingClientRect().width > 0
  for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
    const { position } = getComputedStyle(el)
    if (position !== 'fixed' && position !== 'sticky') continue
    if (anchor && (el.contains(anchor) || anchor.contains(el))) continue
    if ((el.matches(popup) && shown(el)) || Array.from(el.querySelectorAll(popup)).some(shown))
      continue
    el.setAttribute('data-shot-chrome', el.style.visibility)
    el.style.setProperty('visibility', 'hidden', 'important')
  }
}

/** Runs in the page: undoes `hideChrome`. */
export function showChrome(): void {
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-shot-chrome]'))) {
    const before = el.getAttribute('data-shot-chrome') ?? ''
    if (before) el.style.setProperty('visibility', before)
    else el.style.removeProperty('visibility')
    el.removeAttribute('data-shot-chrome')
  }
}

async function resize(c: Ctx, height: number): Promise<void> {
  await c.page.setViewportSize({ width: c.spec.width, height })
  c.height = height
  await c.page.evaluate(FRAMES)
}

/** Hides the shell's chrome and grows the viewport to hold an anchor taller than it; returns the undo. */
async function frame(c: Ctx, name: string): Promise<() => Promise<void>> {
  const undo = async (): Promise<void> => {
    await c.page.evaluate(showChrome, undefined)
    if (c.height !== c.spec.height) await resize(c, c.spec.height)
  }
  await c.page.evaluate(hideChrome, name)
  try {
    const anchor = anchorOf(c, name)
    if ((await within('locating the anchor', anchor.count())) === 0)
      throw new Error('anchor not found')
    const box = anchor.evaluate((el) => el.getBoundingClientRect().height)
    const height = Number(await within('measuring the anchor', box))
    if (height > c.spec.height) await resize(c, Math.min(MAX_PX, Math.ceil(height) + c.spec.height))
  } catch (error) {
    await undo()
    throw error
  }
  return undo
}

/** The states that need the pointer or the keyboard to reach the anchor. */
const INTERACTIVE: readonly ShotState[] = ['hover', 'focus', 'keys', 'tooltip']

/** Scrolls the anchor into view. Hidden is `absent` where hiding is expected (pointer, focus, a declared state), else a defect. */
async function reveal(c: Ctx, name: string, state: ShotState): Promise<void> {
  const verdict = await within('revealing the anchor', anchorOf(c, name).evaluate(revealInPage))
  if (typeof verdict === 'string' && verdict !== '') {
    const note = `not visible at this viewport: ${verdict}`
    const expected = INTERACTIVE.includes(state) || c.facts.absent[name]?.includes(state)
    throw expected ? new Absent(note) : new Error(note)
  }
  await sleep(SETTLE_MS)
  // The pointer, the keyboard and a URL-state reload never reach an anchor an open overlay sits on: absent, not a failed step.
  if (state !== 'rest') {
    const covered = await within('probing the anchor', anchorOf(c, name).evaluate(coveredInPage))
    if (typeof covered === 'string' && covered !== '') throw new Absent(covered)
  }
}

/** `read()` once two reads in a row agree: an animating card never shifts the clip. */
async function settled<T>(what: string, read: () => Promise<T>): Promise<T> {
  let last = await within(what, read())
  for (let i = 0; i < 10; i++) {
    await sleep(SETTLE_MS)
    const next = await within(what, read())
    const same = JSON.stringify(next) === JSON.stringify(last)
    last = next
    if (same) break
  }
  return last
}

/** Runs in the page: px the PAGE scrollport hides, which `fullPage` cannot see (the shell's `data-basalt-scrollport`, else the outermost auto/scroll box; a nested one never counts). */
export function hiddenScrollPx(): number {
  const hidden = (el: Element): number => Math.max(0, el.scrollHeight - el.clientHeight)
  const declared = document.querySelector('[data-basalt-scrollport]')
  if (declared !== null) return hidden(declared)
  const scrolls = (el: Element): boolean =>
    ['auto', 'scroll'].includes(getComputedStyle(el).overflowY)
  let extra = 0
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (el.clientHeight < window.innerHeight / 2 || !scrolls(el)) continue
    let nested = false
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement)
      if (scrolls(p)) nested = true
    if (!nested) extra = Math.max(extra, hidden(el))
  }
  return extra
}

/** Runs in the page: the size a `fullPage` screenshot takes, read as Playwright reads it. */
export function pageSize(): { width: number; height: number } {
  const roots = [document.body, document.documentElement]
  return {
    width: Math.max(...roots.flatMap((el) => [el.scrollWidth, el.offsetWidth, el.clientWidth])),
    height: Math.max(...roots.flatMap((el) => [el.scrollHeight, el.offsetHeight, el.clientHeight])),
  }
}

/** The whole page into `path`, band by band where it is taller than one. */
export async function snapPage(page: PwPage, path: string): Promise<void> {
  const { width, height } = await page.evaluate(pageSize, undefined)
  if (height <= BAND_PX) return void (await snap(page, path, { fullPage: true }))
  const bands: string[] = []
  try {
    for (let y = 0; y < height; y += BAND_PX) {
      const band = `${path}.band${bands.length}.png`
      bands.push(band)
      const clip = { x: 0, y, width, height: Math.min(BAND_PX, height - y) }
      await snap(page, band, { fullPage: true, clip })
    }
    await stitch(bands, path)
  } finally {
    for (const band of bands) rmSync(band, { force: true })
  }
}

async function fullPage(c: Ctx, path: string): Promise<void> {
  const extra = Number(await c.page.evaluate(hiddenScrollPx, undefined))
  if (extra > 0) await resize(c, Math.min(MAX_PX, c.spec.height + Math.ceil(extra)))
  try {
    await snapPage(c.page, path)
  } finally {
    if (extra > 0) await resize(c, c.spec.height)
  }
}

/** One capture, recorded. Metrics are taken after the FIRST successful capture of an anchor, whichever state. */
async function attempt(
  c: Ctx,
  name: string,
  state: ShotState,
  run: (path: string) => Promise<unknown>,
  note?: string,
): Promise<ShotRecord | undefined> {
  const file = fileName(c.route, name, c.scheme, c.spec.label, state)
  let unframe: (() => Promise<void>) | undefined
  try {
    if (!isPageShot(name)) {
      unframe = await frame(c, name)
      await reveal(c, name, state)
    }
    await run(join(c.input.pngDir, file))
  } catch (error) {
    const status =
      error instanceof NotDeclared ? 'not-declared' : error instanceof Absent ? 'absent' : 'error'
    record(c, { name, state, status, note: firstLine(error) })
    return undefined
  } finally {
    await unframe?.()
  }
  // The PNG is good: a measurement failure is recorded beside it, never instead of it.
  const notes = note ? [note] : []
  if (!isPageShot(name) && !c.measured.has(name)) {
    try {
      const measure = c.input.measure ?? ((a) => a.evaluate(measureAnchor).then(finishMeasurement))
      const m = await measure(anchorOf(c, name))
      c.anchors.push({ route: c.route, name, scheme: c.scheme, viewport: c.spec.label, ...m })
      c.measured.add(name)
    } catch (error) {
      notes.push(`metrics unavailable: ${firstLine(error)}`)
    }
  }
  record(c, {
    name,
    state,
    status: 'ok',
    file: `png/${file}`,
    ...(notes.length ? { note: notes.join('; ') } : {}),
  })
  return c.shots.at(-1)
}

const TOOLTIPS = '[role="tooltip"]:visible'

/** Hover or tooltip crop: the anchor and the readout the pointer opened, in one clip. */
async function pointerCrop(c: Ctx, name: string, state: ShotState, path: string): Promise<void> {
  const anchor = anchorOf(c, name)
  const marked = c.page.locator(`${sel(name)} [data-shot-tooltip]`).first()
  if (state === 'tooltip' && (await marked.count()) === 0)
    throw new NotDeclared('no [data-shot-tooltip] in the anchor')
  // Off the previous anchor first, so a crop never holds a tooltip left over from it.
  await c.page.mouse.move(PARK.x, PARK.y)
  for (let i = 0; i < 16 && (await c.page.locator(TOOLTIPS).count()) > 0; i++)
    await sleep(SETTLE_MS)
  await (state === 'tooltip' ? marked : anchor).hover({ timeout: STEP_MS })
  const tip = c.page.locator(TOOLTIPS).last()
  const wait = { state: 'visible', timeout: state === 'tooltip' ? 3_000 : 250 } as const
  const shown = await tip.waitFor(wait).then(
    () => true,
    () => false,
  )
  if (state === 'tooltip' && !shown) throw new Error('no visible [role="tooltip"] after hover')
  await settled('measuring the anchor', () => anchor.boundingBox())
  if (shown) await snapClip(c, path, [anchor, tip])
  else await snap(anchor, path)
}

/** The Tab presses a walk allows beyond one per focusable element: tab order is not document order (positive tabindex, radio groups). */
const TAB_SLACK = 8
/** The floor of the Tab budget, for a page whose focusables cannot be counted. */
const TAB_FLOOR = 80

/** Tab from the document top until `:focus-visible` lands inside the anchor, then crop it with any tooltip it opened. The budget is one press per focusable on the page, so a long shell nav ahead of the anchor never exhausts it. */
async function focusCrop(c: Ctx, name: string, path: string): Promise<void> {
  const anchor = anchorOf(c, name)
  const reachable =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex^="-"])'
  const target = (el: Element, selector: string): boolean =>
    [el, ...Array.from(el.querySelectorAll(selector))].some(
      (e) =>
        e.matches(selector) &&
        !e.matches(':disabled') &&
        e.checkVisibility() &&
        e.closest('[inert], [aria-hidden="true"]') === null,
    )
  if (!(await anchor.evaluate(target, reachable))) throw new NotDeclared('no focus target')
  await c.page.evaluate('document.activeElement?.blur(); window.scrollTo(0, 0)')
  const focusables = await c.page.evaluate<number>(
    `document.querySelectorAll(${JSON.stringify(reachable)}).length`,
  )
  const budget = Math.max(TAB_FLOOR, (typeof focusables === 'number' ? focusables : 0) + TAB_SLACK)
  const landed = `(() => { const a = document.activeElement; return a != null && a.matches(':focus-visible') && a.closest(${JSON.stringify(sel(name))}) != null })()`
  for (let i = 0; !(await c.page.evaluate<boolean>(landed)); i++) {
    if (i === budget)
      throw new Error(`:focus-visible never reached the anchor in ${budget} Tab presses`)
    await c.page.keyboard.press('Tab')
  }
  // Focus scrolls the nearest scrollport on its own terms: put the anchor back where the clip is taken.
  await within('re-centring the anchor', anchor.evaluate(revealInPage))
  await settled('measuring the anchor', () => anchor.boundingBox())
  const tip = c.page.locator(TOOLTIPS).last()
  await snapClip(c, path, (await tip.count()) > 0 ? [anchor, tip] : [anchor])
  await c.page.evaluate('document.activeElement?.blur()')
}

/** Runs in the page: focuses the anchor's first visible focus host and names it with the key its role takes; null when it holds none. */
export function focusKeysHost(el: Element): { host: string; key: KeyLog['key'] } | null {
  // Inline (serialised into the page). A host marks itself; the engine's root carries the ts-chart class in every pack.
  const chartHost = '[data-chart-role], .ts-chart'
  const rowHost =
    'tr[tabindex="0"], [role="row"][tabindex="0"], [role="grid"][tabindex="0"], [role="treegrid"][tabindex="0"], [role="treeitem"][tabindex="0"], [role="listbox"][tabindex="0"], [role="list"][tabindex="0"]'
  const visible = (e: Element): boolean =>
    e.checkVisibility() && e.closest('[inert], [aria-hidden="true"]') === null
  // A host the page will not focus (hidden, or inert in an idle box) is no tab stop: the keys state claims none of it,
  // and the search moves on to the next candidate.
  const landed = (e: Element): boolean => {
    if (!visible(e)) return false
    if (e instanceof HTMLElement || e instanceof SVGElement) e.focus()
    return document.activeElement === e
  }
  const within = (css: string): Element | undefined =>
    [el, ...Array.from(el.querySelectorAll(css))].filter((e) => e.matches(css)).find(landed)
  const chart = within(chartHost)
  const row = chart ? undefined : within(rowHost)
  const host = chart ?? row
  if (!(host instanceof HTMLElement || host instanceof SVGElement)) return null
  const role = host.getAttribute('role') ?? host.getAttribute('aria-roledescription')
  const label = host.getAttribute('aria-label') ?? ''
  const tag = host.tagName.toLowerCase()
  // A sparkline or mini bars rest on their latest point: stepping back is the move that answers.
  const resting = host.matches('[data-slot="sparkline"], [data-slot="mini-bars"]')
  return {
    host: `${tag}${role ? `[${role}]` : ''} "${label.slice(0, 60)}"`,
    key: !chart ? 'ArrowDown' : resting ? 'ArrowLeft' : 'ArrowRight',
  }
}

/** Runs in the page: the `aria-live` text and the focused element, as the keyboard frame records them. */
export function readKeysInPage(): { live: string; focused: string } {
  const live = Array.from(document.querySelectorAll('[aria-live]'))
    .map((n) => n.textContent?.trim() ?? '')
    .filter(Boolean)
    .join(' | ')
    .slice(0, 240)
  const el = document.activeElement
  if (!el || el === document.body) return { live, focused: 'body' }
  const text = (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim()
  const role = el.getAttribute('role') ?? el.getAttribute('aria-roledescription')
  return {
    live,
    focused: `${el.tagName.toLowerCase()}${role ? `[${role}]` : ''} "${text.slice(0, 60)}"`,
  }
}

/**
 * Focus the anchor's host, press the arrow key its role takes twice and crop the anchor after the
 * second press, logging the live text and the focused element after each. A page error during the
 * presses (or focus lost to `body`) is thrown by name: never a frame of the error screen.
 */
async function keysCrop(c: Ctx, name: string, path: string, log: KeyLog[]): Promise<void> {
  const anchor = anchorOf(c, name)
  const errors: string[] = []
  const onError = (error: Error): void => void errors.push(firstLine(error))
  c.page.on('pageerror', onError)
  try {
    await c.page.evaluate('document.activeElement?.blur()')
    const found = await anchor.evaluate(focusKeysHost)
    if (!found) throw new NotDeclared('no one-tab-stop focus host in the anchor')
    const keys: KeyLog = { ...found, presses: [] }
    log.push(keys)
    const defect = (when: string): void => {
      if (errors.length > 0) throw new Error(`page error ${when}: ${errors.join('; ')}`)
    }
    await sleep(KEYS_MS)
    defect('on focus')
    for (const n of [1, 2]) {
      await c.page.keyboard.press(keys.key)
      await sleep(KEYS_MS)
      keys.presses.push(await c.page.evaluate(readKeysInPage, undefined))
      defect(`after ${keys.key} press ${n}`)
      if (keys.presses.at(-1)?.focused === 'body')
        throw new Error(`focus left the host: ${keys.key} press ${n} left it on body`)
    }
    await c.page.evaluate(FRAMES)
    defect('while settling')
    await within('re-centring the anchor', anchor.evaluate(revealInPage))
    await settled('measuring the anchor', () => anchor.boundingBox())
    const tip = c.page.locator(TOOLTIPS).last()
    await snapClip(c, path, (await tip.count()) > 0 ? [anchor, tip] : [anchor])
  } finally {
    c.page.off('pageerror', onError)
    await c.page.evaluate('document.activeElement?.blur()').catch(() => undefined)
  }
}

async function captureAnchor(c: Ctx, name: string, state: ShotState): Promise<void> {
  if (c.spec.mobile && (state === 'hover' || state === 'tooltip')) {
    record(c, { name, state, status: 'skipped', note: 'touch viewport' })
    return
  }
  const keyLogs: KeyLog[] = []
  await attempt(c, name, state, (path) =>
    state === 'focus'
      ? focusCrop(c, name, path)
      : state === 'keys'
        ? keysCrop(c, name, path, keyLogs)
        : state === 'rest'
          ? snap(anchorOf(c, name), path)
          : pointerCrop(c, name, state, path),
  )
  const shot = c.shots.at(-1)
  if (state === 'keys' && keyLogs[0] && shot?.name === name && shot.state === 'keys')
    shot.keys = keyLogs[0]
  // A page that threw is an error screen now: the next anchor and state need the page back.
  if (state === 'keys' && shot?.status === 'error' && shot.note?.startsWith('page error'))
    await visit(c, c.input.base + c.route).catch(() => undefined)
  await c.page.mouse.move(PARK.x, PARK.y)
}

const digest = (dir: string, file: string): string | null => {
  try {
    return createHash('sha1')
      .update(readFileSync(join(dir, basename(file))))
      .digest('hex')
  } catch {
    return null
  }
}

const REPLACED_NOTE = 'replaced by the wrapper that holds its data-phase'
const NOT_DRAWN_NOTE = 'not drawn when empty'

/** `empty`/`loading`/`error`: reload with `shot-state=<state>` once an anchor declares it and crop each that does; a crop identical to its ready crop is `ignored`, unless the ready crop already draws that state. */
async function captureUrlState(c: Ctx, state: ShotState): Promise<void> {
  const rest = c.facts
  const declaring = rest.anchors.filter((n) => rest.states[n]?.includes(state))
  const skip = (name: string, note: string): void =>
    record(c, { name, state, status: 'not-declared', note })
  if (declaring.length === 0) {
    const any = rest.anchors.some((n) => (rest.states[n]?.length ?? 0) > 0)
    for (const name of rest.anchors)
      skip(name, any ? 'anchor does not declare this state' : NO_STATES_NOTE)
    return
  }
  let here: PageFacts
  // An uncaught error under the forced state is the page's own defect: it is named with the state and its stack.
  const thrown: string[] = []
  const onError = (error: Error): void => {
    thrown.push(`page error under ?shot-state=${state}: ${stackLine(error)}`)
  }
  c.page.on('pageerror', onError)
  try {
    here = await visit(
      c,
      c.input.base + withParam(c.route, state),
      state === 'empty' ? NOT_LOADING : undefined,
    )
  } catch (error) {
    for (const name of rest.anchors)
      record(c, { name, state, status: 'error', note: `load failed: ${firstLine(error)}` })
    return
  } finally {
    c.page.off('pageerror', onError)
  }
  if (thrown[0]) {
    // The page threw under this state: every anchor of it is a named defect, whether or not it still drew.
    for (const name of new Set([...rest.anchors, ...here.anchors]))
      record(c, { name, state, status: 'error', note: thrown[0] })
    c.facts = rest
    return
  }
  c.facts = here
  // A card drawn only with data: the page still draws other anchors, so the empty state itself rendered.
  const hides = state === 'empty' && rest.anchors.some((n) => here.anchors.includes(n))
  for (const name of new Set([...rest.anchors, ...here.anchors])) {
    const inRest = rest.anchors.includes(name)
    if (inRest && !declaring.includes(name)) {
      skip(name, 'anchor does not declare this state')
    } else if (!here.anchors.includes(name)) {
      // The declaration lives on the element, which is gone in this state: it is read from the rest render.
      const gone = rest.absent[name]?.includes(state)
        ? { status: 'absent', note: 'declared absent in this state' }
        : rest.inherited?.includes(name)
          ? { status: 'absent', note: REPLACED_NOTE }
          : hides
            ? { status: 'skipped', note: NOT_DRAWN_NOTE }
            : { status: 'error', note: 'anchor absent in this state' }
      record(c, { name, state, ...gone } as Outcome)
    } else {
      const note = inRest ? undefined : 'anchor only present in this state'
      const shot = await attempt(c, name, state, (path) => snap(anchorOf(c, name), path), note)
      const ready = c.shots.find((s) => s.name === name && s.state === 'rest' && s.status === 'ok')
      if (shot?.file && ready?.file) {
        const [a, b] = [digest(c.input.pngDir, ready.file), digest(c.input.pngDir, shot.file)]
        // Live data already in the state draws the same crop however the page reads `shot-state`.
        const tags = rest.phases?.[name]
        if (a !== null && a === b) {
          if (tags?.every((tag) => tag === state))
            shot.note = [shot.note, AT_REST_NOTE].filter(Boolean).join('; ')
          else shot.ignored = true
        }
      }
    }
  }
  // What stands there instead (a wrapper's state, or nothing) is in no anchor's crop: the full page is its frame.
  if (
    c.shots.some((s) => s.state === state && [REPLACED_NOTE, NOT_DRAWN_NOTE].includes(s.note ?? ''))
  )
    await attempt(c, PAGE_ANCHOR, state, (path) => fullPage(c, path))
  c.facts = rest
}

type Steps = Pick<Scale, 'spacing' | 'radius' | 'fontSizes'>

/**
 * Runs in the page: the theme's steps in px. Spacing is Tailwind's `--spacing` unit times the
 * ladder; radius and font size are every `--basalt-*`, `--radius-*` and `--text-*` custom property a
 * style rule declares, resolved through a probe's `width` so `calc()` and `rem` read as the page does.
 */
export function readScaleInPage(): Steps {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:absolute;visibility:hidden'
  document.body.append(probe)
  const root = getComputedStyle(document.documentElement)
  const px = (width: string): number | undefined => {
    probe.style.width = ''
    probe.style.width = width
    const value = parseFloat(getComputedStyle(probe).width)
    return Number.isFinite(value) ? Math.round(value * 100) / 100 : undefined
  }
  const out: Steps = { spacing: {}, radius: {}, fontSizes: {} }
  const kinds: [RegExp, keyof Steps][] = [
    [/^--basalt-space-/, 'spacing'],
    [/^--(basalt-)?radius-/, 'radius'],
    [/^--(basalt-)?text-/, 'fontSizes'],
  ]
  const declared = new Map<string, string>()
  const walk = (rules: CSSRuleList): void => {
    for (const rule of Array.from(rules)) {
      if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules)
      const style = (rule as CSSStyleRule).style
      for (const name of style ? Array.from(style) : [])
        if (kinds.some(([re]) => re.test(name)) && !/-lh$|line-height/.test(name))
          declared.set(name, style.getPropertyValue(name).trim())
    }
  }
  try {
    const unit = root.getPropertyValue('--spacing').trim() ? px('var(--spacing)') : undefined
    const ladder = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, ...Array.from({ length: 21 }, (_, i) => i + 4)]
    for (const k of ladder) if (unit) out.spacing[String(k)] = Math.round(unit * k * 100) / 100
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        walk(sheet.cssRules)
      } catch {
        // A cross-origin stylesheet's rules throw SecurityError: its tokens are not ours to read.
      }
    }
    for (const [name, value] of declared) {
      // A token set on the root resolves through the cascade; a component-scoped one only by its text.
      const resolved = root.getPropertyValue(name).trim() ? px(`var(${name})`) : px(value)
      const kind = kinds.find(([re]) => re.test(name))?.[1]
      if (resolved && kind) out[kind][name.replace(/^--/, '')] = resolved
    }
    return out
  } finally {
    probe.remove()
  }
}

type PageRun = {
  c: Ctx
  /** The phone's first screen, taken from this load; it is listed where the fold loop lists the others. */
  fold?: ShotRecord[]
  content?: string
  page?: PageMetrics
  scale?: Steps
  scaleError?: string
}

type Visit = Pick<Ctx, 'page' | 'input' | 'route' | 'scheme' | 'spec'>

/** One route opened at `spec`; `loaded` false: the failure is recorded as the `name` shot. */
async function open(args: Visit, name: string): Promise<{ c: Ctx; loaded: boolean }> {
  const empty: PageFacts = { anchors: [], states: {}, absent: {}, content: '', overflowX: 0 }
  const c: Ctx = {
    ...args,
    height: args.spec.height,
    facts: empty,
    anchors: [],
    shots: [],
    measured: new Set(),
    problems: [],
  }
  c.input.apiProblems?.() // calls still in flight from an earlier route are not this page's
  try {
    c.facts = await visit(c, c.input.base + c.route)
    return { c, loaded: true }
  } catch (error) {
    const note = `load failed: ${firstLine(error)}`
    record(c, { name, state: 'rest', status: 'error', note })
    return { c, loaded: false }
  }
}

/** The first screen, uncut and unscrolled, in a viewport of exactly the fold's size. */
async function captureFold(args: Visit): Promise<ShotRecord[]> {
  const { c, loaded } = await open(args, FOLD_ANCHOR)
  if (!loaded) return c.shots
  await attempt(c, FOLD_ANCHOR, 'rest', (path) => snap(c.page, path))
  collect(c)
  flagProblems(c)
  return c.shots
}

/** A round's own viewport at the phone's first-screen size: its page load serves the `_fold` too. */
const isPhoneFold = (spec: ViewportSpec): boolean => spec.label === VIEWPORT_SPECS.mobile.label

/** A route that sells: named by `--landing`, else `/` where the page reads as a content site's. */
const sells = (input: CaptureInput, route: string, content: boolean): boolean =>
  input.landing ? input.landing.includes(route) : content && route === '/'

/** The first screen a viewport stands for: 1440×900, or 390×844 on a phone, whatever the round's own sizes. */
const foldSpecs = (viewports: readonly ViewportSpec[]): ViewportSpec[] => [
  ...new Set(viewports.map((v) => (v.mobile ? VIEWPORT_SPECS.mobile : VIEWPORT_SPECS.desktop))),
]

async function capturePage(args: Visit): Promise<PageRun> {
  const { c, loaded } = await open(args, PAGE_ANCHOR)
  const { input, route, scheme, spec } = c
  const out: PageRun = { c }
  const takesFold = input.states.includes('rest') && isPhoneFold(spec)
  if (!loaded) {
    // One load stood for both: the page's failure is the first screen's too.
    if (takesFold) out.fold = c.shots.map((s) => ({ ...s, name: FOLD_ANCHOR }))
    return out
  }
  if (takesFold) {
    // Right after the load, before anything scrolls or probes the page.
    await attempt(c, FOLD_ANCHOR, 'rest', (path) => snap(c.page, path))
    collect(c)
    out.fold = c.shots.splice(0)
    if (c.problems.length > 0) spoil(out.fold, c.problems.join('; '))
  }
  if (c.facts.content) out.content = hash(c.facts.content)
  const { overflowX, cut, excluded, short } = c.facts
  out.page = {
    route,
    scheme,
    viewport: spec.label,
    overflowX,
    ...(cut && { cutFigures: cut }),
    ...(excluded && { excluded }),
    ...(short && { short }),
  }
  try {
    out.scale = await c.page.evaluate(readScaleInPage, undefined)
  } catch (error) {
    out.scaleError = firstLine(error)
  }
  const usable = c.facts.anchors.filter((n) => slug(n) !== '' && !isPageShot(n))
  c.facts.anchors = usable
  if (sells(input, route, c.site === true))
    out.page.words = await c.page.evaluate(readWordsInPage, { anchors: usable, picture: PICTURE })
  if (c.site !== true) out.page.density = await c.page.evaluate(readDensityInPage, undefined)
  const first = scheme === 'light' && spec === input.viewports[0]
  if (input.site === 'detect' && first)
    input.log(
      `[shot] ${route}: ${c.site ? 'site' : 'app'} page (the roots here hold both): ${c.site ? 'content' : 'app'} anchors`,
    )
  if (usable.length === 0 && first) input.log(`[shot] no anchors on ${route}`)
  if (c.facts.capped && first)
    input.log(
      `[shot] ${route}: ${c.facts.capped} more sibling cards are not cropped (six per grid); the full-page shot holds them`,
    )
  if (input.states.includes('rest')) {
    if (sells(input, route, c.site === true)) await c.page.evaluate(walkPageInPage, undefined)
    await attempt(c, PAGE_ANCHOR, 'rest', (path) => fullPage(c, path))
  }
  flagProblems(c)
  for (const name of usable) {
    for (const state of ['rest', 'hover', 'focus', 'keys', 'tooltip'] as const) {
      if (!input.states.includes(state)) continue
      await captureAnchor(c, name, state)
      collect(c)
    }
  }
  for (const state of URL_STATES) {
    if (!input.states.includes(state)) continue
    await captureUrlState(c, state)
    collect(c)
  }
  // After every state, so the order never matters: a name no rest read held is absent at rest.
  const atRest = new Set(c.shots.filter((s) => s.state === 'rest').map((s) => s.name))
  for (const name of new Set(c.shots.map((s) => s.name)))
    if (input.states.includes('rest') && !atRest.has(name) && !usable.includes(name))
      record(c, { name, state: 'rest', status: 'absent', note: 'not rendered at rest' })
  flagProblems(c)
  return out
}

/** Runs in the page: walks it to the bottom and back, so lazy pictures and scroll reveals are in the full-page shot. */
export async function walkPageInPage(): Promise<void> {
  const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))
  const step = window.innerHeight
  for (let top = 0; top < document.documentElement.scrollHeight && top < 40 * step; top += step) {
    window.scrollTo({ top, behavior: 'instant' })
    await pause(100)
  }
  window.scrollTo({ top: 0, behavior: 'instant' })
  await pause(300)
}

/** A fresh context for one scheme × viewport: the scheme is set on the context AND seeded (`data-theme`, the stored choice) before load, and the page is marked as a shot so `shotState` obeys `?shot-state`. */
export async function openContext<C extends PwContext>(
  browser: PwBrowser<C>,
  scheme: Scheme,
  viewport: ViewportSpec | keyof typeof VIEWPORT_SPECS,
  seeded: readonly Pair[] = [],
  origin = '',
  cookies: readonly Pair[] = [],
  reducedMotion: ContextOptions['reducedMotion'] = 'reduce',
): Promise<C> {
  const spec = typeof viewport === 'string' ? VIEWPORT_SPECS[viewport] : viewport
  const context = await browser.newContext({
    viewport: { width: spec.width, height: spec.height },
    deviceScaleFactor: 1,
    isMobile: spec.mobile,
    hasTouch: spec.mobile,
    colorScheme: scheme,
    reducedMotion,
  })
  await context.addInitScript(
    `window.${SHOT_FLAG}=true;try{localStorage.setItem('basalt:scheme','${scheme}');document.documentElement.setAttribute('data-theme','${scheme}')}catch{}`,
  )
  if (seeded.length > 0) await context.addInitScript(seedScript(seeded, origin))
  if (cookies.length > 0 && origin)
    await context.addCookies(cookies.map(([name, value]) => ({ name, value, url: origin })))
  return context
}

/** A crop inlined for a sheet, with the height it takes there (from the PNG's own header). */
function sheetCrop(path: string): { uri: string; height: number } {
  const png = readFileSync(path)
  const [width, height] = png.length < 24 ? [0, 0] : [png.readUInt32BE(16), png.readUInt32BE(20)]
  return {
    uri: `data:image/png;base64,${png.toString('base64')}`,
    height: width === 0 ? 0 : height * Math.min(1, SHEET_CELL_WIDTH / width),
  }
}

/** One screenshot of one sheet, in a context of its own: a reused page keeps the last sheet's memory. */
async function writeSheet(browser: PwBrowser, html: string, path: string): Promise<void> {
  const context = await browser.newContext({
    viewport: { width: SHEET_WIDTH, height: 1000 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.setContent(html, { waitUntil: 'load' })
    await snapPage(page, path)
  } finally {
    await context.close().catch(() => undefined)
  }
}

/** The contact sheets of every anchor (every state × scheme × viewport) rendered from the crops on disk; an anchor with a failed one is logged and lists none, so the reviewer treats it as unverified. */
async function writeSheets(
  input: CaptureInput,
  out: Pick<ShotMetrics, 'anchors' | 'shots'>,
): Promise<void> {
  const targets = new Map<string, { route: string; name: string }>()
  for (const { route, name } of out.shots)
    if (!isPageShot(name)) targets.set(`${route}\0${name}`, { route, name })
  const viewports = input.viewports.map((v) => v.label)
  for (const { route, name } of targets.values()) {
    try {
      // The tallest image per state and viewport: a sheet's row holds both schemes.
      const rows = new Map<string, number>()
      const shots = out.shots
        .filter((s) => s.route === route && s.name === name)
        .map((s) => {
          if (s.status !== 'ok' || !s.file) return s
          const crop = sheetCrop(join(input.pngDir, basename(s.file)))
          const row = `${s.state}\0${s.viewport}`
          rows.set(row, Math.max(rows.get(row) ?? 0, crop.height))
          return { ...s, file: crop.uri }
        })
      const parts = planSheets(
        input.states,
        viewports,
        (state, viewport) => rows.get(`${state}\0${viewport}`) ?? 0,
      )
      const sheets: string[] = []
      for (const [index, part] of parts.entries()) {
        const file = sheetName(route, name, index + 1)
        const html = buildSheet(route, name, { ...part, shots })
        await writeSheet(input.browser, html, join(input.pngDir, file))
        sheets.push(`png/${file}`)
      }
      for (const a of out.anchors) if (a.route === route && a.name === name) a.sheets = sheets
    } catch (error) {
      input.log(`[shot] ${route} ${name}: sheet not written: ${firstLine(error)}`)
    }
  }
}

export async function capture(
  input: CaptureInput,
): Promise<
  Pick<
    ShotMetrics,
    'anchors' | 'shots' | 'scale' | 'pages' | 'scaleError' | 'rubric' | 'landing' | 'film'
  >
> {
  const out = {
    anchors: [] as AnchorMetrics[],
    shots: [] as ShotRecord[],
    scale: [] as Scale[],
    pages: [] as PageMetrics[],
    scaleError: undefined as string | undefined,
  }
  const contents = new Map<string, string>()
  /** Whether each loaded page was read as a site's: a `detect` round takes the content rubric only when all were. */
  const sites = new Set<boolean>()
  /** The routes that sell, as the loaded pages read: metrics.json and the first screens follow this one list. */
  const selling = new Set<string>()
  const origin = new URL(input.base).origin
  /** Runs `work` on the one page of a fresh context for this scheme × viewport. */
  const inContext = async (
    scheme: Scheme,
    spec: ViewportSpec,
    work: (page: PwPage) => Promise<void>,
    motion?: ContextOptions['reducedMotion'],
  ): Promise<void> => {
    input.apiProblems?.() // a new context starts with a clean queue
    const { browser, localStorage, cookies } = input
    const context = await openContext(browser, scheme, spec, localStorage, origin, cookies, motion)
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(NAV_TIMEOUT_MS)
      await work(page)
    } finally {
      await context.close().catch(() => undefined)
    }
  }
  for (const scheme of SCHEMES) {
    /** The first screens the page loads of this scheme already took. */
    const phoneFolds: ShotRecord[] = []
    for (const spec of input.viewports)
      await inContext(scheme, spec, async (page) => {
        for (const route of input.routes) {
          const done = await capturePage({ page, input, route, scheme, spec })
          if (done.scale) out.scale.push({ route, scheme, viewport: spec.label, ...done.scale })
          if (sells(input, route, done.c.site === true)) selling.add(route)
          if (done.content && !contents.has(route)) contents.set(route, done.content)
          out.scaleError ??= done.scaleError
          if (done.page) {
            out.pages.push(done.page)
            sites.add(done.c.site === true)
          }
          out.anchors.push(...done.c.anchors)
          out.shots.push(...done.c.shots)
          phoneFolds.push(...(done.fold ?? []))
        }
      })
    if (!input.states.includes('rest')) continue
    const declared = foldSpecs(input.viewports)
    // A page that sells is scored on both first screens, whatever the round declares.
    for (const spec of [VIEWPORT_SPECS.desktop, VIEWPORT_SPECS.mobile]) {
      const routes = input.routes.filter((route) => declared.includes(spec) || selling.has(route))
      if (routes.length === 0) continue
      if (isPhoneFold(spec) && input.viewports.some(isPhoneFold)) {
        out.shots.push(...phoneFolds)
        continue
      }
      await inContext(scheme, spec, async (page) => {
        for (const route of routes)
          out.shots.push(...(await captureFold({ page, input, route, scheme, spec })))
      })
    }
  }
  let film: FilmRoute[] | undefined
  if (input.filmDir !== undefined) {
    const dir = input.filmDir
    const spec = VIEWPORT_SPECS.desktop
    const routes = input.routes.filter((route) => selling.has(route))
    if (routes.length === 0)
      input.log('[shot] --film: no route of this round sells; nothing filmed')
    else film = []
    input.apiStopCaching?.()
    for (const route of routes)
      try {
        await inContext(
          'light',
          spec,
          async (page) => {
            const url = input.base + route
            const stem = routeStem(route)
            film?.push(await filmRoute(page, { route, url, dir, stem, digest: hash }))
          },
          'no-preference',
        )
      } catch (error) {
        const note = `film failed: ${firstLine(error)}`
        const where = { route, name: FILM_ANCHOR, scheme: 'light' as const, viewport: spec.label }
        out.shots.push({ ...where, state: 'rest', file: null, status: 'error', note })
        input.log(`[shot] ${route}: ${note}`)
      }
  }
  const same = new Set(contents.values()).size === 1
  if (input.routes.length > 1 && contents.size === new Set(input.routes).size && same)
    input.log(SAME_CONTENT_WARNING)
  await writeSheets(input, out).catch((error: unknown) =>
    input.log(`[shot] contact sheets not written: ${firstLine(error)}`),
  )
  const content = input.site === 'detect' && sites.size === 1 && sites.has(true)
  if (input.site === 'detect') input.log(`[shot] rubric: ${content ? 'content' : 'app'}`)
  // A scale that was read at all is a scale: the error is only for one that never was.
  const { scaleError, ...found } = out
  const landing = input.landing ?? [...selling]
  const rest = {
    ...found,
    ...(content && { rubric: 'content' as const }),
    ...(landing.length > 0 && { landing: [...landing] }),
    ...(film && { film }),
  }
  if (rest.scale.length > 0 || scaleError === undefined) return rest
  input.log(`[shot] scale unavailable: ${scaleError}`)
  return { ...rest, scaleError }
}
