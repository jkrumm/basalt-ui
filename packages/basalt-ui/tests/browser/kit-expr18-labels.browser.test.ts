/**
 * Expression cycle 18 chart labels (`v3-expr-18-kit-fixes` 8 and 10; n91 .31 and the panes' ticks 22 px apart).
 * Fixture: `../layout/fixture/kit-expr18-labels-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { DESKTOP_1440, PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

const STORY = 'kit-expr18-labels'

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory(STORY, viewport, 'reduce', 'fine')
  await page.raw.waitForSelector(
    '[data-testid="k18-panes"] [data-slot="chart-pane"]:nth-child(2) svg.ts-chart',
  )
  await page.settle()
  return page
}

/** Each pane's plot: where it starts and how wide it is (the clip the engine draws the marks in). */
const plots = (page: LayoutPage): Promise<{ x: number; width: number }[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-testid="k18-panes"] [data-slot="chart-pane"]')].map(
      (p) => {
        const rect = p.querySelector('svg.ts-chart clipPath rect')!
        return { x: Number(rect.getAttribute('x')), width: Number(rect.getAttribute('width')) }
      },
    ),
  )

const texts = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const svg = document.querySelector('[data-testid="k18-panes"] svg.ts-chart')!
    const o = svg.getBoundingClientRect()
    return [...svg.querySelectorAll('text')].map((t) => {
      const r = t.getBoundingClientRect()
      return {
        key: t.getAttribute('data-ts-key') ?? '',
        text: t.textContent ?? '',
        l: r.left - o.left,
        r: r.right - o.left,
        t: r.top - o.top,
        b: r.bottom - o.top,
      }
    })
  })

/** Each value label's box and each value leader's hairline, in the chart's px. */
const valueMarks = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const svg = document.querySelector('[data-testid="k18-panes"] svg.ts-chart')!
    const o = svg.getBoundingClientRect()
    return [...svg.querySelectorAll('text, rect')].flatMap((e) => {
      const key = e.getAttribute('data-ts-key') ?? ''
      const leader =
        e.tagName === 'rect' && key.startsWith('bar-values-') && key.includes('-leader:')
      if (!leader && !(e.tagName === 'text' && key.startsWith('bar-values-'))) return []
      const r = e.getBoundingClientRect()
      return [
        {
          leader,
          text: e.textContent ?? '',
          l: r.left - o.left,
          r: r.right - o.left,
          t: r.top - o.top,
          b: r.bottom - o.top,
        },
      ]
    })
  })

describe('bar values and y ticks', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`${viewport.name}: no value label shares a row with a tick label it would read as one string with (n91)`, async () => {
      const all = await texts(await open(viewport))
      const ticks = all.filter((m) => m.key.startsWith('y-tick-label:'))
      const values = all.filter((m) => m.key.startsWith('bar-values-'))
      expect(values.length).toBeGreaterThan(0)
      for (const value of values)
        for (const tick of ticks) {
          // 1px: the DOM box is the face's line box, taller than the placer's 1.2 box, and holds no ink.
          const sameRow = value.t + 1 < tick.b && tick.t + 1 < value.b
          if (sameRow)
            expect(value.l - tick.r, `${value.text} beside ${tick.text}`).toBeGreaterThanOrEqual(48)
        }
    })
  }
})

describe('value leaders', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`${viewport.name}: no value's leader runs through another value label (a lifted value's hairline)`, async () => {
      const marks = await valueMarks(await open(viewport))
      const leaders = marks.filter((m) => m.leader)
      const labels = marks.filter((m) => !m.leader)
      expect(labels.length).toBeGreaterThan(0)
      // At 390 the fixture draws hairlines to lifted values; at 1800 none is lifted.
      if (viewport === PHONE) expect(leaders.length).toBeGreaterThan(0)
      for (const leader of leaders)
        for (const label of labels) {
          // 1px: the DOM box is the face's line box, taller than the placer's, and a leader sits 1px off its own label.
          const crosses =
            leader.l < label.r - 1 &&
            label.l + 1 < leader.r &&
            leader.t < label.b - 1 &&
            label.t + 1 < leader.b
          expect(crosses, `leader of ${label.text}`).toBe(false)
        }
    })
  }
})

for (const viewport of [WIDE, PHONE]) {
  describe(`stacked panes of one card, ${viewport.name}`, () => {
    test('two panes with different y labels share one plot x and width, so a date is on one x (n91)', async () => {
      const [spend, cache] = await plots(await open(viewport))
      expect(Math.abs(spend!.x - cache!.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(spend!.width - cache!.width)).toBeLessThanOrEqual(0.5)
    })
  })
}

const growth = (page: LayoutPage) =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-testid="k18-grow"] [data-slot="chart-pane"]')].map((p) => {
      const svg = p.querySelector('svg.ts-chart')!
      const o = svg.getBoundingClientRect()
      const lefts = [
        ...svg.querySelectorAll('text[data-ts-key^="y-tick-label"], text[data-ts-key^="ytitle"]'),
      ].map((t) => t.getBoundingClientRect().left - o.left)
      return {
        x: Number(svg.querySelector('clipPath rect')!.getAttribute('x')),
        left: Math.min(...lefts),
      }
    }),
  )

describe('the shared pane gutter after first layout', () => {
  for (const viewport of [PHONE, DESKTOP_1440]) {
    test(`${viewport.name}: ticks that get wider are not clipped, and the gutter narrows again`, async () => {
      const page = await open(viewport)
      const first = await growth(page)
      await page.raw.click('[data-testid="k18-grow-wide"]')
      await page.settle()
      const wide = await growth(page)
      for (const pane of wide) {
        expect(pane.left).toBeGreaterThanOrEqual(0)
        expect(Math.abs(pane.x - wide[0]!.x)).toBeLessThanOrEqual(0.5)
      }
      expect(wide[0]!.x).toBeGreaterThan(first[0]!.x)
      await page.raw.click('[data-testid="k18-grow-narrow"]')
      await page.settle()
      const narrow = await growth(page)
      expect(Math.abs(narrow[0]!.x - first[0]!.x)).toBeLessThanOrEqual(0.5)
    })
  }
})
