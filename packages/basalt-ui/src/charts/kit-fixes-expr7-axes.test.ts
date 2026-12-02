/**
 * Expression cycle 7 (`v3-expr-7-kit-fixes` 6): a time axis keeps its labels apart, a long band label
 * neither crowds its neighbours nor shrinks the plot, and a y axis that draws a zone puts ticks on
 * the zone's edges.
 */
import { describe, expect, test } from 'bun:test'
import type { ChartSeries } from './types'
import { compileCartesian, xGuide } from './core/compile'
import { xScaleFor } from './core/scales'

const DAY = 86_400_000

type Row = { t: Date; v: number }
const line: ChartSeries<Row> = {
  key: 'v',
  label: 'V',
  color: 'var(--basalt-line)',
  mark: 'line',
  getValue: (d) => d.v,
}
const days: Row[] = Array.from({ length: 28 }, (_, i) => ({
  t: new Date(Date.UTC(2026, 8, 27) + i * DAY),
  v: (i % 7) - 3,
}))

type Scales = {
  x: { axis: { tickLabels: { thin: { minGap: number } } } }
  y: { axis: { ticks: { values?: number[] } } }
}
const scalesOf = (extra: object, width = 700): Scales =>
  compileCartesian<Row, Date>({
    chartId: 'expr7-axes',
    locale: 'en',
    data: days,
    x: (d) => d.t,
    series: [line],
    marks: () => [],
    ...extra,
  }).chart({ width, height: 300, defaultTheme: {} as never }).scales as unknown as Scales

describe('x tick labels keep their air', () => {
  test('a time axis asks the engine for 8 px between two labels, at 390 as at 1800', () => {
    for (const width of [390, 1800])
      expect(scalesOf({}, width).x.axis.tickLabels.thin.minGap).toBe(8)
  })
})

describe('y ticks on the edges of a zone', () => {
  const zone = { from: -4, to: 4, fill: 'var(--basalt-ink)', axisSide: 'left' as const }
  const ticks = (extra: object, domain: [number, number] = [-10, 10]): number[] =>
    scalesOf({ y: { domain }, ...extra }).y.axis.ticks.values ?? []

  test('the zone edges are ticks and the round ticks beside them give way', () => {
    const values = ticks({ zones: [zone] })
    expect(values).toContain(-4)
    expect(values).toContain(4)
    expect(values).not.toContain(-5)
    expect(values).not.toContain(5)
    expect(values).toContain(0)
    expect(values).toContain(-10)
  })

  test('without a zone the ticks are the engine round ones', () => {
    expect(scalesOf({ y: { domain: [-10, 10] } }).y.axis.ticks.values).toBeUndefined()
  })

  test('an edge on the domain end, or past it, adds nothing', () => {
    expect(ticks({ zones: [{ ...zone, from: -10, to: Number.POSITIVE_INFINITY }] })).toEqual([])
  })

  test('a tick list the page wrote is its own', () => {
    expect(ticks({ zones: [zone], y: { domain: [-10, 10], ticks: [-10, -5, 0, 5, 10] } })).toEqual([
      -10, -5, 0, 5, 10,
    ])
  })
})

describe('a band label wider than its slot', () => {
  // A name too long for its slot is cut to an ellipsis (`fitToSlot`), so it is shorter than the slot; only a label the cut leaves too wide is right-aligned.
  const names = ['Mon', 'Tue', 'Wed', 'customer-support-triage-assistant-v2']
  const model = xScaleFor(names, true)
  const guide = (width: number | undefined) =>
    xGuide({ model, xTicks: undefined, cls: 'narrow', width }) as unknown as {
      axis: {
        ticks: { format: (v: string) => string }
        tickLabels: {
          anchor: (c: { value: string }) => string | undefined
          dx: (c: { value: string }) => number | undefined
        }
      }
    }

  test('is cut to an ellipsis inside its slot, so it cannot hang over the plot edge and shrink the plot', () => {
    const { ticks, tickLabels } = guide(390).axis
    const { anchor, dx } = tickLabels
    const long = { value: names[3] as string }
    const cut = ticks.format(long.value)
    expect(cut.endsWith('\u2026')).toBe(true)
    expect(cut.length).toBeLessThan(long.value.length)
    expect(anchor(long)).toBeUndefined()
    expect(dx(long)).toBeUndefined()
    expect(ticks.format('Wed')).toBe('Wed')
    expect(anchor({ value: 'Wed' })).toBeUndefined()
    expect(dx({ value: 'Wed' })).toBeUndefined()
    expect(guide(undefined).axis.tickLabels.anchor(long)).toBeUndefined()
  })
})
