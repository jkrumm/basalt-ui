/**
 * The steady guard: nothing on a page jumps, flickers or opens a menu upward when the pointer rests on
 * it or a trigger opens. The hover guard (hover-shift.ts) holds chart plots still; this one holds the
 * page around them (owner review rounds 2 and 3: a Display menu that opened upward, a page that jumped,
 * a view that flickered on hover, a jumpy button-group border).
 *
 * It reads the layout of every in-flow `data-slot` element of the main region, then
 * - rests the pointer on each of the first interactive targets in view: nothing moves (`hover`), the
 *   target keeps its size over five frames (`flicker`) and the layout comes back when it leaves;
 * - opens each of the first menu, popover and dialog triggers in view: nothing moves (`open`), the
 *   popup does not open upward with room below (`open`), and Escape brings the layout back (`flicker`);
 * - never lets the scroll position change.
 *
 * The date is frozen and the page starts from a fresh, settled load, so a live ticker is no finding.
 *
 * A readout line (`chart-readout`, `table-spark-reading`) changes its text on hover by design: its own
 * box is read, what it holds is not. A popup is excluded: it is allowed to appear.
 */
import type { ElementHandle, Page } from 'playwright-core'

export type SteadyFinding = { kind: 'hover' | 'open' | 'flicker'; text: string }

/** The follow-up signals' titles, one per cause. */
const FIGURE =
  '/scenarios/expr-n12: a card delta badge or status follows the linked focus and changes width'
const READOUT =
  '/scenarios/linked-windows: the chart readout line changes size on hover and shifts the card'
const SCROLL = '/scenarios/expr-n33: resting on a chart or row scrolls the linked table'
const PICKER = '/ref/assistant: opening the model picker at 390 grows the page by 60 px'
const TAGS = '/ref/parts: the table tags column collapses and expands on a loop'
const COLUMN = '/scenarios/expr-n10: a linked hover widens a table column by 3 px at 390'
const UPWARD =
  '/scenarios/expr-n67: the Intensity and Recovery filter menus open upward with room below'

/** `<route> <width>` of each page that shows a cause, or several. */
const UNSTEADY: readonly (readonly [readonly string[], string])[] = [
  [
    [
      '/scenarios/expr-c12 1800',
      '/scenarios/expr-c12 390',
      '/scenarios/expr-c13 1800',
      '/scenarios/expr-c13 390',
      '/scenarios/expr-c14 1800',
      '/scenarios/expr-c14 390',
      '/scenarios/expr-c15 1800',
      '/scenarios/expr-c15 390',
      '/scenarios/expr-n07 1800',
      '/scenarios/expr-n07 390',
      '/scenarios/expr-n11 1800',
      '/scenarios/expr-n11 390',
      '/scenarios/expr-n12 1800',
      '/scenarios/expr-n12 390',
      '/scenarios/expr-n14 1800',
      '/scenarios/expr-n14 390',
      '/scenarios/expr-n16 1800',
      '/scenarios/expr-n16 390',
      '/scenarios/expr-n19 1800',
      '/scenarios/expr-n19 390',
      '/scenarios/expr-n21 1800',
      '/scenarios/expr-n21 390',
      '/scenarios/expr-n22 1800',
      '/scenarios/expr-n22 390',
      '/scenarios/expr-n26 1800',
      '/scenarios/expr-n26 390',
      '/scenarios/expr-n30 1800',
      '/scenarios/expr-n30 390',
      '/scenarios/expr-n31 1800',
      '/scenarios/expr-n31 390',
      '/scenarios/expr-n32 1800',
      '/scenarios/expr-n37 1800',
      '/scenarios/expr-n37 390',
      '/scenarios/expr-n39 1800',
      '/scenarios/expr-n39 390',
      '/scenarios/expr-n40 390',
      '/scenarios/expr-n41 1800',
      '/scenarios/expr-n41 390',
      '/scenarios/expr-n42 1800',
      '/scenarios/expr-n42 390',
      '/scenarios/expr-n43 1800',
      '/scenarios/expr-n43 390',
      '/scenarios/expr-n47 1800',
      '/scenarios/expr-n47 390',
      '/scenarios/expr-n48 390',
      '/scenarios/expr-n50 1800',
      '/scenarios/expr-n51 1800',
      '/scenarios/expr-n51 390',
      '/scenarios/expr-n52 1800',
      '/scenarios/expr-n52 390',
      '/scenarios/expr-n53 1800',
      '/scenarios/expr-n54 1800',
      '/scenarios/expr-n54 390',
      '/scenarios/expr-n56 1800',
      '/scenarios/expr-n57 1800',
      '/scenarios/expr-n57 390',
      '/scenarios/expr-n91 1800',
      '/scenarios/expr-n91 390',
    ],
    FIGURE,
  ],
  [
    [
      '/scenarios/expr-n02 1800',
      '/scenarios/expr-n02 390',
      '/scenarios/expr-n15 1800',
      '/scenarios/expr-n15 390',
      '/scenarios/expr-n46 1800',
      '/scenarios/expr-n46 390',
      '/scenarios/expr-n50 390',
    ],
    [FIGURE, SCROLL].join('; '),
  ],
  [['/scenarios/expr-n48 1800'], [FIGURE, READOUT].join('; ')],
  [
    [
      '/scenarios/expr-c10 1800',
      '/scenarios/expr-c11 1800',
      '/scenarios/expr-c16 1800',
      '/scenarios/expr-n08 1800',
      '/scenarios/expr-n09 1800',
      '/scenarios/expr-n10 1800',
      '/scenarios/expr-n13 1800',
      '/scenarios/expr-n18 1800',
      '/scenarios/expr-n28 1800',
      '/scenarios/expr-n34 1800',
      '/scenarios/expr-n35 1800',
      '/scenarios/expr-n38 1800',
      '/scenarios/expr-n44 1800',
      '/scenarios/expr-n81 1800',
      '/scenarios/linked-windows 1800',
    ],
    READOUT,
  ],
  [
    ['/scenarios/expr-n40 1800', '/scenarios/expr-n45 1800', '/scenarios/expr-n49 1800'],
    [READOUT, SCROLL].join('; '),
  ],
  [['/scenarios/expr-n67 1800'], [READOUT, UPWARD].join('; ')],
  [
    [
      '/ref/schedule 1800',
      '/scenarios/expr-c16 390',
      '/scenarios/expr-n33 1800',
      '/scenarios/expr-n33 390',
      '/scenarios/expr-n45 390',
      '/scenarios/expr-n49 390',
      '/scenarios/expr-n61 1800',
      '/scenarios/expr-n61 390',
      '/scenarios/expr-n73 1800',
      '/scenarios/expr-n73 390',
      '/scenarios/expr-n93 1800',
    ],
    SCROLL,
  ],
  [['/ref/assistant 390'], PICKER],
  // Font metrics decide whether the tags fit loops: it does on macOS, not on the Linux runners.
  [process.platform === 'darwin' ? ['/ref/parts 1800'] : [], TAGS],
  [['/scenarios/expr-n10 390'], COLUMN],
]

/**
 * Pages that are not steady yet, by `<route> <width>`, each naming the title of its follow-up signal.
 * An entry must keep failing: the guard fails when it passes, so the fix removes it.
 */
export const KNOWN_STEADY: Readonly<Record<string, string>> = Object.fromEntries(
  UNSTEADY.flatMap(([cells, title]) => cells.map((cell) => [cell, title])),
)

export type Box = { top: number; left: number; width: number; height: number }
/** The layout of a page: one entry per in-flow `data-slot` element, in document order. */
export type Reading = readonly { name: string; box: Box }[]

/** Sub-pixel layout noise stays below this. */
const TOLERANCE_PX = 0.5
const MAX_TARGETS = 12
const MAX_TRIGGERS = 6
/** The tooltip's show delay and a frame of air (hover-shift.ts). */
const SHOW_WAIT_MS = 250
/** A target below this on either side is not one a pointer rests on. */
const MIN_TARGET_PX = 24
/** Air a popup needs below its trigger before opening upward is a fault. */
const ROOM_AIR_PX = 8
/** How long a fresh page's layout must hold before it is probed: past a simulated server's latency, ms. */
const LOAD_STILL_MS = 600
/** How long a page may still be arriving (a lazy chunk, a fixture) before its layout is read as it is, ms. */
const SETTLE_MAX_MS = 3000

const TARGETS = 'a[href], button, [role="row"], [data-slot$="card"], [role="tab"]'
const TRIGGERS = [
  'button[aria-haspopup]',
  '[role="button"][aria-haspopup]',
  'button[aria-expanded="false"]',
  '[role="button"][aria-expanded="false"]',
].join(', ')
const POPUPS = '[data-side], [role="menu"], [role="dialog"], .ts-chart-tooltip'

const fmt = (b: Box): string => `${b.left},${b.top} ${b.width}x${b.height}`

/** The first element whose box differs by more than half a pixel, or that came or went; `null` when still. */
export function layoutDrift(before: Reading, after: Reading): string | null {
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    const was = before[i]
    const is = after[i]
    if (was === undefined) return `${is?.name} appeared at ${fmt((is as Reading[number]).box)}`
    if (is === undefined) return `${was.name} disappeared from ${fmt(was.box)}`
    if (was.name !== is.name) {
      if (after.length === before.length) return `${was.name} ${fmt(was.box)} became ${is.name}`
      return after.length > before.length
        ? `${is.name} appeared at ${fmt(is.box)}`
        : `${was.name} disappeared from ${fmt(was.box)}`
    }
    const d = (key: keyof Box): number => Math.abs(was.box[key] - is.box[key])
    if ((['top', 'left', 'width', 'height'] as const).some((key) => d(key) > TOLERANCE_PX))
      return `${was.name} ${fmt(was.box)} became ${fmt(is.box)}`
  }
  return null
}

/** Whether a popup opened above its trigger although it fits below it. */
export function opensUpward(
  trigger: Box,
  popup: Box,
  side: string | null,
  viewportHeight: number,
): boolean {
  return (
    side === 'top' && viewportHeight - (trigger.top + trigger.height) >= popup.height + ROOM_AIR_PX
  )
}

const frames = (page: Page): Promise<void> =>
  page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  )

/** Runs in the page: the layout of the main region, boxes on a half-pixel grid, and the scroll position. */
function readPage(popups: string): { layout: { name: string; box: Box }[]; scroll: string } {
  const main = document.querySelector('main') ?? document.body
  const half = (n: number): number => Math.round(n * 2) / 2
  const inFlow = (el: Element): boolean => {
    for (let n: Element | null = el; n !== null && n !== main; n = n.parentElement) {
      const position = getComputedStyle(n).position
      if (position === 'absolute' || position === 'fixed') return false
    }
    return true
  }
  const layout: { name: string; box: Box }[] = []
  for (const el of main.querySelectorAll<HTMLElement>('[data-slot]')) {
    if (el.closest(popups) !== null) continue
    if (el.parentElement?.closest('[data-slot="chart-readout"], [data-slot="table-spark-reading"]'))
      continue
    if (el.getClientRects().length === 0 || !inFlow(el)) continue
    const r = el.getBoundingClientRect()
    layout.push({
      name: `${el.tagName.toLowerCase()}[${el.dataset['slot'] ?? ''}]`,
      box: { top: half(r.top), left: half(r.left), width: half(r.width), height: half(r.height) },
    })
  }
  const scrolled: number[] = [window.scrollX, window.scrollY]
  for (let n: Element | null = main; n !== null; n = n.parentElement)
    scrolled.push(n.scrollLeft, n.scrollTop)
  return { layout, scroll: scrolled.join(',') }
}

const read = (page: Page): ReturnType<typeof page.evaluate<ReturnType<typeof readPage>, string>> =>
  page.evaluate(readPage, POPUPS)

/** The resting layout once it has held for `stillMs` (read every 100 ms), or as it is after {@link SETTLE_MAX_MS}. */
async function settled(page: Page, stillMs = 100): Promise<ReturnType<typeof readPage>> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await frames(page)
  let last = await read(page)
  let still = 0
  for (let waited = 0; waited < SETTLE_MAX_MS && still < stillMs; waited += 100) {
    await page.waitForTimeout(100)
    const next = await read(page)
    still = layoutDrift(last.layout, next.layout) === null ? still + 100 : 0
    last = next
  }
  return last
}

/** A fresh load, settled: a lazy chunk or a slow fixture has arrived. */
async function load(page: Page, url: string): Promise<void> {
  await page.goto(url)
  await page.waitForSelector('[data-slot], main', { timeout: 15_000 })
  // A fixture that answers after a latency draws a skeleton first; a page that shows one for good waits out the cap.
  await page
    .waitForFunction(() => document.querySelector('main [data-slot="skeleton"]') === null, null, {
      timeout: SETTLE_MAX_MS,
    })
    .catch(() => undefined)
  await settled(page, LOAD_STILL_MS)
}

/** Runs in the page: what a pointer at the element's centre would hit, or `null` when it cannot take one. */
function pointable(
  el: Element,
  min: { px: number; popups: string },
): { label: string; x: number; y: number; box: Box } | null {
  const r = el.getBoundingClientRect()
  if (r.width < min.px || r.height < min.px) return null
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null
  if (el.closest(min.popups) !== null || el.matches(':disabled, [aria-disabled="true"]'))
    return null
  const hit = document.elementFromPoint(x, y)
  if (hit === null || (!el.contains(hit) && !hit.contains(el))) return null
  const slot = el.getAttribute('data-slot')
  const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)
  return {
    label: `${el.tagName.toLowerCase()}${slot === null ? '' : `[${slot}]`}${name === '' ? '' : ` "${name}"`}`,
    x,
    y,
    box: { top: r.top, left: r.left, width: r.width, height: r.height },
  }
}

/** The elements of the main region matching `selector`, in document order. */
const inMain = async (page: Page, selector: string): Promise<ElementHandle<Element>[]> => {
  const main = (await page.$('main')) ?? (await page.$('body'))
  return main === null ? [] : main.$$(selector)
}

/** Runs in the page: whether the element's box changed size over five frames, as `<w>x<h> became <w>x<h>`. */
function sampleSize(el: Element): Promise<string | null> {
  return new Promise((done) => {
    const seen: [number, number][] = []
    const step = (): void => {
      const r = el.getBoundingClientRect()
      seen.push([r.width, r.height])
      if (seen.length < 5) return void requestAnimationFrame(step)
      const first = seen[0] as [number, number]
      const other = seen.find(
        (s) => Math.abs(s[0] - first[0]) > 0.5 || Math.abs(s[1] - first[1]) > 0.5,
      )
      done(
        other === undefined
          ? null
          : `${first[0].toFixed(1)}x${first[1].toFixed(1)} became ${other[0].toFixed(1)}x${other[1].toFixed(1)}`,
      )
    }
    requestAnimationFrame(step)
  })
}

type Pointed = NonNullable<ReturnType<typeof pointable>>
/** One target or trigger, rested on or opened: what it did to the page. */
type Probe = (
  page: Page,
  handle: ElementHandle<Element>,
  target: Pointed,
) => Promise<SteadyFinding[]>

const hoverProbe: Probe = async (page, handle, target) => {
  const found: SteadyFinding[] = []
  await page.mouse.move(0, 0)
  const rest = await settled(page)
  await page.mouse.move(target.x, target.y)
  await frames(page)
  const now = await read(page)
  const moved = layoutDrift(rest.layout, now.layout)
  if (moved !== null) found.push({ kind: 'hover', text: `${target.label} moved ${moved}` })
  if (now.scroll !== rest.scroll)
    found.push({ kind: 'hover', text: `${target.label} jumped the scroll position` })
  const size = await handle.evaluate(sampleSize)
  if (size !== null) found.push({ kind: 'flicker', text: `${target.label} flickers: ${size}` })
  await page.mouse.move(0, 0)
  await frames(page)
  const left = layoutDrift(rest.layout, (await read(page)).layout)
  if (left !== null)
    found.push({ kind: 'flicker', text: `${target.label} left and ${left} stayed` })
  return found
}

/** Runs in the page: marks the popups already there, so the one a trigger opens is told apart. */
function markPopups(): void {
  for (const el of document.querySelectorAll('[data-side]'))
    (el as Element & { steadyBefore?: boolean }).steadyBefore = true
}

/** Runs in the page: the popup that was opened since {@link markPopups}: its side and box. */
function openedPopup(): { side: string | null; box: Box } | null {
  for (const el of document.querySelectorAll<HTMLElement & { steadyBefore?: boolean }>(
    '[data-side]:not([data-slot="page-bar-tabs-arrow"]):not([data-slot*="tooltip"])',
  )) {
    if (el.steadyBefore === true || el.querySelector('[role="tooltip"]') !== null) continue
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) continue
    return {
      side: el.getAttribute('data-side'),
      box: { top: r.top, left: r.left, width: r.width, height: r.height },
    }
  }
  return null
}

const openProbe: Probe = async (page, _handle, trigger) => {
  const found: SteadyFinding[] = []
  const url = page.url()
  const viewportHeight = page.viewportSize()?.height ?? 0
  await page.mouse.move(0, 0)
  const rest = await settled(page)
  await page.evaluate(markPopups)
  await page.mouse.click(trigger.x, trigger.y)
  await page.waitForTimeout(SHOW_WAIT_MS)
  await frames(page)
  // A trigger that navigates is not one that opens: skipped, and the page comes back.
  if (page.url() !== url) {
    await load(page, url)
    return found
  }
  const open = await read(page)
  const moved = layoutDrift(rest.layout, open.layout)
  if (moved !== null) found.push({ kind: 'open', text: `${trigger.label} opening moved ${moved}` })
  if (open.scroll !== rest.scroll)
    found.push({ kind: 'open', text: `${trigger.label} opening jumped the scroll position` })
  const popup = await page.evaluate(openedPopup)
  if (popup !== null && opensUpward(trigger.box, popup.box, popup.side, viewportHeight))
    found.push({ kind: 'open', text: `${trigger.label} opens upward with room below` })
  await page.keyboard.press('Escape')
  await page.mouse.move(0, 0)
  await frames(page)
  const closed = await read(page)
  const left = layoutDrift(rest.layout, closed.layout)
  if (left !== null)
    found.push({ kind: 'flicker', text: `${trigger.label} closed and ${left} stayed` })
  if (closed.scroll !== rest.scroll)
    found.push({ kind: 'flicker', text: `${trigger.label} closing jumped the scroll position` })
  // A popup Escape left open would cover the next trigger.
  if ((await page.evaluate(openedPopup)) !== null) await load(page, url)
  return found
}

/** The element of the main region at `index` of `selector`, when a pointer can take it. */
async function pointed(
  page: Page,
  selector: string,
  index: number,
): Promise<{ handle: ElementHandle<Element>; target: Pointed } | 'end' | null> {
  const handle = (await inMain(page, selector))[index]
  if (handle === undefined) return 'end'
  const target = await handle.evaluate(pointable, { px: MIN_TARGET_PX, popups: POPUPS })
  return target === null ? null : { handle, target }
}

/** Probes the first `max` pointable elements of the main region matching `selector`. */
async function sweep(
  page: Page,
  { selector, max, probe }: { selector: string; max: number; probe: Probe },
): Promise<SteadyFinding[]> {
  const found: SteadyFinding[] = []
  let used = 0
  // Re-read each round: a probe can remount what held a handle.
  for (let i = 0; used < max; i++) {
    const one = await pointed(page, selector, i)
    if (one === 'end') break
    if (one === null) continue
    used += 1
    found.push(...(await probe(page, one.handle, one.target)))
  }
  return found
}

/** Every finding of the page, deduplicated; empty when it holds still. */
export async function steadyFindings(page: Page): Promise<SteadyFinding[]> {
  // A live ticker moves a page on the clock's time, not the pointer's: the date stands, timers run.
  await page.clock.setFixedTime(await page.evaluate(() => Date.now()))
  // The hover guard before this one scrolled its plots into view and left focus behind: start over.
  await load(page, page.url())
  const found = [
    ...(await sweep(page, { selector: TARGETS, max: MAX_TARGETS, probe: hoverProbe })),
    ...(await sweep(page, { selector: TRIGGERS, max: MAX_TRIGGERS, probe: openProbe })),
  ]
  await page.mouse.move(0, 0)
  return [...new Map(found.map((f) => [`${f.kind} ${f.text}`, f])).values()]
}
