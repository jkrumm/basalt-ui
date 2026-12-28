/**
 * Layout invariants of the phone nav (the section bar and its short drawer, Issues 3205 and 3246), the
 * ones happy-dom cannot see: every target a thumb can hit is at least 44x44, the drawer rests at a
 * short snap in the bottom half of the screen and a tall one at most 85 % of it, a drag moves it
 * between them and closes it, its list scrolls at the tall snap and hands the gesture back at the top,
 * nothing a reader must reach sits under a home indicator, More's moreRail uses the desktop rail's row
 * height and a tap on any of its links navigates and closes it, search
 * is in thumb reach and a focused text field is never under the bar. Each at 390x844 and 430x932.
 *
 * The home indicator is `--basalt-shell-safe-bottom: 34px` on `<html>` (the fixture's `safeBottom`): the
 * phone nav reads `max(env(safe-area-inset-bottom), var(--basalt-shell-safe-bottom))`, and a headless
 * browser's `env()` is always 0. Assertions are relations and bounds, never exact pixels.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage, Viewport } from './harness'
import { slot } from './harness/slots'
import { heightSpread, onlyRises, onlySinks, recordFrames } from './sheet-frames'

acquireShellTarget()
const ready = await initLayoutSuite()
const suite = ready ? describe : describe.skip

const PHONE_430: Viewport = { name: 'iPhone Pro Max', width: 430, height: 932 }
const INSET = 34
/** The section bar's bottom padding: the inset less 12 px, never under 8 px (`section-bar.tsx`). */
const barPad = (inset: number): number => Math.max(8, inset - 12)
const FLOOR = 44
/** Mirrors `MIN_GAP` in `snaps.ts`: a list under this much longer than the short rest rests whole. */
const WHOLE_LIST_BAND = 24

const items = (prefix: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ key: `${prefix}${i}`, label: `${prefix} page ${i + 1}` }))

/** Five sections: four bar slots (one holding a single page) and one behind More. */
const spec = (extra: Partial<FixtureSpec> = {}): FixtureSpec => ({
  sections: [
    {
      label: 'Overview',
      items: [
        { key: 'home', label: 'Home', active: true },
        { key: 'cards', label: 'Cards', count: 4 },
        { key: 'table', label: 'Table' },
        { key: 'shell', label: 'Shell' },
        { key: 'widgets', label: 'Widgets' },
        { key: 'more-a', label: 'Another page' },
        { key: 'more-b', label: 'And one more' },
      ],
    },
    { label: 'Solo', items: [{ key: 'solo', label: 'Solo page' }] },
    { label: 'Kit', items: items('kit', 6) },
    // Longer than the tall snap holds, so its list scrolls.
    { label: 'Reference', items: items('ref', 16) },
    { label: 'Trials', collapsible: true, items: items('trial', 3) },
  ],
  safeBottom: INSET,
  search: true,
  ...extra,
})

const BAR = slot('shell-phone-bar')
const MORE = slot('shell-phone-more')
const LIST = slot('shell-phone-list')

type Target = { name: string; top: number; bottom: number; width: number; height: number }

/** Every visible link and button under `selector`, outside an inert subtree. */
function targets(p: LayoutPage, selector: string): Promise<Target[]> {
  return p.raw.evaluate((sel) => {
    const out: Target[] = []
    for (const root of document.querySelectorAll(sel)) {
      for (const el of root.querySelectorAll<HTMLElement>('a, button')) {
        if (el.getClientRects().length === 0 || el.closest('[inert]') !== null) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName
        out.push({ name, top: r.top, bottom: r.bottom, width: r.width, height: r.height })
      }
    }
    return out
  }, selector)
}

const small = (found: readonly Target[]): Target[] =>
  found.filter((t) => t.height < FLOOR - 0.5 || t.width < FLOOR - 0.5)

/**
 * The drawer at its short rest: its top at or below the middle of the screen, or, for a list barely
 * longer than that, a little above it with every row whole over the bar (`snaps.ts`).
 */
async function expectShortRest(p: LayoutPage, viewport: Viewport): Promise<void> {
  const sheet = await p.box('sheet', SHEET)
  expect(sheet.box.top).toBeGreaterThanOrEqual(viewport.height / 2 - WHOLE_LIST_BAND)
  if (sheet.box.top >= viewport.height / 2 - 1) return
  const bar = await p.box('bar', BAR)
  const rows = await targets(p, LIST)
  expect(rows.filter((t) => t.bottom > bar.box.top + 0.5)).toEqual([])
}

const SHEET = '[data-name="shell-phone-sheet"]'
const GRABBER = slot('shell-phone-grabber')
const SEARCH = slot('shell-phone-search')

/**
 * The drawer and what it opened at rest: every transition on the page over and the sheet's box the
 * same in two painted frames, or the sheet gone. Under reduced motion it only fades, so there is no
 * fixed time to wait for.
 */
async function rested(p: LayoutPage): Promise<void> {
  // The poll runs inside one evaluate. A predicate that is async hands waitForFunction a Promise, which is
  // truthy, so it would resolve on the first answer, rested or not.
  await p.raw.evaluate(async (sel) => {
    const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const box = () => JSON.stringify(document.querySelector(sel)?.getBoundingClientRect() ?? null)
    for (let attempt = 0; attempt < 900; attempt++) {
      const running = document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      await Promise.all(running.map((a) => a.finished.catch(() => undefined)))
      await frame()
      const first = box()
      await frame()
      const starting = document.querySelector(sel)?.hasAttribute('data-starting-style') === true
      if (!starting && box() === first) return
    }
    throw new Error(`${sel} did not rest`)
  }, SHEET)
}

/** The drawer closed: detached, its focus handed on. */
async function gone(p: LayoutPage): Promise<void> {
  await p.raw.waitForSelector(SHEET, { state: 'detached' })
  await rested(p)
}

/** A finger dragging from (x, y) to (x, y + dy) in real touch events, the ones Base UI's swipe reads. */
async function touchDrag(p: LayoutPage, x: number, y: number, dy: number): Promise<void> {
  const cdp = await p.raw.context().newCDPSession(p.raw)
  const point = (py: number) => [{ x, y: py, id: 1 }]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(y) })
  const steps = 12
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(y + (dy * i) / steps),
    })
    await p.raw.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await rested(p)
}

const top = async (p: LayoutPage, selector: string): Promise<number> =>
  (await p.box('box', selector)).box.top

/** Open a section's drawer and let it rest. */
async function open(p: LayoutPage, section: string): Promise<void> {
  await p.waitFor(MORE)
  await p.tap(`${BAR} button[aria-label^="${section}"]`)
  await p.waitFor(LIST)
  await rested(p)
}

for (const viewport of [PHONE, PHONE_430] as const) {
  suite(`phone nav at ${viewport.width}x${viewport.height}`, () => {
    test('every bar target is at least 44x44 and clears the home indicator', async () => {
      const p = await openFixture(spec(), viewport)
      await p.waitFor(MORE)
      const found = await targets(p, BAR)
      expect(found.length).toBe(5)
      expect(small(found)).toEqual([])
      expect(found.filter((t) => t.bottom > viewport.height - barPad(INSET) + 0.5)).toEqual([])
    })

    test('the favorite star is a 44 px target on a phone and the page bar does not overflow', async () => {
      const p = await openFixture(
        spec({ bar: { title: 'Record 12', actions: 1, favorite: true } }),
        viewport,
      )
      await p.waitFor(MORE)
      // The star is a 24 px glyph button; its target is the `::after` hit area a coarse pointer grows to 44 px.
      const hit = await p.raw.evaluate(() => {
        const star = document.querySelector('button[aria-label="Add to favorites"]')
        if (star === null) return null
        const own = star.getBoundingClientRect()
        const after = getComputedStyle(star, '::after')
        return {
          width: Math.max(own.width, Number.parseFloat(after.width) || 0),
          height: Math.max(own.height, Number.parseFloat(after.height) || 0),
        }
      })
      expect(hit).not.toBeNull()
      expect(hit!.width).toBeGreaterThanOrEqual(FLOOR - 0.5)
      expect(hit!.height).toBeGreaterThanOrEqual(FLOOR - 0.5)
      const scrollWidth = await p.raw.evaluate(() => document.documentElement.scrollWidth)
      expect(scrollWidth).toBe(viewport.width)
    })

    test('under a home indicator the row stands its inset less 12 px above the edge, its labels centred in it', async () => {
      const lit = await openFixture(spec(), viewport)
      await lit.waitFor(MORE)
      const litBar = await lit.box('bar', BAR)
      const litLabel = await lit.box('label', `${BAR} > * > span:last-child`)
      const litPill = await lit.box('pill', `${BAR} > * > span:first-child`)
      expect(Math.abs(litPill.box.height - 32)).toBeLessThan(1)
      expect(Math.abs(viewport.height - barPad(INSET) - litBar.box.bottom)).toBeLessThan(1)
      const gapAbove = litPill.box.top - litBar.box.top
      const gapBelow = litBar.box.bottom - litLabel.box.bottom
      expect(Math.abs(gapAbove - gapBelow)).toBeLessThan(1)
    })

    test('with no home indicator the row stands 8 px above the edge, its labels centred in it', async () => {
      const bare = await openFixture(spec({ safeBottom: 0 }), viewport)
      await bare.waitFor(MORE)
      const bareBar = await bare.box('bar', BAR)
      const bareLabel = await bare.box('label', `${BAR} > * > span:last-child`)
      const barePill = await bare.box('pill', `${BAR} > * > span:first-child`)
      const gapAbove = barePill.box.top - bareBar.box.top
      const gapBelow = bareBar.box.bottom - bareLabel.box.bottom
      expect(Math.abs(gapAbove - gapBelow)).toBeLessThan(1)
      expect(Math.abs(viewport.height - barPad(0) - bareBar.box.bottom)).toBeLessThan(1)
    })

    for (const section of ['Kit', 'Reference'] as const) {
      test(`opening the ${section} drawer is one motion: the popup never resizes and only rises, and closing only sinks`, async () => {
        const p = await openFixture(spec(), viewport, undefined, 'no-preference')
        await p.waitFor(MORE)
        const opening = await recordFrames(p, SHEET, async () => {
          await p.tap(`${BAR} button[aria-label^="${section}"]`)
          await p.waitFor(LIST)
        })
        const rest = opening.at(-1)!.top
        // It was caught below its rest and rose to it with no backtrack and no second resize.
        expect(opening[0]!.top).toBeGreaterThan(rest + 20)
        expect(onlyRises(opening)).toBe(true)
        expect(heightSpread(opening)).toBeLessThan(0.5)
        const closing = await recordFrames(p, SHEET, async () => {
          await p.tap(`${BAR} button[aria-label^="${section}"]`)
        })
        expect(onlySinks(closing)).toBe(true)
        expect(heightSpread(closing)).toBeLessThan(0.5)
      })
    }

    test("the short snap: the drawer's foot is on the bar, its top in the bottom half, its rows 44 high", async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Overview')
      const bar = await p.box('bar', BAR)
      // Thumb reach: the drawer stays out of the top half of the screen.
      await expectShortRest(p, viewport)
      const rows = (await targets(p, LIST)).filter((t) => t.bottom <= bar.box.top + 0.5)
      expect(rows.length).toBeGreaterThan(3)
      expect(rows.filter((t) => t.height < FLOOR - 0.5)).toEqual([])
      // The first row is whole; the list does not scroll at the short snap, a drag grows it instead.
      // The page behind is dimmed: the scrim is on, over the page and under the bar.
      const dim = await p.raw.evaluate((sel) => {
        const scrim = document.querySelector(sel)
        return scrim === null ? null : Number(getComputedStyle(scrim).opacity)
      }, slot('shell-phone-list-scrim'))
      expect(dim).toBe(1)
      const scrolls = await p.raw.evaluate(
        (sel) => getComputedStyle(document.querySelector(sel) as Element).overflowY,
        LIST,
      )
      expect(scrolls).toBe('hidden')
    })

    test('a drag up grows the drawer to its tall snap, at most 85 % of the screen, and a drag down shrinks it', async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Reference')
      const shortTop = await top(p, SHEET)
      const grab = await p.box('grabber', GRABBER)
      const x = grab.box.left + grab.box.width / 2
      await touchDrag(p, x, grab.box.top + grab.box.height / 2, -400)
      const tallTop = await top(p, SHEET)
      expect(tallTop).toBeLessThan(shortTop - 100)
      // The status bar and a strip of the page stay in view: the screen's top 15 % is not the drawer's.
      expect(tallTop).toBeGreaterThanOrEqual(viewport.height * 0.15 - 1)
      const grabTall = await p.box('grabber', GRABBER)
      await touchDrag(p, x, grabTall.box.top + grabTall.box.height / 2, 300)
      expect(await top(p, SHEET)).toBeGreaterThan(tallTop + 100)
    })

    test('a flick down from the tall snap stops at the short one', async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Reference')
      const shortTop = await top(p, SHEET)
      const grab = await p.box('grabber', GRABBER)
      const x = grab.box.left + grab.box.width / 2
      await touchDrag(p, x, grab.box.top + grab.box.height / 2, -400)
      const tall = await p.box('grabber', GRABBER)
      const y = tall.box.top + tall.box.height / 2
      const cdp = await p.raw.context().newCDPSession(p.raw)
      const at = (py: number) => [{ x, y: py, id: 1 }]
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(y) })
      for (let i = 1; i <= 3; i++) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: at(y + i * 90),
        })
        // apart in time, or the moves carry no velocity and the flick is a slow drag
        await p.raw.waitForTimeout(4)
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await rested(p)
      expect(Math.abs((await top(p, SHEET)) - shortTop)).toBeLessThan(2)
    })

    test('at the tall snap the list scrolls inside, its last row ends above the bar, and the top of the list hands the drag back', async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Reference')
      const grab = await p.box('grabber', GRABBER)
      const x = grab.box.left + grab.box.width / 2
      await touchDrag(p, x, grab.box.top + grab.box.height / 2, -400)
      const tallTop = await top(p, SHEET)
      const reach = await p.raw.evaluate((sel) => {
        const list = document.querySelector<HTMLElement>(sel)
        if (list === null) return null
        const before = {
          scrolls: getComputedStyle(list).overflowY,
          over: list.scrollHeight - list.clientHeight,
        }
        list.scrollTop = list.scrollHeight
        const all = list.querySelectorAll('a, button')
        return { ...before, end: all[all.length - 1]?.getBoundingClientRect().bottom ?? 0 }
      }, LIST)
      if (reach === null) throw new Error('no list')
      expect(reach.scrolls).toBe('auto')
      expect(reach.over).toBeGreaterThan(0)
      const bar = await p.box('bar', BAR)
      expect(reach.end).toBeLessThanOrEqual(bar.box.top + 0.5)
      // Back at the top of the list, a drag down on a row moves the drawer, not the list.
      await p.raw.evaluate((sel) => {
        const list = document.querySelector<HTMLElement>(sel)
        if (list !== null) list.scrollTop = 0
      }, LIST)
      const row = await p.box('row', `${LIST} a`)
      await touchDrag(p, row.box.left + row.box.width / 2, row.box.top + row.box.height / 2, 300)
      expect(await top(p, SHEET)).toBeGreaterThan(tallTop + 100)
    })

    test('a drag down from the short snap closes the drawer', async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Overview')
      const grab = await p.box('grabber', GRABBER)
      await touchDrag(
        p,
        grab.box.left + grab.box.width / 2,
        grab.box.top + grab.box.height / 2,
        400,
      )
      await gone(p)
      const present = await p.raw.evaluate((sel) => document.querySelector(sel) !== null, SHEET)
      expect(present).toBe(false)
    })

    test("another section swaps the drawer's rows and it stays open at the rest the reader chose", async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Overview')
      await p.tap(`${BAR} button[aria-label^="Kit"]`)
      await p.raw.waitForFunction((sel) => {
        const rows = document.querySelector(sel)?.textContent ?? ''
        return rows.includes('kit page 1') && !rows.includes('Cards')
      }, LIST)
      await rested(p)
      const sheet = await p.box('sheet', SHEET)
      const bar = await p.box('bar', BAR)
      await expectShortRest(p, viewport)
      const names = await p.raw.evaluate(
        (sel) => document.querySelector(sel)?.textContent ?? '',
        LIST,
      )
      expect(names).toContain('kit page 1')
      expect(names).not.toContain('Cards')
      expect(bar.box.top).toBeGreaterThan(sheet.box.top)
    })

    test('search is in thumb reach: in the drawer head and at the foot of More, 44 px, over the indicator', async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Overview')
      const inDrawer = await p.box('search', SEARCH)
      expect(inDrawer.box.top).toBeGreaterThanOrEqual(viewport.height / 2 - 1)
      expect(Math.min(inDrawer.box.width, inDrawer.box.height)).toBeGreaterThanOrEqual(FLOOR - 0.5)
      await p.tap(MORE)
      await p.settle()
      const inMore = await p.box('search', `${slot('shell-phone-rail')} ${SEARCH}`)
      // A phone zooms out to fit the shifted app's width, so the screen is what the page reports now.
      const screen = await p.raw.evaluate(() => window.innerHeight)
      expect(inMore.box.top).toBeGreaterThanOrEqual(screen / 2)
      expect(inMore.box.bottom).toBeLessThanOrEqual(screen - INSET + 0.5)
      expect(inMore.box.height).toBeGreaterThanOrEqual(FLOOR - 0.5)
      // The rail's own search row, at the top of the moreRail, is not drawn.
      const rail = await p.raw.evaluate(
        (sel) => document.querySelector(`${sel} [data-slot="shell-rail-search"]`) !== null,
        slot('shell-phone-rail'),
      )
      expect(rail).toBe(false)
    })

    test("More: the app slides aside, the moreRail's rows are the desktop rail's and clear the indicator", async () => {
      const p = await openFixture(spec(), viewport)
      await p.waitFor(MORE)
      await p.tap(MORE)
      await p.settle()
      const moreRail = await p.box('moreRail', slot('shell-phone-rail'))
      const shell = await p.box('shell', slot('shell'))
      expect(shell.box.left).toBeGreaterThanOrEqual(moreRail.box.right - 0.5)
      const found = await targets(p, slot('shell-phone-rail'))
      expect(found.length).toBeGreaterThan(10)
      // The rail's own row height (32 px), not the touch floor; the search at its foot keeps the floor.
      const rows = found.filter((t) => t.name !== 'Search')
      expect(rows.filter((t) => t.height > 36)).toEqual([])
      expect(small(found.filter((t) => t.name === 'Search'))).toEqual([])
      // The rail ends (its footer of settings and account last) above the indicator; what is
      // past its scroll viewport's fold is scrolled to, not covered.
      const rail = await p.box('rail', `${slot('shell-phone-rail')} ${slot('shell-rail')}`)
      expect(rail.box.bottom).toBeLessThanOrEqual(viewport.height - INSET + 0.5)
    })

    test("a global action marked 'more' is a row behind More: the popover opens, the button runs and closes", async () => {
      const p = await openFixture(spec({ moreActions: true }), viewport)
      await p.waitFor(MORE)
      const rail = slot('shell-phone-rail')
      const actions = `${rail} ${slot('shell-phone-actions')}`
      await p.tap(MORE)
      await p.settle()
      const rows = await targets(p, actions)
      expect(rows.map((t) => t.name)).toEqual(['Refresh', 'Appearance'])
      expect(rows.filter((t) => t.bottom > viewport.height - INSET + 0.5 || t.height > 36)).toEqual(
        [],
      )

      await p.tap(`${actions} button[aria-label="Appearance"]`)
      await p.waitFor('[data-testid="appearance-panel"]')
      await rested(p)
      // Painted on top: what is under its middle is the panel, not the shifted app or its scrim.
      const onTop = await p.raw.evaluate(() => {
        const panel = document.querySelector('[data-testid="appearance-panel"]')
        if (panel === null) return false
        const r = panel.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return hit !== null && panel.contains(hit)
      })
      expect(onTop).toBe(true)
      // The slid app overflows the screen: the phone must not zoom out to fit it.
      expect(await p.raw.evaluate(() => window.innerWidth)).toBe(viewport.width)
      await p.raw.keyboard.press('Escape')
      await p.raw.waitForSelector('[data-testid="appearance-panel"]', { state: 'hidden' })
      await rested(p)

      // Escape closed the popover alone: More is still open under it.
      await p.tap(`${actions} button:has-text("Refresh")`)
      await p.raw.waitForFunction(
        (sel) => document.querySelector(sel)?.hasAttribute('inert') === true,
        rail,
      )
      expect((await p.navigations()).at(-1)).toBe('action:refresh')
      const inert = await p.raw.evaluate(
        (sel) => document.querySelector(sel)?.hasAttribute('inert') === true,
        rail,
      )
      expect(inert).toBe(true)
    })

    test("a custom global action marked 'more' keeps a focused control its ring room, with More open", async () => {
      const p = await openFixture(spec({ moreCustomAction: true }), viewport)
      await p.waitFor(MORE)
      await p.tap(MORE)
      await p.settle()
      const control = p.raw.locator(`${slot('shell-phone-actions')} button:has-text("Sync")`)
      await control.focus()
      const room = await control.evaluate((el) => {
        const frame = el.parentElement?.getBoundingClientRect()
        if (frame === undefined) return { left: 0, right: 0, top: 0, bottom: 0 }
        const box = el.getBoundingClientRect()
        return {
          left: box.left - frame.left,
          right: frame.right - box.right,
          top: box.top - frame.top,
          bottom: frame.bottom - box.bottom,
        }
      })
      for (const side of Object.values(room)) expect(side).toBeGreaterThanOrEqual(2)
    })

    test('a tap on a link in More navigates and closes it, the current route included', async () => {
      const p = await openFixture(spec(), viewport)
      const moreRail = slot('shell-phone-rail')
      const isOpen = (): Promise<boolean> =>
        p.raw.evaluate(
          (sel) =>
            document.querySelector(sel)?.hasAttribute('inert') === false &&
            document.querySelector('[data-slot="shell"]')?.hasAttribute('data-phone-rail') === true,
          moreRail,
        )
      await p.waitFor(MORE)
      await p.tap(MORE)
      await p.settle()
      expect(await isOpen()).toBe(true)
      const closed = async (): Promise<void> => {
        await p.raw.waitForFunction(
          (sel) => document.querySelector(sel)?.hasAttribute('inert') === true,
          moreRail,
        )
        await rested(p)
      }
      await p.tap(`${moreRail} a[href$="/cards"]`)
      await closed()
      expect((await p.navigations()).at(-1)).toBe('/cards')
      expect(await isOpen()).toBe(false)

      await p.tap(MORE)
      await p.settle()
      expect(await isOpen()).toBe(true)
      await p.tap(`${moreRail} a[href$="/cards"]`)
      await closed()
      expect(await isOpen()).toBe(false)
    })

    test('a focused text field is never under the bar', async () => {
      const p = await openFixture(spec({ bodyHeight: 1600, field: true }), viewport)
      await p.waitFor(MORE)
      // The worst place: the field at the very bottom of the scrollport.
      const covered = await p.raw.evaluate(async () => {
        const field = document.querySelector<HTMLInputElement>('[data-testid="field"]')
        if (field === null) return ['no field']
        field.scrollIntoView({ block: 'end' })
        field.focus()
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const r = field.getBoundingClientRect()
        const points = [
          [r.left + 4, r.top + r.height / 2],
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.right - 4, r.bottom - 2],
        ] as const
        return points.flatMap(([x, y]) => {
          const hit = document.elementFromPoint(x, y)
          return hit === field
            ? []
            : [
                `(${Math.round(x)},${Math.round(y)}) hits ${hit?.outerHTML.slice(0, 80) ?? 'nothing'}`,
              ]
        })
      })
      expect(covered).toEqual([])
    })

    /** A tap on a destination closes the drawer and the slot it came from takes no focus back: main does. */
    test('a jump from the drawer hands focus to main, not back to its bar slot', async () => {
      const p = await openFixture(spec(), viewport)
      await open(p, 'Kit')
      await p.tap(`${LIST} a[href$="/kit1"]`)
      await gone(p)
      const focused = await p.raw.evaluate(
        () => document.activeElement?.closest('[data-slot="shell-main"]') !== null,
      )
      expect(focused).toBe(true)
    })

    test('the bar keeps the 44 px floor at every density', async () => {
      for (const density of [-3, 0, 3]) {
        const p = await openFixture(spec({ density }), viewport)
        await p.waitFor(MORE)
        expect({ density, small: small(await targets(p, BAR)) }).toEqual({ density, small: [] })
      }
    })

    test('scrolled to the end, the last content pixel sits above the bar', async () => {
      const p = await openFixture(spec({ bodyHeight: 2400 }), viewport)
      await p.waitFor(MORE)
      await p.scrollToEnd()
      await p.settle()
      const end = await p.box('content end', '[data-testid="content-end"]')
      const bar = await p.box('bar', BAR)
      expect(end.box.bottom).toBeLessThanOrEqual(bar.box.top + 0.5)
    })
  })
}

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)
