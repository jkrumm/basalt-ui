/**
 * `Schedule` in real Chrome at 1800x1200 and 390x844 (the week's time grid, its phone week strip and
 * the month grid). Geometry happy-dom cannot hold: events that overlap stand side by side in lanes,
 * back-to-back events do not touch, a one-hour event and a fifteen-minute one keep their drawn heights,
 * the now line sits at its minute, one day shows under the week strip below `@regular`, and the month
 * is seven columns.
 *
 * The page is the gallery story `cards-schedule` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { finishMeasurement, measureAnchor } from '../../src/cli/shot/measure'
import { expectNoHorizontalOverflow, openStory } from './page'
import type { LayoutPage } from './page'
import { PHONE } from './shared'
import type { Viewport } from './shared'

const DESKTOP: Viewport = { name: 'desktop 1800', width: 1800, height: 1200 }
const TODAY = '2026-11-23'
/** The cluster of four that overlaps on the shown day, by title. */
const CLUSTER = ['Bearing delivery', 'Supplier call', 'Crate handover', 'Seal check']
/** One grid hour, px. */
const HOUR_PX = 64
/** Sub-pixel slack for touching edges and rounding. */
const TOLERANCE = 0.5

type Rect = { left: number; top: number; right: number; bottom: number }
type Placed = Rect & { label: string }
type Column = Rect & { day: string | null; events: Placed[] }

/** Opens the story; `query` is appended to its URL (`?view=month`). */
async function open(viewport: Viewport, query = ''): Promise<LayoutPage> {
  const page = await openStory(
    'cards-schedule',
    viewport,
    'reduce',
    viewport === PHONE ? 'coarse' : 'fine',
    query,
  )
  await page.raw.waitForSelector('[data-slot="schedule"]')
  await page.settle()
  return page
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right - TOLERANCE &&
  b.left < a.right - TOLERANCE &&
  a.top < b.bottom - TOLERANCE &&
  b.top < a.bottom - TOLERANCE

/** Every day column with its timed events, read in one round trip. */
async function columnsOf(page: LayoutPage): Promise<Column[]> {
  return page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-slot="schedule-day"]')].map((col) => {
      const c = col.getBoundingClientRect()
      return {
        left: c.left,
        top: c.top,
        right: c.right,
        bottom: c.bottom,
        day: col.getAttribute('data-day'),
        events: [...col.querySelectorAll('[data-slot="schedule-event"]')].map((el) => {
          const r = el.getBoundingClientRect()
          return {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            label: el.getAttribute('aria-label') ?? '',
          }
        }),
      }
    }),
  )
}

/** The event whose accessible name starts with its title (the name then carries the time). */
function eventTitled(column: Column, title: string): Placed {
  const found = column.events.find((e) => e.label.startsWith(`${title},`))
  if (!found) throw new Error(`no event "${title}" on ${column.day}`)
  return found
}

function columnFor(columns: Column[], day: string): Column {
  const found = columns.find((c) => c.day === day)
  if (!found) throw new Error(`no day column ${day}`)
  return found
}

/** Every month day cell: its box, the lowest edge of anything in it, the events it draws and its "+n more". */
async function monthCells(page: LayoutPage) {
  return page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-slot="schedule-month-day"]')].map((cell) => {
      const box = cell.getBoundingClientRect()
      const lowest = Math.max(
        ...[...cell.querySelectorAll('*')].map((el) => el.getBoundingClientRect().bottom),
      )
      const more = cell.querySelector('[data-slot="schedule-more"]')
      return {
        day: cell.getAttribute('data-day') ?? '',
        bottom: box.bottom,
        lowest,
        drawn: cell.querySelectorAll('[data-slot="schedule-event"]').length,
        more: more === null ? 0 : Number((more.textContent ?? '').match(/\d+/)?.[0]),
      }
    }),
  )
}

/** A week grid narrowed as by an app's sidebar: seven even columns would leave four lanes 14 px each. */
const NARROW: Viewport = { name: 'desktop 640', width: 640, height: 900 }

describe('Schedule', () => {
  test('a narrow week keeps every shared lane at the hit floor and marks its clipped lines', async () => {
    const page = await open(NARROW)
    const grid = '[data-slot="schedule-time-grid"]'
    const read = finishMeasurement(await page.raw.$eval(grid, measureAnchor as never))
    expect(read.small ?? []).toEqual([])
    expect(read.cutText ?? []).toEqual([])
    expect(read.controlOverlaps ?? []).toEqual([])
  })

  describe(`${DESKTOP.name}, week`, () => {
    test('events that overlap in a day column stand side by side, inside the column', async () => {
      const page = await open(DESKTOP)
      const columns = await columnsOf(page)
      expect(columns).toHaveLength(7)
      for (const col of columns) {
        for (const ev of col.events) {
          expect(ev.left, `${ev.label} starts inside ${col.day}`).toBeGreaterThanOrEqual(
            col.left - TOLERANCE,
          )
          expect(ev.right, `${ev.label} ends inside ${col.day}`).toBeLessThanOrEqual(
            col.right + TOLERANCE,
          )
        }
        col.events.forEach((a, i) => {
          for (const b of col.events.slice(i + 1)) {
            expect(overlaps(a, b), `${a.label} and ${b.label} overlap on ${col.day}`).toBe(false)
          }
        })
      }
      const cluster = columnFor(columns, TODAY).events.filter((e) =>
        CLUSTER.some((title) => e.label.startsWith(`${title},`)),
      )
      expect(cluster).toHaveLength(CLUSTER.length)
      const lefts = new Set(cluster.map((e) => Math.round(e.left * 2) / 2))
      expect(lefts.size, 'the four-event cluster uses at least three lanes').toBeGreaterThanOrEqual(
        3,
      )
    })

    test('back-to-back events do not overlap vertically', async () => {
      const page = await open(DESKTOP)
      const today = columnFor(await columnsOf(page), TODAY)
      const early = eventTitled(today, 'Dock opening')
      const late = eventTitled(today, 'Forklift briefing')
      expect(early.bottom).toBeLessThanOrEqual(late.top + TOLERANCE)
    })

    test('a one-hour event draws 61 px tall and a fifteen-minute event at least 26 px', async () => {
      const page = await open(DESKTOP)
      const today = columnFor(await columnsOf(page), TODAY)
      const hour = eventTitled(today, 'Lunch review')
      const short = eventTitled(today, 'Seal check')
      expect(Math.abs(hour.bottom - hour.top - 61)).toBeLessThanOrEqual(1)
      expect(short.bottom - short.top).toBeGreaterThanOrEqual(26)
    })

    test('a shared-lane event clips its title to one line with the time under it', async () => {
      const page = await open(DESKTOP)
      const lanes = await page.raw.evaluate(() =>
        [
          ...document.querySelectorAll(
            '[data-slot="schedule-day"][data-day="2026-11-25"] [data-slot="schedule-event"]',
          ),
        ].map((el) => {
          const title = el.querySelector<HTMLElement>('.font-medium')!.getBoundingClientRect()
          const time = [...el.querySelectorAll('span')].find((s) =>
            /^\d{1,2}:\d{2}/.test(s.textContent ?? ''),
          )
          return {
            label: el.getAttribute('aria-label') ?? '',
            height: el.getBoundingClientRect().height,
            titleHeight: title.height,
            timeTop: time?.getBoundingClientRect().top ?? null,
            titleBottom: title.bottom,
          }
        }),
      )
      expect(lanes.length).toBeGreaterThanOrEqual(3)
      for (const lane of lanes) {
        expect(lane.titleHeight, `${lane.label}: one title line`).toBeLessThanOrEqual(24)
        if (lane.height >= 44) {
          expect(lane.timeTop, `${lane.label}: time under the title`).not.toBeNull()
          expect(lane.timeTop!).toBeGreaterThanOrEqual(lane.titleBottom - TOLERANCE)
        }
      }
    })

    test("hourPx 'fit' draws an 8 to 18 window in the grid's height, with no scroll", async () => {
      const page = await open(DESKTOP, '?hours=8-18&hourPx=fit')
      const grid = await page.raw.evaluate(() => {
        const scroller = document.querySelector<HTMLElement>(
          '[data-slot="schedule-time-grid"] [data-slot="scroll-area"]',
        )!
        const day = scroller.querySelector('[data-slot="schedule-day"]')!
        return {
          scroll: scroller.scrollHeight,
          client: scroller.clientHeight,
          content: day.getBoundingClientRect().height,
        }
      })
      expect(grid.scroll, 'the grid does not scroll').toBeLessThanOrEqual(grid.client)
      // The ten hours fill the scroller to within one hour: a grid left at 64 px an hour (640 px) would not.
      expect(grid.client - grid.content, 'the hours fill the grid').toBeLessThan(grid.client / 10)
    })

    test("the now line sits inside today's column at 09:30", async () => {
      const page = await open(DESKTOP)
      const now = await page.raw.evaluate(() => {
        const line = document.querySelector('[data-slot="schedule-now"]')
        const col = line?.closest('[data-slot="schedule-day"]')
        if (!line || !col) return null
        const l = line.getBoundingClientRect()
        const c = col.getBoundingClientRect()
        return {
          day: col.getAttribute('data-day'),
          offsetTop: l.top - c.top,
          insideLeft: l.left - c.left,
          insideRight: c.right - l.right,
        }
      })
      expect(now, 'the now line is drawn').not.toBeNull()
      expect(now!.day).toBe(TODAY)
      expect(Math.abs(now!.offsetTop - 9.5 * HOUR_PX)).toBeLessThanOrEqual(2)
      expect(now!.insideLeft).toBeGreaterThanOrEqual(-TOLERANCE)
      expect(now!.insideRight).toBeGreaterThanOrEqual(-TOLERANCE)
    })
  })

  describe(`${PHONE.name}, week`, () => {
    test('the week strip shows and one day column is displayed, with no sideways scroll', async () => {
      const page = await open(PHONE)
      const state = await page.raw.evaluate(() => {
        const strip = document.querySelector('[data-slot="schedule-week-strip"]')
        const head = document.querySelector('[data-slot="schedule-head-row"]')
        return {
          strip:
            strip !== null &&
            strip.getClientRects().length > 0 &&
            strip.getBoundingClientRect().width > 0,
          head:
            head !== null &&
            head.getClientRects().length > 0 &&
            head.getBoundingClientRect().width > 0,
          shown: [...document.querySelectorAll('[data-slot="schedule-day"]')]
            .filter((el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0)
            .map((el) => el.getAttribute('data-day')),
        }
      })
      expect(state.strip, 'the week strip is visible below @regular').toBe(true)
      expect(state.head, 'the header row is hidden below @regular').toBe(false)
      expect(state.shown).toEqual([TODAY])
      expectNoHorizontalOverflow(
        await page.horizontalOverflow(),
        'the phone week fits 390 px',
        PHONE,
      )
    })
  })

  describe('the first scroll', () => {
    /** The grid's viewport and the boxes of the events and the now line, in one read. */
    const gridOf = (page: LayoutPage) =>
      page.raw.evaluate(() => {
        const scroller = document.querySelector<HTMLElement>(
          '[data-slot="schedule-time-grid"] [data-slot="scroll-area"]',
        )!
        const view = scroller.getBoundingClientRect()
        const boxOf = (el: Element) => {
          const r = el.getBoundingClientRect()
          return { top: r.top - view.top, bottom: r.bottom - view.top }
        }
        const line = document.querySelector('[data-slot="schedule-now"]')
        return {
          height: scroller.clientHeight,
          scrollTop: scroller.scrollTop,
          atEnd: scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 1,
          events: [...document.querySelectorAll('[data-slot="schedule-event"]')]
            .filter((el) => el.getClientRects().length > 0)
            .map(boxOf),
          now: line === null ? null : boxOf(line),
        }
      })

    for (const viewport of [DESKTOP, PHONE]) {
      test(`${viewport.name}: events from 13:00 to 18:00 are in the viewport without scrollTo`, async () => {
        const page = await open(viewport, '?events=afternoon')
        const grid = await gridOf(page)
        expect(grid.scrollTop, 'the grid scrolled to the events').toBeGreaterThan(0)
        expect(grid.events).toHaveLength(2)
        const first = grid.events[0]!
        expect(first.top).toBeGreaterThanOrEqual(-TOLERANCE)
        // One hour of air, unless the grid already scrolled to its end.
        if (!grid.atEnd) expect(first.top).toBeLessThanOrEqual(HOUR_PX + 16)
        expect(first.bottom).toBeLessThanOrEqual(grid.height + TOLERANCE)
        // The whole span fits the tall desktop grid.
        if (viewport === DESKTOP) {
          for (const ev of grid.events)
            expect(ev.bottom).toBeLessThanOrEqual(grid.height + TOLERANCE)
        }
      })
    }

    test('the now line is in view when the time falls inside the events', async () => {
      const page = await open(PHONE, '?events=afternoon&now=16')
      const grid = await gridOf(page)
      expect(grid.now, 'the now line is drawn').not.toBeNull()
      expect(grid.now!.top).toBeGreaterThanOrEqual(0)
      expect(grid.now!.top).toBeLessThan(grid.height)
    })
  })

  describe(`${DESKTOP.name}, month`, () => {
    test('the month is 42 day cells in seven columns, with no overflow', async () => {
      const page = await open(DESKTOP, '?view=month')
      const lefts = await page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-slot="schedule-month-day"]')].map(
          (el) => el.getBoundingClientRect().left,
        ),
      )
      expect(lefts).toHaveLength(42)
      expect(new Set(lefts.map((x) => Math.round(x * 2) / 2)).size).toBe(7)
      expectNoHorizontalOverflow(await page.horizontalOverflow(), 'the month fits 1800 px', DESKTOP)
    })

    for (const height of [480, 680, 1000]) {
      test(`at ${height} px every day box holds what it draws, and +n more counts the rest`, async () => {
        for (const perDay of [0, 1, 3, 4, 9]) {
          const page = await open(DESKTOP, `?view=month&perDay=${perDay}&boxH=${height}`)
          const cells = await monthCells(page)
          expect(cells).toHaveLength(42)
          for (const cell of cells) {
            const expected = cell.day.startsWith('2026-11-') ? perDay : 0
            const where = `${cell.day}, ${perDay} events at ${height} px`
            expect(cell.lowest, where).toBeLessThanOrEqual(cell.bottom + TOLERANCE)
            expect(cell.drawn + cell.more, where).toBe(expected)
            if (height === 1000 && expected >= 3)
              expect(cell.drawn, where).toBeGreaterThanOrEqual(3)
          }
        }
      })
    }
  })
})
