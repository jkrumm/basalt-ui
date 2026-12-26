/**
 * A line's highest and lowest captions go through the shared label pass against the host's boxes: a caption
 * under an event rule or on its line moves to a clear spot, one in open space keeps today's spot, and one with
 * no clear spot still draws (it keeps today's spot, never dropped).
 */
import { describe, expect, test } from 'bun:test'
import { BASALT } from '../tokens'
import { overlaps } from './label-place'
import { pathBoxes, ruleBoxes, withHostObstacles } from './label-obstacles'
import type { LabelBox } from './chart-labels'
import { extremeMarks, extremePlan } from './parts/lines-marks'
import type { ChartSeries, PlotContext } from './types'

const W = 300
const H = 140
const DOMAIN: [number, number] = [0, 12]
const WORDS = { high: 'High', low: 'Low' }
/** A point's depth in the plot's px, 0 at the top. */
const depth = (v: number): number => ((DOMAIN[1] - v) / (DOMAIN[1] - DOMAIN[0])) * H

function plotOf(values: readonly number[]): PlotContext<number> {
  const n = values.length
  return {
    rows: () => values.map((y, i) => ({ x: i, y, datum: y })),
    xFraction: (x: number) => x / (n - 1),
    plotWidth: W,
    plotHeight: H,
    yDomain: DOMAIN,
    locale: 'en-US',
    visible: [],
    highlighted: null,
    focused: null,
  } as unknown as PlotContext<number>
}

const series = {
  key: 'a',
  label: 'A',
  axis: 'left',
  area: false,
  extremes: true,
  getValue: (d: number) => d,
} as unknown as ChartSeries<number>

/** The line's boxes and the dot's box at a point: what a caption must clear. */
const lineBoxes = (values: readonly number[]): LabelBox[] =>
  pathBoxes([values.map((v, i) => ({ x: (i / (values.length - 1)) * W, y: depth(v) }))], 1.5)

const dotBox = (x: number, y: number): LabelBox => {
  const reach = BASALT.dotR + 1.5
  return { left: x - reach, top: y - reach, width: 2 * reach, height: 2 * reach }
}

// The highest point (10) sits mid-line; the low (2) at the start.
const VALUES = [2, 3, 4, 10, 4, 3, 2, 3]
const HIGH_X = (3 / 7) * W
const HIGH_Y = depth(10)

describe("a line's extreme captions take a clear spot", () => {
  test('a high point under an event rule and on its line gets a caption that meets neither', () => {
    const rule = ruleBoxes([{ value: 10, domain: DOMAIN }], { width: W, height: H })
    const host = [...rule, ...lineBoxes(VALUES)]
    const plan = withHostObstacles(
      () => host,
      () => extremePlan(plotOf(VALUES), series, WORDS),
    )
    const high = plan?.captions.find((c) => c.id === 'a-high')
    expect(high?.box).toBeDefined()
    if (high?.box === undefined) return
    // The engine centres the text on its y, so the box that was cleared is the box that is drawn.
    expect(high.box.top + high.box.height / 2).toBeCloseTo(HIGH_Y + high.dy, 6)
    for (const other of [...host, dotBox(HIGH_X, HIGH_Y)]) {
      expect(overlaps(high.box, other)).toBe(false)
    }
  })

  test("a high point in open space keeps today's spot: beside it, to the right", () => {
    const plan = extremePlan(plotOf(VALUES), series, WORDS)
    const high = plan?.captions.find((c) => c.id === 'a-high')
    expect(high?.anchor).toBe('start')
    expect(high?.dx).toBeCloseTo(8, 6)
    expect(high?.dy).toBeCloseTo(4, 0)
  })

  test('two series peaking at the same point get captions that do not overlap', () => {
    const first = extremePlan(plotOf(VALUES), series, WORDS)
    const second = extremePlan(plotOf(VALUES), { ...series, key: 'b' }, WORDS, first?.drawn)
    for (const a of first?.drawn ?? []) {
      for (const b of second?.drawn ?? []) expect(overlaps(a, b)).toBe(false)
    }
    expect(second?.captions.map((c) => c.box !== undefined)).toEqual([true, true])
  })

  test('with no clear spot the second series steps off the first caption, never hidden', () => {
    const everything: LabelBox = { left: -1000, top: -1000, width: 5000, height: 5000 }
    const taken: LabelBox[] = []
    const marks = withHostObstacles(
      () => [everything],
      () => [
        ...extremeMarks(plotOf(VALUES), series, WORDS, taken),
        ...extremeMarks(plotOf(VALUES), { ...series, key: 'b' }, WORDS, taken),
      ],
    )
    expect(marks).toHaveLength(6)
    expect(taken).toHaveLength(4)
    for (const [i, a] of taken.entries()) {
      for (const b of taken.slice(i + 1)) expect(overlaps(a, b)).toBe(false)
    }
  })

  test("a chart with no clear spot still draws both captions, at today's spot", () => {
    const everything: LabelBox = { left: -1000, top: -1000, width: 5000, height: 5000 }
    const marks = withHostObstacles(
      () => [everything],
      () => extremeMarks(plotOf(VALUES), series, WORDS),
    )
    // the dot and the two captions
    expect(marks).toHaveLength(3)
    const plan = withHostObstacles(
      () => [everything],
      () => extremePlan(plotOf(VALUES), series, WORDS),
    )
    expect(plan?.captions.map((c) => c.box)).toEqual([undefined, undefined])
  })
})
