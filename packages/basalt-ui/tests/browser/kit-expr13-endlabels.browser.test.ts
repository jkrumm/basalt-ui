/**
 * Expression cycle 13 kit fixes, the end label group (`v3-expr-13-kit-fixes` 4): an end label stays
 * by its line's end, or a leader joins the two, so a label never floats off the line it names. Fixture:
 * `../layout/fixture/kit-expr13-endlabels-fixture.tsx` (a research pool and a two-point batch stub, and four
 * lines that all end near the baseline).
 */
import { describe, expect, test } from 'vitest'
import { charts } from './expr13-support'
import type { Box, Chart } from './expr13-support'
import { PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }
const IDS = ['x13-stub', 'x13-cluster'] as const
/** The top of each chart's left axis, and where each series ends (its last value). */
const AXIS_TOP = { 'x13-stub': 100, 'x13-cluster': 60 } as const
const ENDS: Record<string, Record<string, number>> = {
  'x13-stub': { a: 62, e: 2 },
  'x13-cluster': { a: 3, b: 2, c: 4, d: 1.5 },
}
/** The lines that stop before the chart's last x: only theirs may take a leader (Issue 9725). */
const ENDS_EARLY = new Set(['x13-stub e'])
/** A label whose centre is this close to its line's end reads as the line's own, px. */
const NEAR_PX = 14

const STORY = 'kit-expr13-endlabels'

const measured = new Map<number, Promise<Chart[]>>()

function measure(viewport: Viewport): Promise<Chart[]> {
  const known = measured.get(viewport.width)
  if (known !== undefined) return known
  const found = (async () => {
    const page = await openStory(STORY, viewport, 'reduce', 'fine')
    await page.raw.waitForSelector('[data-testid="x13-stub"] svg.ts-chart')
    await page.settle()
    return charts(page, IDS)
  })()
  measured.set(viewport.width, found)
  return found
}

/** A value's y in a chart's px: the x axis is the bottom of the plot, the top grid line the top. */
function yOf(c: Chart, value: number): number {
  const top = c.marks.find(
    (m) => m.key === `y-grid:number:${AXIS_TOP[c.id as keyof typeof AXIS_TOP]}`,
  )
  const bottom = c.marks.find((m) => m.key === 'x-axis')
  if (top === undefined || bottom === undefined) throw new Error(`${c.id}: the axis is not drawn`)
  const max = AXIS_TOP[c.id as keyof typeof AXIS_TOP]
  return bottom.box.t - (value / max) * (bottom.box.t - top.box.t)
}

const centre = (box: Box): number => (box.t + box.b) / 2

describe('an end label stays by its line end, or a leader joins them', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`each end label is by its line's end or joined to it by a leader at ${viewport.width}`, async () => {
      const found = await measure(viewport)
      const off = found.flatMap((c) =>
        Object.entries(ENDS[c.id] ?? {}).flatMap(([key, value]) => {
          const label = c.marks.find((m) => m.key.startsWith(`${key}-end-label:`))
          if (label === undefined) return [`${c.id} ${key}: no end label`]
          const leader = c.marks.some((m) => m.key.startsWith(`${key}-end-leader:`))
          // A stalk on the last x reads as a spike of the line: that label is named by its color alone.
          if (!ENDS_EARLY.has(`${c.id} ${key}`))
            return leader ? [`${c.id} ${key}: a leader on the last x`] : []
          const distance = Math.abs(centre(label.box) - yOf(c, value))
          if (distance <= NEAR_PX) return []
          return leader
            ? []
            : [`${c.id} ${key}: ${Math.round(distance)} px from its end, no leader`]
        }),
      )
      expect(off).toEqual([])
    })
  }
})
