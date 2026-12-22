/**
 * Issue 9725: end labels keep the order of their lines' end values, and no leader stands on the chart's
 * last x, where it reads as a spike of the line.
 */
import { describe, expect, test } from 'bun:test'
import { endLabelOffset, endLabelPlan } from './labels'
import type { ChartSeries, PlotContext } from './types'

const POINTS = 30

/** A plot of lines on a 0 to 30 domain, as much of a `PlotContext` as the end label plan reads. */
function plot(lines: readonly number[][], endRoom: boolean): PlotContext<number> {
  const visible = lines.map((_, i) => ({ key: String(i), label: `Series ${i}`, mark: 'line' }))
  return {
    rows: (key: string) => (lines[Number(key)] ?? []).map((y, i) => ({ x: i, y, datum: i })),
    visible,
    containerClass: 'wide',
    plotWidth: 1100,
    plotHeight: 240,
    width: 1150,
    height: 280,
    y2: undefined,
    xFraction: (x: number) => (x / (POINTS - 1)) * (endRoom ? 0.9 : 1),
    yDomain: [0, 30],
    data: [],
    highlighted: null,
    focused: null,
    endRoom,
  } as unknown as PlotContext<number>
}

/** A line from `from` to `to`, ending there. */
const run = (from: number, to: number): number[] =>
  Array.from({ length: POINTS }, (_, i) => from + ((to - from) * i) / (POINTS - 1))

/** Each label's centre in px from the plot's bottom, in the order of the series. */
const heights = (lines: readonly number[][], endRoom: boolean): number[] => {
  const ctx = plot(lines, endRoom)
  return endLabelPlan(ctx, ctx.visible as ChartSeries<number>[], 'endLabels', []).map(
    (l) => ((l.row.y as number) / 30) * 240 - endLabelOffset(l.anchor, l.side).dy - l.nudge,
  )
}

describe('two lines ending within a label height', () => {
  const ends = [3, 2]
  for (const endRoom of [true, false])
    for (const from of [
      [0, 8],
      [8, 0],
      [8, 8],
      [0, 0],
      [20, 1],
      [1, 20],
    ]) {
      test(`keep their order (from ${from.join(' and ')}, gutter ${endRoom})`, () => {
        const [upper, lower] = heights(
          [run(from[0] as number, ends[0] as number), run(from[1] as number, ends[1] as number)],
          endRoom,
        )
        expect(upper).toBeGreaterThan(lower as number)
      })
    }
})

describe('a year of days whose last week drops, both lines ending close', () => {
  const views = Array.from({ length: 365 }, (_, i) =>
    i > 360 ? 80 : Math.round(90 + Math.sin(i / 5) * 40 + (i % 7) * 6),
  )
  const lines = [views, views.map((v) => Math.round(v * 0.92))]
  test('keeps the labels in the order of the lines, over jagged lines', () => {
    const ctx = {
      ...plot(lines, false),
      plotWidth: 1230,
      plotHeight: 355,
      xFraction: (x: number) => x / 364,
      yDomain: [0, 164],
    } as PlotContext<number>
    const [upper, lower] = endLabelPlan(
      ctx,
      ctx.visible as ChartSeries<number>[],
      'endLabels',
      [],
    ).map((l) => ((l.row.y as number) / 164) * 355 - endLabelOffset(l.anchor, l.side).dy - l.nudge)
    expect(upper).toBeGreaterThan(lower as number)
  })
})

describe('a displaced label of a line ending on the last x', () => {
  test('draws no leader', () => {
    for (const endRoom of [true, false]) {
      const ctx = plot([run(20, 2), run(20, 2.2), run(20, 2.4)], endRoom)
      const plan = endLabelPlan(ctx, ctx.visible as ChartSeries<number>[], 'endLabels', [])
      expect(plan.some((l) => Math.abs(l.nudge) > 15)).toBe(true)
      expect(plan.filter((l) => l.leader !== undefined)).toEqual([])
    }
  })
})
