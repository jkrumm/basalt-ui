/**
 * Trial 3's chart defaults (`rc-t3-charts`): a ramp for `colorBy`, the data's extent on a line axis, a
 * held run on a sparkline, no end label on a tiny chart, a caption no line crosses, a band axis that
 * shortens a long name instead of dropping it.
 */
import { describe, expect, test } from 'bun:test'
import { xRefLabelSpots, xRefLineMarks } from './axis-gaps'
import { compileCartesian, cutKeepsNamesApart, fitToSlot, xGuide } from './core/compile'
import { resolveYDomain, xScaleFor } from './core/scales'
import { END_LABEL_MIN_PLOT_PX, endLabelPlan } from './labels'
import type { ChartSeries, PlotContext } from './types'

type Row = { t: number; price: number; score: number | null }
const rows: Row[] = [0, 1, 2, 3].map((i) => ({ t: i, price: 60_000 + i * 20, score: 10 * i }))
const price: ChartSeries<Row> = {
  key: 'price',
  label: 'Price',
  color: 'var(--basalt-chart-1)',
  getValue: (d) => d.price,
}
const score: ChartSeries<Row> = {
  key: 'score',
  label: 'Score',
  color: 'var(--basalt-chart-2)',
  getValue: (d) => d.score,
}
const colorBy = {
  value: (d: Row) => d.score,
  domain: [0, 100] as const,
  label: 'Score',
  ramp: ['var(--a)', 'var(--b)'] as readonly string[],
}

describe('a line axis draws the data extent', () => {
  test('cents on a five-figure price fill the plot, not a zero baseline', () => {
    const [lo, hi] = resolveYDomain(undefined, rows, [price], [], 5)
    expect(lo).toBeGreaterThan(59_900)
    expect(hi).toBeLessThan(60_200)
    expect(hi).toBeGreaterThanOrEqual(60_060)
  })

  test('data that stays positive never pads below zero', () => {
    const [lo] = resolveYDomain(
      undefined,
      [
        { t: 0, price: 2, score: 0 },
        { t: 1, price: 900, score: 0 },
      ],
      [price],
      [],
      5,
    )
    expect(lo).toBe(0)
  })

  test('a custom series, whatever its swatch, keeps zero', () => {
    expect(
      resolveYDomain(undefined, rows, [{ ...price, mark: 'line', custom: true }], [], 5)[0],
    ).toBe(0)
  })

  test('a bar, a dot or a custom mark on the axis keeps zero', () => {
    for (const mark of ['bar', 'dot'] as const) {
      expect(resolveYDomain(undefined, rows, [{ ...price, mark }], [], 5)[0]).toBe(0)
    }
    expect(resolveYDomain(undefined, rows, [price, { ...score, mark: 'bar' }], [], 5)[0]).toBe(0)
  })

  test('autoMinCeil: 0 asks a line for the zero baseline, a reference line stays inside', () => {
    expect(resolveYDomain({ autoMinCeil: 0 }, rows, [price], [], 5)[0]).toBe(0)
    const [lo] = resolveYDomain(undefined, rows, [price], [59_000], 5)
    expect(lo).toBeLessThanOrEqual(59_000)
  })
})

describe("a colorBy ramp that is another series' row adds no row of its own", () => {
  const content = (series: ChartSeries<Row>[]) => {
    const definition = compileCartesian<Row, number>({
      chartId: 'ramp',
      data: rows,
      x: (d) => d.t,
      series,
      marks: () => [],
    })
    const tooltip = definition.tooltip as unknown as {
      content: (p: unknown[]) => { rows: { label: string }[] }
    }
    const d = rows[2] as Row
    return tooltip.content([
      { xValue: d.t, datum: { series: series[0]?.key, x: d.t, datum: d, y: 1 } },
    ])
  }

  test('a score line colored by its own value reads once', () => {
    const labels = content([{ ...score, colorBy: { ...colorBy, ramp: 'good-bad' } }]).rows.map(
      (r) => r.label,
    )
    expect(labels).toEqual(['Score'])
    const both = content([score, { ...price, colorBy: { ...colorBy, ramp: 'good-bad' } }]).rows.map(
      (r) => r.label,
    )
    expect(both).toEqual(['Score', 'Price'])
  })

  test('a line colored by its own value keeps a ramp row that prints something else', () => {
    const graded = { ...colorBy, format: (n: number) => (n > 10 ? 'high' : 'low') }
    expect(content([{ ...score, colorBy: graded }]).rows.map((r) => r.label)).toEqual([
      'Score',
      'Score',
    ])
  })

  test('a line colored by another reading keeps the ramp row where both print one number', () => {
    // Row 2 has score 20: the two readings meet there alone.
    const meets = { ...price, getValue: (d: Row) => (d.t === 2 ? 20 : d.price) }
    expect(content([{ ...meets, colorBy }]).rows.map((r) => r.label)).toEqual(['Price', 'Score'])
  })

  test('a price colored by a score the chart does not draw keeps the ramp row', () => {
    const labels = content([{ ...price, colorBy }]).rows.map((r) => r.label)
    expect(labels).toEqual(['Price', 'Score'])
  })
})

describe('a chart under the end-label size names no line', () => {
  const plot = (plotHeight: number) =>
    ({
      rows: () => [0, 1, 2, 3].map((i) => ({ x: i, y: 1 + i, datum: i })),
      visible: [{ key: 'a', label: 'Only', mark: 'line' }],
      containerClass: 'wide',
      plotWidth: 500,
      plotHeight,
      width: 550,
      height: plotHeight + 40,
      y2: undefined,
      xFraction: (x: number) => x / 3,
      yDomain: [0, 5],
      data: [],
      highlighted: null,
      focused: null,
    }) as unknown as PlotContext<number>
  const lines = [{ key: 'a', label: 'Only', mark: 'line' }] as ChartSeries<number>[]

  test('a 28 px plot draws none, whichever naming it is given; a tall one draws its label', () => {
    for (const naming of ['auto', 'endLabels'] as const)
      expect(endLabelPlan(plot(28), lines, naming, [])).toEqual([])
    expect(endLabelPlan(plot(END_LABEL_MIN_PLOT_PX), lines, 'endLabels', [])).toHaveLength(1)
  })
})

describe('a rule caption no spot holds is drawn on a backing', () => {
  const lines = [{ x: 0.5, label: 'Halving', color: 'currentColor' }]
  const spots = (blocked: (() => boolean) | undefined) =>
    xRefLabelSpots({
      lines,
      fraction: (x) => x as number,
      plotWidth: 700,
      fontSize: 11,
      plotHeight: 300,
      blocked,
    })
  const marks = (blocked: (() => boolean) | undefined) =>
    xRefLineMarks({
      lines,
      fraction: (x) => x as number,
      top: 100,
      plotWidth: 700,
      plotHeight: 300,
      blocked,
      domain: [0, 100],
    })

  test('a clear spot has no backing and is not marked over', () => {
    expect(spots(() => false)[0]?.over).toBeUndefined()
    // The rule and its caption.
    expect(marks(() => false)).toHaveLength(2)
  })

  test('with every spot blocked the caption stays, over the marks, with a backing under its text', () => {
    expect(spots(() => true)[0]?.over).toBe(true)
    // The rule, the backing and the caption.
    expect(marks(() => true)).toHaveLength(3)
    // A log axis hands its decades and the way back to values: the backing is still there.
    expect(
      xRefLineMarks({
        lines,
        fraction: (x) => x as number,
        top: 100,
        plotWidth: 700,
        plotHeight: 300,
        blocked: () => true,
        domain: [0, 2],
        unwarp: (w) => 10 ** w,
      }),
    ).toHaveLength(3)
    // No domain to place a backing in: the caption alone, as before.
    expect(
      xRefLineMarks({
        lines,
        fraction: (x) => x as number,
        top: 100,
        plotWidth: 700,
        plotHeight: 300,
        blocked: () => true,
      }),
    ).toHaveLength(2)
  })
})

describe('a band axis shortens a long name instead of dropping it', () => {
  test('a name that fits is whole; one that overruns its slot ends in an ellipsis that fits', () => {
    expect(fitToSlot('Mon', 60)).toBe('Mon')
    const cut = fitToSlot('Infrastructure', 60)
    expect(cut.endsWith('\u2026')).toBe(true)
    expect(cut.length).toBeLessThan('Infrastructure'.length)
    expect(cut.length).toBeGreaterThan(3)
  })

  test('a cut that merges two names is refused; one that keeps them apart is taken', () => {
    const names = ['Dec 12', 'Dec 19']
    expect(
      cutKeepsNamesApart(
        names,
        (v) => v,
        (v) => `${v.slice(0, 3)}\u2026`,
      ),
    ).toBe(false)
    expect(
      cutKeepsNamesApart(
        names,
        (v) => v,
        (v) => `${v.slice(0, 6)}\u2026`,
      ),
    ).toBe(true)
  })

  test('a band axis keeps whole dates where cutting them would make two read alike', () => {
    const names = ['Dec 12', 'Dec 19', 'Dec 26', 'Jan 2', 'Jan 9', 'Jan 16']
    const guide = xGuide({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 270,
    }) as unknown as {
      axis: { ticks: { format: (v: string) => string } }
      wrapped: { axis: { ticks: { values: number[]; format: (v: number) => string } } }
    }
    const second = guide.wrapped.axis.ticks
    const printed = names.map((name, i) =>
      `${guide.axis.ticks.format(name)} ${second.format(second.values[i] as number)}`.trim(),
    )
    expect(printed).toEqual(names)
  })

  test('a slot too small for three characters leaves the name to the thinning', () => {
    expect(fitToSlot('Infrastructure', 14)).toBe('Infrastructure')
  })

  test('names that do not meet keep their whole text', () => {
    const names = ['Mon', 'Tue', 'Wed']
    const guide = xGuide({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 330,
    }) as { axis: { ticks: { format: (v: string) => string } } }
    for (const name of names) expect(guide.axis.ticks.format(name)).toBe(name)
  })

  test('one wide name beside narrow neighbours that it does not meet stays whole', () => {
    const names = ['Mon', 'Documentation-x', 'Wed', 'Thu']
    const guide = xGuide({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 390,
    }) as { axis: { ticks: { format: (v: string) => string } } }
    // Wider than its slot less the gap, yet clear of the short names beside it: the engine keeps it, so it stays whole.
    expect(guide.axis.ticks.format('Documentation-x')).toBe('Documentation-x')
  })

  test('single words too wide for their slot and for two rows are cut at 390', () => {
    const names = [
      'Infrastructure',
      'Documentation',
      'Observability',
      'Administration',
      'Communications',
      'Internationalisation',
      'Authentication',
      'Orchestration',
    ]
    const guide = xGuide({
      model: xScaleFor<string>(names, true),
      xTicks: undefined,
      cls: 'narrow',
      width: 330,
    }) as { axis: { ticks: { values: string[]; format: (v: string) => string } } }
    const { values, format } = guide.axis.ticks
    expect(values).toEqual(names)
    for (const name of names) expect(format(name).length).toBeLessThanOrEqual(name.length)
    expect(format('Infrastructure').endsWith('\u2026')).toBe(true)
  })
})
