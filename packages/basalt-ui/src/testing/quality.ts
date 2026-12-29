/**
 * `quality`: the browser-lane assertions the exemplar matrix runs, as functions a consumer points at
 * its own route list (docs/v3/concepts/quality-contract.md sections 4 and 7). Every function takes a
 * structural {@link PageLike}, so a Playwright `Page` fits without this module importing Playwright;
 * `axe` loads `@axe-core/playwright` (an optional peer) by dynamic import, on first use.
 *
 * Each function resolves on success and throws an `Error` that names the offending elements. A
 * failure is one string a person can act on: the selector path, the measurement and the limit.
 */

/** The part of a Playwright `Page` the assertions read. A real `Page` is assignable to it. */
export interface PageLike {
  evaluate(fn: never, arg?: unknown): Promise<unknown>
  addInitScript(fn: never, arg?: unknown): Promise<unknown>
  emulateMedia(options: {
    reducedMotion?: 'reduce' | 'no-preference' | null
    forcedColors?: 'active' | 'none' | null
    media?: 'print' | 'screen' | null
  }): Promise<unknown>
  setViewportSize(size: { width: number; height: number }): Promise<unknown>
  viewportSize(): { width: number; height: number } | null
  keyboard: { press(key: string): Promise<unknown> }
  click(selector: string): Promise<unknown>
  waitForFunction(fn: never, arg?: unknown, options?: { timeout?: number }): Promise<unknown>
  reload(): Promise<unknown>
  url(): string
}

/** Runs `fn` in the page. The one place the structural `never` parameters are widened. */
function run<R, A = undefined>(page: PageLike, fn: (arg: A) => R, arg?: A): Promise<Awaited<R>> {
  return page.evaluate(fn as never, arg) as Promise<Awaited<R>>
}

export type Scheme = 'light' | 'dark'

/** The `basalt:scheme` key the provider and the pre-paint script read (raw string value). */
const SCHEME_KEY = 'basalt:scheme'

/** The scheme each page was told to load in, so every later assertion can prove it got it. */
const expected = new WeakMap<object, Scheme>()

async function expectScheme(page: PageLike): Promise<void> {
  const want = expected.get(page)
  if (want === undefined) return
  try {
    await page.waitForFunction(
      ((scheme: string) => document.documentElement.dataset['theme'] === scheme) as never,
      want,
      { timeout: 5000 },
    )
  } catch {
    const got = await run(page, () => document.documentElement.dataset['theme'] ?? null)
    throw new Error(`quality: expected data-theme="${want}" on <html>, found ${String(got)}`)
  }
}

/**
 * Writes the raw `basalt:scheme` value before the document loads and, once a document is loaded,
 * asserts `<html data-theme>` equals it. Call it before `page.goto`; on an already-loaded page it
 * reloads so the scheme is the one the app booted with, not one flipped afterwards.
 */
async function setScheme(page: PageLike, scheme: Scheme): Promise<void> {
  expected.set(page, scheme)
  await page.addInitScript(
    (([key, value]: [string, string]) => {
      try {
        localStorage.setItem(key, value)
      } catch {
        // storage blocked: the assertion below reports the scheme that actually applied
      }
    }) as never,
    [SCHEME_KEY, scheme],
  )
  if (page.url() !== 'about:blank') {
    await page.reload()
    await expectScheme(page)
  }
}

// ── animations ────────────────────────────────────────────────────────────────────────────────

/**
 * Fading colors are read blended, so every assertion that reads color waits for this first. Only a
 * time-driven animation (on `document.timeline`) can settle: one on a scroll or view timeline, such as the
 * article progress bar, is "running" for as long as the page exists and never blends a color.
 */
async function animationsSettled(page: PageLike): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  try {
    await page.waitForFunction(
      (() => document.getAnimations().every((a) => a.timeline !== document.timeline)) as never,
      undefined,
      { timeout: 5000 },
    )
  } catch {
    const running = await run(page, () =>
      document
        .getAnimations()
        .filter((a) => a.timeline === document.timeline)
        .map((a) => a.constructor.name + ':' + String((a as CSSAnimation).animationName ?? '')),
    )
    throw new Error(
      `quality: ${running.length} animation(s) still running: ${running.slice(0, 5).join(', ')}`,
    )
  }
}

// ── axe ───────────────────────────────────────────────────────────────────────────────────────

export type OverlayKind = 'dialog' | 'sheet' | 'popover' | 'select' | 'menu' | 'toast'

export interface AxeOptions {
  /** Overlays to open and re-scan. A kind with no opener on the page is reported `absent`, not failed. */
  overlays?: readonly OverlayKind[]
  /** `incomplete` results tolerated before the run fails. Default 25. */
  incompleteCeiling?: number
  /** Limits the scan to a CSS selector. Default the whole document. */
  include?: string
}

export interface AxeReport {
  /** axe `incomplete` count for the page scan, for the evidence file. */
  incomplete: number
  /** Per overlay: its `incomplete` count, or `absent` when no opener was found. */
  overlays: Partial<Record<OverlayKind, number | 'absent'>>
}

interface AxeViolation {
  id: string
  impact?: string | null
  help: string
  nodes: { target: unknown[] }[]
}
interface AxeResults {
  violations: AxeViolation[]
  incomplete: unknown[]
}
interface AxeBuilderLike {
  setLegacyMode(legacy: boolean): AxeBuilderLike
  withTags(tags: string[]): AxeBuilderLike
  include(selector: string): AxeBuilderLike
  exclude(selector: string): AxeBuilderLike
  analyze(): Promise<AxeResults>
}
type AxeBuilderCtor = new (options: { page: unknown }) => AxeBuilderLike

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']
/** Landmark rules guard the shell: any impact fails, not only serious or critical. */
const SHELL_RULES = new Set([
  'landmark-one-main',
  'landmark-unique',
  'landmark-no-duplicate-main',
  'landmark-no-duplicate-banner',
  'landmark-no-duplicate-contentinfo',
  'landmark-main-is-top-level',
  'landmark-banner-is-top-level',
  'landmark-complementary-is-top-level',
  'landmark-contentinfo-is-top-level',
  'region',
  'bypass',
])

let axeBuilder: Promise<AxeBuilderCtor> | undefined
function loadAxe(): Promise<AxeBuilderCtor> {
  axeBuilder ??= import('@axe-core/playwright').then(
    (mod) => (mod as unknown as { default: AxeBuilderCtor }).default,
    (error: unknown) => {
      throw new Error(
        'quality.axe needs the optional peer @axe-core/playwright (4.14.x): install it as a dev dependency.',
        { cause: error },
      )
    },
  )
  return axeBuilder
}

const FOCUS_GUARD = '[data-base-ui-focus-guard]'

async function scan(page: PageLike, label: string, options: AxeOptions): Promise<number> {
  await expectScheme(page)
  await animationsSettled(page)
  const Builder = await loadAxe()
  // Legacy mode runs axe inside the page and returns the finished result. The default hands the runner every
  // frame's partial result (5 MB on a 1,900-node page), which Playwright's protocol holds at ~50x its size.
  let builder = new Builder({ page }).setLegacyMode(true).withTags(AXE_TAGS)
  if (options.include !== undefined) builder = builder.include(options.include)
  // Base UI parks focusable `aria-hidden` sentinels beside an open popup; focus cannot rest on them.
  builder = builder.exclude(FOCUS_GUARD)
  const results = await builder.analyze()
  const failing = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical' || SHELL_RULES.has(v.id),
  )
  if (failing.length > 0) {
    const lines = failing.map(
      (v) =>
        `  ${v.id} (${v.impact ?? 'n/a'}): ${v.help}\n` +
        v.nodes
          .slice(0, 3)
          .map((n) => `    ${n.target.map(String).join(' ')}`)
          .join('\n'),
    )
    throw new Error(`quality.axe: ${failing.length} violation(s) ${label}\n${lines.join('\n')}`)
  }
  const ceiling = options.incompleteCeiling ?? 25
  if (results.incomplete.length > ceiling) {
    throw new Error(
      `quality.axe: ${results.incomplete.length} incomplete results ${label} exceed the ceiling of ${ceiling}`,
    )
  }
  return results.incomplete.length
}

const OPENERS: Record<OverlayKind, string> = {
  dialog: '[data-quality-open~="dialog"], [data-slot="dialog-trigger"]',
  sheet: '[data-quality-open~="sheet"], [data-name="sheet-trigger"]',
  popover: '[data-quality-open~="popover"], [data-slot="popover-trigger"]',
  select: '[data-quality-open~="select"], [data-name="select-trigger"]',
  menu: '[data-quality-open~="menu"], [data-slot="menu-trigger"]',
  toast: '[data-quality-open~="toast"]',
}

/** What an opened overlay draws. An open tabs panel is a `*-content` slot too, so only a new one counts. */
const POPUPS =
  '[role="dialog"], [role="menu"], [role="listbox"], [role="alertdialog"], [data-slot$="-content"], [data-slot="toast"]'

/** Marks the popups already on screen, so the wait after the click cannot be met by one of them. */
async function markOpenPopups(page: PageLike): Promise<void> {
  await run(
    page,
    (sel: string) => {
      for (const el of document.querySelectorAll<HTMLElement>(sel)) {
        const shown =
          el.getBoundingClientRect().width > 0 &&
          el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
        el.toggleAttribute('data-quality-was-open', shown)
      }
    },
    POPUPS,
  )
}

/** Marks the first visible opener `data-quality-target` (a click by selector must hit exactly one element). */
async function markOpener(page: PageLike, selector: string): Promise<boolean> {
  return run(
    page,
    (sel: string) => {
      document.querySelector('[data-quality-target]')?.removeAttribute('data-quality-target')
      for (const el of document.querySelectorAll<HTMLElement>(sel)) {
        const r = el.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) {
          el.setAttribute('data-quality-target', '')
          return true
        }
      }
      return false
    },
    selector,
  )
}

/**
 * Scans the page with axe (`wcag2a` to `wcag22aa`) under `prefers-reduced-motion: reduce`, after
 * every animation ended. Fails on a serious or critical violation, on a landmark rule at any impact,
 * and when `incomplete` results pass the ceiling; returns the incomplete counts for the evidence
 * file. Each requested overlay is opened through its trigger (`[data-slot="<kind>-trigger"]`, or
 * `[data-quality-open="<kind>"]` for a kind with no trigger such as a toast), scanned open and
 * closed again with Escape.
 */
async function axe(page: PageLike, options: AxeOptions = {}): Promise<AxeReport> {
  const report: AxeReport = { incomplete: await scan(page, 'on the page', options), overlays: {} }
  for (const kind of options.overlays ?? []) {
    const selector = OPENERS[kind]
    if (!(await markOpener(page, selector))) {
      report.overlays[kind] = 'absent'
      continue
    }
    await markOpenPopups(page)
    await page.click('[data-quality-target]')
    try {
      await page.waitForFunction(
        ((sel: string) =>
          Array.from(document.querySelectorAll<HTMLElement>(sel)).some(
            (el) =>
              !el.hasAttribute('data-quality-was-open') &&
              el.getBoundingClientRect().width > 0 &&
              el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
          )) as never,
        POPUPS,
        { timeout: 5000 },
      )
    } catch (error) {
      throw new Error(`quality.axe: the ${kind} opener opened nothing within 5 s`, { cause: error })
    }
    report.overlays[kind] = await scan(page, `with the ${kind} open`, options)
    await page.keyboard.press('Escape')
  }
  return report
}

// ── overflow ──────────────────────────────────────────────────────────────────────────────────

/**
 * The in-page reading of a document that scrolls sideways: its width and up to four elements crossing the
 * edge, else `null`. Serialised into the page, so it closes over nothing; `ux.reachableAt` reads it too.
 */
export function documentOverflow(): { scrollWidth: number; names: string[] } | null {
  const root = document.scrollingElement ?? document.documentElement
  if (root.scrollWidth <= document.documentElement.clientWidth + 1) return null
  const names: string[] = []
  for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.right <= document.documentElement.clientWidth + 1) continue
    let clipped = false
    for (let p = el.parentElement; p !== null && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX
      if (o !== 'visible') {
        clipped = true
        break
      }
    }
    if (!clipped) {
      names.push(
        `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : ''} right=${Math.round(r.right)}`,
      )
    }
    if (names.length === 4) break
  }
  return { scrollWidth: root.scrollWidth, names }
}

export interface OverflowOptions {
  /** Viewport widths to sweep. Default 320, 390, 768, 1440, 1800. */
  widths?: readonly number[]
}

/** How long a page gets to take a new size and draw a frame. A stalled page never does. */
const RESIZE_LIMIT_MS = 10_000

/**
 * Resizes the page and waits for its next frame; false when that takes too long. The clock runs here,
 * not in the page, so it also bounds a resize that never returns.
 */
async function resizes(page: PageLike, size: { width: number; height: number }): Promise<boolean> {
  const drawn = (async () => {
    await page.setViewportSize(size)
    await run(page, () => new Promise<void>((done) => requestAnimationFrame(() => done())))
    return true
  })()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<boolean>((done) => {
    timer = setTimeout(() => done(false), RESIZE_LIMIT_MS)
  })
  try {
    return await Promise.race([drawn, late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The document never scrolls horizontally: only the main scrollport may (the shell invariant).
 * Sweeps the widths and restores the viewport; the failure names the elements crossing the edge.
 * Run it after the other assertions on a page: after the resizes, headless Chrome can deadlock in a later
 * `elementFromPoint` (`focusNotObscured`, a Playwright click), and the test then runs into its timeout.
 * A resize can also stop the page's frames for good: the sweep then fails with "the page stopped drawing
 * frames", which says nothing about the page. Run it again on a new page.
 */
async function overflow(page: PageLike, options: OverflowOptions = {}): Promise<void> {
  await expectScheme(page)
  const widths = options.widths ?? [320, 390, 768, 1440, 1800]
  const original = page.viewportSize()
  const failures: string[] = []
  let stalled = false
  try {
    for (const width of widths) {
      if (!(await resizes(page, { width, height: original?.height ?? 900 }))) {
        stalled = true
        throw new Error(
          `quality.overflow: the page stopped drawing frames after the resize to ${width}px (a headless Chromium stall: run it again on a new page)`,
        )
      }
      const found = await run(page, documentOverflow)
      if (found !== null) {
        failures.push(
          `${width}px: document scrollWidth ${found.scrollWidth} > ${width} (${found.names.join('; ')})`,
        )
      }
    }
  } finally {
    // A stalled page answers no resize: restoring it would hang until the test's timeout.
    if (!stalled && original !== null) await page.setViewportSize(original)
  }
  if (failures.length > 0) throw new Error(`quality.overflow:\n  ${failures.join('\n  ')}`)
}

// ── focus ─────────────────────────────────────────────────────────────────────────────────────

export interface WalkOptions {
  /** Tab stops to visit at most. Default 80. */
  max?: number
}

interface Stop {
  name: string
  problems: string[]
}

/** Presses Tab up to `max` times and calls `inspect` in the page on every new focused element. */
async function tabWalk(
  page: PageLike,
  max: number,
  inspect: (el: Element) => string[],
): Promise<{ stops: number; problems: string[] }> {
  const problems: string[] = []
  let stops = 0
  await run(page, () => {
    document
      .querySelectorAll('[data-quality-seen]')
      .forEach((e) => e.removeAttribute('data-quality-seen'))
    ;(document.activeElement as HTMLElement | null)?.blur()
    window.scrollTo(0, 0)
  })
  try {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab')
      const stop = await run(
        page,
        async (fnSource: string) => {
          // A focus ring fades in; read it once the transition ended, not mid-fade.
          await Promise.race([
            Promise.all(
              document
                .getAnimations()
                .filter((a) => a.timeline === document.timeline)
                .map((a) => a.finished.catch(() => undefined)),
            ),
            new Promise((done) => setTimeout(done, 400)),
          ])
          const el = document.activeElement
          if (el === null || el === document.body) return null
          // The walk has cycled when Tab lands on an element it already visited: identity, not name.
          if (el.hasAttribute('data-quality-seen')) return 'cycled' as const
          el.setAttribute('data-quality-seen', '')
          const path: string[] = []
          for (let n: Element | null = el; n !== null && path.length < 4; n = n.parentElement) {
            const slot = n.getAttribute('data-slot')
            path.unshift(n.tagName.toLowerCase() + (slot ? `[${slot}]` : ''))
          }
          const name = `${path.join('>')} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}"`
          const fn = new Function(`return (${fnSource})`)() as (e: Element) => string[]
          return { name, problems: fn(el) } satisfies Stop
        },
        inspect.toString(),
      )
      if (stop === null) continue
      if (stop === 'cycled') break
      stops++
      for (const p of stop.problems) problems.push(`${stop.name}: ${p}`)
    }
  } finally {
    await run(page, () =>
      document
        .querySelectorAll('[data-quality-seen]')
        .forEach((e) => e.removeAttribute('data-quality-seen')),
    )
  }
  return { stops, problems }
}

/** The in-page body of {@link ringWalk}; serialised, so it closes over nothing. */
function inspectRing(focused: Element): string[] {
  const problems: string[] = []
  const draws = (e: Element, pseudo?: string): boolean => {
    const o = getComputedStyle(e, pseudo)
    return (
      o.outlineStyle !== 'none' && o.outlineStyle !== 'hidden' && parseFloat(o.outlineWidth) > 0
    )
  }
  // A stretched link or row target draws its ring on its own `::after` or `::before`, laid over the
  // whole row. It counts only where that box is visible, absolute and covers the focused element; the
  // conditions below then read the pseudo-element's outline and box.
  const stretched = (): { style: CSSStyleDeclaration; rect: DOMRect; host: Element } | null => {
    let host: Element = focused
    while (getComputedStyle(host).position === 'static' && host.parentElement !== null)
      host = host.parentElement
    const box = host.getBoundingClientRect()
    // The root's box already moves with the page scroll; any other host scrolls its content itself.
    const root = host === document.documentElement
    const scrollLeft = root ? 0 : host.scrollLeft
    const scrollTop = root ? 0 : host.scrollTop
    const own = focused.getBoundingClientRect()
    for (const pseudo of ['::after', '::before']) {
      const style = getComputedStyle(focused, pseudo)
      if (style.content === 'none' || style.content === 'normal') continue
      if (style.display === 'none' || style.position !== 'absolute') continue
      if (style.visibility !== 'visible') continue
      if (style.opacity === '0' || !draws(focused, pseudo)) continue
      const rect = new DOMRect(
        box.left + host.clientLeft - scrollLeft + parseFloat(style.left),
        box.top + host.clientTop - scrollTop + parseFloat(style.top),
        parseFloat(style.width),
        parseFloat(style.height),
      )
      const covers =
        rect.left <= own.left + 0.5 &&
        rect.right >= own.right - 0.5 &&
        rect.top <= own.top + 0.5 &&
        rect.bottom >= own.bottom - 0.5
      if (covers) return { style, rect, host }
    }
    return null
  }
  // A grouped control (combobox, number field, chips box) draws one ring around its whole box, which
  // holds the focused input. The nearest ancestor within three levels that holds the focus and draws
  // an outline is that ring; every condition below then reads that box, not the bare input.
  let el: Element = focused
  const over = draws(focused) ? null : stretched()
  if (over !== null) el = over.host
  else if (!draws(focused)) {
    let up = focused.parentElement
    for (let i = 0; i < 3 && up !== null; i++, up = up.parentElement) {
      if (!up.matches(':has(:focus-visible)') || !draws(up)) continue
      el = up
      break
    }
  }
  const s = over?.style ?? getComputedStyle(el)
  const width = parseFloat(s.outlineWidth)
  if (s.outlineStyle === 'none' || s.outlineStyle === 'hidden' || !(width > 0)) {
    return ['no focus outline']
  }
  // `auto` is the browser's own two-tone ring, built to hold contrast on any surface: accepted as is.
  if (s.outlineStyle === 'auto') return []
  if (s.outlineStyle !== 'solid') problems.push(`outline is ${s.outlineStyle}, not solid`)
  if (width < 2) problems.push(`outline ${width}px is thinner than 2px`)
  const parse = (c: string): [number, number, number, number] | null => {
    const m = /rgba?\(([^)]+)\)/.exec(c)
    if (m === null) {
      const probe = document.createElement('canvas').getContext('2d')
      if (probe === null) return null
      probe.fillStyle = 'black'
      probe.fillStyle = c
      const hex = probe.fillStyle
      if (hex.startsWith('#')) {
        const n = parseInt(hex.slice(1), 16)
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1]
      }
      const m2 = /rgba?\(([^)]+)\)/.exec(hex)
      if (m2 === null) return null
      const p2 = (m2[1] ?? '')
        .split(/[ ,/]+/)
        .filter(Boolean)
        .map(Number)
      return [p2[0] ?? 0, p2[1] ?? 0, p2[2] ?? 0, p2[3] ?? 1]
    }
    const p = (m[1] ?? '')
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number)
    return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1]
  }
  const lum = (c: [number, number, number, number]): number => {
    const f = (v: number): number => {
      const x = v / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])
  }
  const ratio = (
    a: [number, number, number, number],
    b: [number, number, number, number],
  ): number => {
    const [hi, lo] = lum(a) >= lum(b) ? [lum(a), lum(b)] : [lum(b), lum(a)]
    return (hi + 0.05) / (lo + 0.05)
  }
  const ring = parse(s.outlineColor)
  if (ring === null) return [...problems, `outline color ${s.outlineColor} unreadable`]
  if (ring[3] < 1) problems.push(`outline color ${s.outlineColor} is translucent`)
  // The nearest opaque background above the element is the surface the ring sits on.
  const fill = (e: Element | null): [number, number, number, number] => {
    for (let n = e; n !== null; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor)
      if (c !== null && c[3] > 0.99) return c
    }
    return [255, 255, 255, 1]
  }
  const own = fill(el)
  const surface = fill(el.parentElement)
  // A ring offset from the element sits on the surface; only a flush ring touches the element's own fill.
  const offset = parseFloat(s.outlineOffset) || 0
  const worst =
    offset >= 1 ? ratio(ring, surface) : Math.min(ratio(ring, own), ratio(ring, surface))
  if (worst < 3) problems.push(`outline contrast ${worst.toFixed(2)}:1 is under 3:1`)
  // Clipped: an ancestor that clips overflow cuts the ring (outline + offset) off. A scroller (auto, scroll) only
  // clips where scrolling cannot reveal the ring: at its content edges, not at the edge of the window it shows now,
  // which depends on where focus last scrolled it (an element taller than the window always overhangs it).
  const reach = width + (parseFloat(s.outlineOffset) || 0)
  const rect = over?.rect ?? el.getBoundingClientRect()
  const scrolls = (o: string): boolean => o === 'auto' || o === 'scroll'
  // A stretched ring is a child of its host, so the host can clip it too.
  for (let p = over === null ? el.parentElement : el; p !== null; p = p.parentElement) {
    const ps = getComputedStyle(p)
    if (ps.overflowX === 'visible' && ps.overflowY === 'visible') continue
    const pr = p.getBoundingClientRect()
    const x = scrolls(ps.overflowX)
    const y = scrolls(ps.overflowY)
    const left = x ? pr.left + p.clientLeft - p.scrollLeft : pr.left
    const right = x ? left + p.scrollWidth : pr.right
    const top = y ? pr.top + p.clientTop - p.scrollTop : pr.top
    const bottom = y ? top + p.scrollHeight : pr.bottom
    if (
      rect.left - reach < left - 0.5 ||
      rect.right + reach > right + 0.5 ||
      rect.top - reach < top - 0.5 ||
      rect.bottom + reach > bottom + 0.5
    ) {
      problems.push(`outline is clipped by ${p.tagName.toLowerCase()}`)
      break
    }
  }
  return problems
}

/**
 * Tabs through every stop: the computed outline is solid (or the browser's own `auto` ring), at least 2px, opaque, at least 3:1 against
 * the element's own fill and the surface under it, and no clipping ancestor cuts it off (a scroller is judged at its scrollable content edges, a hidden or clipped box at its own). A control
 * that draws one ring around its whole box (a combobox, a number field) passes when the nearest
 * ancestor within three levels that holds the focus carries that ring, and a stretched link or row
 * target when its own absolute `::after` or `::before` carries it over the whole element (a flat
 * `RowList`); the same conditions then apply to it.
 */
async function ringWalk(page: PageLike, options: WalkOptions = {}): Promise<{ stops: number }> {
  await expectScheme(page)
  const { stops, problems } = await tabWalk(page, options.max ?? 80, inspectRing)
  if (stops === 0) throw new Error('quality.ringWalk: Tab reached no focusable element')
  if (problems.length > 0) throw new Error(`quality.ringWalk:\n  ${problems.join('\n  ')}`)
  return { stops }
}

/** The in-page body of {@link focusNotObscured}. */
function inspectObscured(el: Element): string[] {
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const r = el.getBoundingClientRect()
  if (r.width === 0 || r.height === 0) return []
  const x = Math.min(Math.max(r.left + r.width / 2, 0), document.documentElement.clientWidth - 1)
  const y = Math.min(Math.max(r.top + r.height / 2, 0), window.innerHeight - 1)
  const hit = document.elementFromPoint(x, y)
  if (hit === null || el.contains(hit) || hit.contains(el)) return []
  return [
    `covered at (${Math.round(x)},${Math.round(y)}) by ${hit.tagName.toLowerCase()}${hit.getAttribute('data-slot') ? `[${hit.getAttribute('data-slot')}]` : ''}`,
  ]
}

/** WCAG 2.4.11: every focused element's centre hit-tests to itself, under sticky chrome included. */
async function focusNotObscured(
  page: PageLike,
  options: WalkOptions = {},
): Promise<{ stops: number }> {
  await expectScheme(page)
  const { stops, problems } = await tabWalk(page, options.max ?? 80, inspectObscured)
  if (stops === 0) throw new Error('quality.focusNotObscured: Tab reached no focusable element')
  if (problems.length > 0) throw new Error(`quality.focusNotObscured:\n  ${problems.join('\n  ')}`)
  return { stops }
}

// ── text overflow ─────────────────────────────────────────────────────────────────────────────

export interface TextOverflowOptions {
  /** CSS selectors whose boxes, and everything in them, cut their text on purpose. */
  allow?: readonly string[]
}

/** The in-page body of {@link textOverflow}: one line per box whose text does not fit it. */
function inspectTextOverflow(allow: readonly string[]): Promise<string[]> {
  // A pixel of slack: a fractional layout rounds scroll and client sizes apart.
  const SLACK = 1
  const clips = (v: string): boolean => v === 'hidden' || v === 'clip'
  const scrolls = (v: string): boolean => v === 'auto' || v === 'scroll'
  const px = Math.round
  const allowed = allow.join(',')
  const canvas = document.createElement('canvas').getContext('2d')
  // `from` and the boxes around it that can clip it: an absolute box is held by its positioned
  // ancestor, not by the static boxes in between, and a fixed one by none.
  const holders = (from: Element | null): [Element, CSSStyleDeclaration][] => {
    const held: [Element, CSSStyleDeclaration][] = []
    let escaped = false
    for (let n = from; n !== null && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (escaped && s.position === 'static') continue
      escaped = s.position === 'absolute'
      held.push([n, s])
      if (s.position === 'fixed') break
    }
    return held
  }
  // Not on screen at all, so nothing of it is cut: the content of a collapsed panel, and text for
  // assistive technology (`sr-only`, a box pushed off to the left).
  const unseen = (el: Element): boolean => {
    const collapsed = holders(el).some(([n, s]) => {
      const box = n.getBoundingClientRect()
      return (clips(s.overflowX) || clips(s.overflowY)) && (box.width <= 1 || box.height <= 1)
    })
    if (collapsed) return true
    for (let n: Element | null = el; n !== null && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n)
      if (s.position !== 'absolute' && s.position !== 'fixed') continue
      if (s.clip === 'rect(0px, 0px, 0px, 0px)' || /inset\(50%\)/.test(s.clipPath)) return true
      if (parseFloat(s.width) <= 1 && parseFloat(s.height) <= 1) return true
      if (n.getBoundingClientRect().right <= 0) return true
    }
    return false
  }
  const findings = new Set<string>()

  const nameOf = (el: Element): string => {
    const tag = el.tagName.toLowerCase()
    const own = el.closest('[data-testid]')
    if (own !== null) {
      const id = own.getAttribute('data-testid') ?? ''
      return own === el ? id : `${id} > ${tag}`
    }
    const slot = el.getAttribute('data-slot')
    const text = (el.textContent ?? '').trim().slice(0, 40)
    return `${tag}${slot === null ? '' : `[${slot}]`} "${text}" (no data-testid)`
  }

  // Reports the first box, from `from` up, that cuts the text drawn at `rects`, and the screen edge
  // when none does. A scroller reveals what lies beyond it, so it ends the walk on its axis.
  const cut = (from: Element | null, named: Element, rects: DOMRect[], size: number): void => {
    let across = true
    let down = true
    // A field is no part of its own walk, so `named` still says whether the walk starts escaped.
    for (const [up, s] of holders(named).filter(([n]) => from !== null && n.contains(from))) {
      const box = up.getBoundingClientRect()
      if (across && scrolls(s.overflowX)) across = false
      if (across && clips(s.overflowX)) {
        const r = rects.find((t) => t.right > box.right + SLACK || t.left < box.left - SLACK)
        if (r !== undefined) {
          const kind = s.textOverflow === 'ellipsis' ? 'ellipsised' : 'clipped'
          findings.add(
            `${nameOf(named)}: ${kind} (${px(r.left)} to ${px(r.right)} px, room ${px(box.left)} to ${px(box.right)} px)`,
          )
          across = false
        }
      }
      if (down && scrolls(s.overflowY)) down = false
      if (down && clips(s.overflowY)) {
        // Half a letter or more: a tight line height cuts a few pixels of empty glyph box, no text.
        const r = rects.find(
          (t) => t.bottom - box.bottom >= size / 2 || box.top - t.top >= size / 2,
        )
        if (r !== undefined) {
          findings.add(
            `${nameOf(named)}: clipped (${px(r.top)} to ${px(r.bottom)} px of height, room ${px(box.top)} to ${px(box.bottom)} px)`,
          )
          down = false
        }
      }
    }
    if (!across) return
    const screen = document.documentElement.clientWidth
    const r = rects.find((t) => t.right > screen + SLACK || t.left < -SLACK)
    if (r !== undefined)
      findings.add(
        `${nameOf(named)}: leaves the screen (${px(r.left)} to ${px(r.right)} px of ${screen} px)`,
      )
  }

  const check = (el: HTMLElement): void => {
    if (el.closest('svg, option, script, style') !== null) return
    if (allowed !== '' && el.closest(allowed) !== null) return
    const style = getComputedStyle(el)
    const box = el.getBoundingClientRect()
    if (style.visibility === 'hidden' || box.width <= 1 || box.height <= 1 || unseen(el)) return

    const field = el instanceof HTMLInputElement || el instanceof HTMLSelectElement
    const control = field || el instanceof HTMLTextAreaElement
    // The text's own rects, never scrollWidth: a decoration or an enlarged hit area overflows on
    // purpose and cuts no text.
    const rects = control
      ? []
      : Array.from(el.childNodes)
          .filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '')
          .flatMap((node) => {
            const range = document.createRange()
            range.selectNodeContents(node)
            return Array.from(range.getClientRects())
          })

    // A placeholder or a shown option is no DOM text: measured against the room inside the field.
    if (field && canvas !== null) {
      const shown =
        el instanceof HTMLSelectElement
          ? (el.selectedOptions[0]?.text ?? '')
          : el.value === ''
            ? el.placeholder
            : ''
      canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      if (canvas.measureText(shown).width > room + SLACK)
        findings.add(`${nameOf(el)}: "${shown}" is clipped in its field`)
    }
    if (!control && rects.length === 0) return

    if (
      style.overflowX === 'visible' &&
      rects.some((r) => r.right > box.right + SLACK || r.left < box.left - SLACK)
    ) {
      const width = Math.max(...rects.map((r) => r.width))
      findings.add(`${nameOf(el)}: wider than its box (${px(width)} px in ${px(box.width)} px)`)
    }
    // A label wider than the box around it: a button that does not wrap in a narrow column.
    const parent = el.parentElement
    if (parent !== null && parent !== document.body && style.position === 'static') {
      const outer = getComputedStyle(parent)
      const around = parent.getBoundingClientRect()
      const laidOut = outer.display !== 'inline' && outer.display !== 'contents'
      if (laidOut && !scrolls(outer.overflowX) && box.width > around.width + SLACK)
        findings.add(
          `${nameOf(el)}: wider than its box (${px(box.width)} px in ${px(around.width)} px)`,
        )
    }

    const size = parseFloat(style.fontSize)
    if (control) cut(parent, el, [box], size)
    else cut(el, el, rects, size)
  }

  // A fallback font measures differently: read once the page's own faces are in.
  return document.fonts.ready.then(() => {
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) check(el)
    return Array.from(findings)
  })
}

/**
 * Fails on text that does not fit: ellipsised, clipped, wider than its box, or off the screen, and on
 * a placeholder or shown option wider than its field. Each line names the element's `data-testid`
 * (the nearest one around it), else its tag and `data-slot`. A box that scrolls is not a finding.
 */
async function textOverflow(page: PageLike, options: TextOverflowOptions = {}): Promise<void> {
  await expectScheme(page)
  const found = await run(page, inspectTextOverflow, options.allow ?? [])
  if (found.length === 0) return
  const shown = found.slice(0, 20)
  const rest = found.length - shown.length
  if (rest > 0) shown.push(`and ${rest} more`)
  throw new Error(`quality.textOverflow:\n  ${shown.join('\n  ')}`)
}

// ── text spacing ──────────────────────────────────────────────────────────────────────────────

/**
 * WCAG 1.4.12: injects line-height 1.5, letter-spacing 0.12em and word-spacing 0.16em on everything
 * and fails on text that a fixed-size box now clips (`overflow` other than `visible`, content larger
 * than the box, no ellipsis rule).
 */
async function textSpacing(page: PageLike): Promise<void> {
  await expectScheme(page)
  const clipped = await run(page, () => {
    const style = document.createElement('style')
    style.dataset['quality'] = 'text-spacing'
    style.textContent =
      '*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important}'
    document.head.append(style)
    const found = new Map<Element, string>()
    const measure = (): void => {
      for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
        const s = getComputedStyle(el)
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
        // `sr-only` text is clipped on purpose: it is not on screen to be cut off.
        if (
          (s.position === 'absolute' || s.position === 'fixed') &&
          (s.clip === 'rect(0px, 0px, 0px, 0px)' ||
            /inset\(50%\)/.test(s.clipPath) ||
            (parseFloat(s.width) <= 1 && parseFloat(s.height) <= 1))
        )
          continue
        if (s.textOverflow === 'ellipsis') continue
        if (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) continue
        // Only a box that clips its own text: scrollable regions (auto/scroll) are meant to overflow.
        const clips =
          s.overflowX === 'hidden' ||
          s.overflowY === 'hidden' ||
          s.overflowX === 'clip' ||
          s.overflowY === 'clip'
        const hasText = Array.from(el.childNodes).some(
          (n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '',
        )
        if (clips && hasText) {
          found.set(
            el,
            `${el.tagName.toLowerCase()}${el.getAttribute('data-slot') ? `[${el.getAttribute('data-slot')}]` : ''} "${(el.textContent ?? '').trim().slice(0, 24)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`,
          )
        }
      }
    }
    // Elements, not their lines: a box clipped without the spacing changes size with it.
    style.disabled = true
    measure()
    const before = new Set(found.keys())
    found.clear()
    style.disabled = false
    measure()
    style.remove()
    return Array.from(found).flatMap(([el, line]) => (before.has(el) ? [] : [line]))
  })
  if (clipped.length > 0)
    throw new Error(`quality.textSpacing: text clipped\n  ${clipped.slice(0, 8).join('\n  ')}`)
}

/** The assertion set `quality` carries; each resolves on success and throws an `Error` naming the offenders. */
export interface Quality {
  setScheme(page: PageLike, scheme: Scheme): Promise<void>
  axe(page: PageLike, options?: AxeOptions): Promise<AxeReport>
  overflow(page: PageLike, options?: OverflowOptions): Promise<void>
  ringWalk(page: PageLike, options?: WalkOptions): Promise<{ stops: number }>
  focusNotObscured(page: PageLike, options?: WalkOptions): Promise<{ stops: number }>
  textSpacing(page: PageLike): Promise<void>
  textOverflow(page: PageLike, options?: TextOverflowOptions): Promise<void>
}

/**
 * ```ts
 * // The browser-lane assertions over a consumer's own route list. Every function takes a Playwright
 * // `Page`; `axe` loads the optional axe-core Playwright peer (4.14.x) on first use.
 * import { quality } from 'basalt-ui/testing'
 * const ROUTES = ['/', '/runs', '/settings'] // your own list, read from your router if it has one
 * for (const route of ROUTES) {
 *   for (const scheme of ['light', 'dark'] as const) {
 *     test(`${route} ${scheme}`, async ({ page }) => {
 *       await quality.setScheme(page, scheme) // before goto: writes basalt:scheme, then asserts data-theme
 *       await page.goto(route)
 *       await quality.axe(page, { overlays: ['dialog', 'menu'] }) // serious/critical fail; returns incomplete
 *       await quality.ringWalk(page) // Tab through every stop: solid ring, 3:1, not clipped
 *       await quality.focusNotObscured(page) // 2.4.11: no focused element sits under sticky chrome
 *       await quality.textSpacing(page) // 1.4.12: nothing clips at line-height 1.5, 0.12em, 0.16em
 *       await quality.textOverflow(page) // no label is ellipsised, clipped or wider than its box
 *       // Last, it resizes the viewport: after its sweep headless Chrome can hang in a later hit test.
 *       await quality.overflow(page) // 320, 390, 768, 1440, 1800: the document never scrolls sideways
 *     })
 *   }
 * }
 * ```
 *
 * @useWhen a browser test must prove a route is accessible, never scrolls the document sideways and keeps focus visible and unobscured
 * @neverWhen the test runs in jsdom or happy-dom (these read layout and computed color), or checks the markup of a single component
 * @instead expectShellInvariants
 */
export const quality: Quality = Object.freeze({
  setScheme,
  axe,
  overflow,
  ringWalk,
  focusNotObscured,
  textSpacing,
  textOverflow,
})
