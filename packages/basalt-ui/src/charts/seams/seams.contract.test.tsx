/**
 * One contract test per consumer seam (`docs/v3/concepts/charts-cards-kanban.md` § 3), each named for
 * the prop it answers for, whether `applySeams` rewrites the spec for it or `toEngineSpec` or a mark
 * carries it.
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import type { CartesianChartBase, Series, SeriesColor } from '../contract'
import { CartesianChart } from '../parts/cartesian'
import { cssColor, toEngineSpec } from '../parts/cartesian-adapt'
import { applySeams } from '../seams'
import type { SeamProps } from '../seams'
import { plotScales } from './plot-scales'
import { boundedDomain, leftExtent } from './y-domain'
import type { GutteredSpec } from './y-gutter'

type Row = { t: Date; a: number | null; b: number | null }
const day = (i: number): Date => new Date(Date.UTC(2026, 8, i + 1))
const rowsOf = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ t: day(i), a: i + 1, b: (i + 1) * 2 }))
const pair = (v: string): SeriesColor => ({
  light: `var(--basalt-${v})`,
  dark: `var(--basalt-${v})`,
})
const x = { value: (d: Row): Date => d.t }

const a: Series<Row> = { mark: 'line', key: 'a', label: 'A', color: pair('line'), y: (d) => d.a }
const b: Series<Row> = { mark: 'line', key: 'b', label: 'B', color: pair('accent'), y: (d) => d.b }

/** The chart props of a seam case: `y` only when given (`exactOptionalPropertyTypes`). */
const chartProps = ({
  y,
  ...rest
}: SeamProps<Row>): CartesianChartBase<Row> & { label: string } => ({
  label: 'T',
  ...rest,
  ...(y !== undefined && { y }),
})

/** The v3 props through the adapter and the seams. */
const through = (props: SeamProps<Row>) => applySeams(toEngineSpec(chartProps(props)), props)
const base = (series: Series<Row>[], extra: Partial<SeamProps<Row>> = {}): SeamProps<Row> => ({
  data: rowsOf(4),
  x,
  series,
  ...extra,
})
const domainOf = (props: SeamProps<Row>): readonly [number, number] | undefined =>
  through(props).y?.domain

describe('seams', () => {
  test('format', () => {
    const out = through(base([{ ...a, format: (v, d) => `${v}@${d.t.getUTCDate()}` }]))
    expect(out.series[0]?.formatValue?.(5, rowsOf(3)[1]!)).toBe('5@2')
  })
  test('weight', () => {
    const out = through(
      base([
        { ...a, weight: 'quiet' },
        { ...b, weight: 'strong' },
      ]),
    )
    expect(out.series.map((s) => s.strokeWidth)).toEqual([1.25, 2.5])
  })
  test('dash', () => {
    const out = through(base([{ ...a, dash: true }, b]))
    expect(out.series.map((s) => s.dash)).toEqual(['dashed', undefined])
  })
  test('parent', () => {
    const out = through(base([a, { ...b, parent: 'a' }]))
    expect(out.series[1]?.parent).toBe('a')
  })
  test('legend and tooltip false', () => {
    const out = through(base([{ ...a, legend: false, tooltip: false }]))
    expect([out.series[0]?.legend, out.series[0]?.tooltip]).toEqual([false, false])
  })
  test('gaps', () => {
    const out = through(base([{ ...a, gaps: 'connect' }]))
    expect(out.series[0]?.gaps).toBe('connect')
  })
  test('note', () => {
    const out = through(base([{ ...a, note: '7-day mean' }]))
    expect(out.series[0]?.note).toBe('7-day mean')
  })
  test('role', () => {
    const out = through(base([a, { ...b, role: 'overlay' }]))
    expect(out.series.map((s) => s.role)).toEqual([undefined, 'overlay'])
  })
  test('axis', () => {
    const out = through(base([a, { ...b, axis: 'right' }]))
    expect(out.series[1]?.axis).toBe('right')
    expect(out.y2).toEqual({})
  })
  test('getMarker', () => {
    const out = through(
      base([{ ...a, getMarker: (d) => ((d.a ?? 0) > 1 ? { tone: 'bad' } : null) }]),
    )
    const [first, second] = rowsOf(2)
    expect(out.series[0]?.getMarker?.(first!)).toBeNull()
    expect(out.series[0]?.getMarker?.(second!)).toEqual({ color: 'var(--basalt-bad)' })
  })
  test('x.domain', () => {
    const domain = [day(0), day(9)] as const
    const out = through(base([a], { x: { ...x, domain } }))
    expect(out.xDomain).toEqual(domain)
  })
  test('y.domain', () => {
    // linewatch latency-band-chart.tsx:334: a function, here doubling the top of the data.
    expect(domainOf(base([a], { y: { domain: (e) => [0, e[1] * 2] } }))).toEqual([0, 8])
    // argo acwr-chart.tsx:154: autoMaxFloor 1.6 / autoMinCeil 0.6 around data inside [0.6, 1.6].
    const acwr = base([{ ...a, y: (d) => 0.8 + (d.a ?? 0) / 10 }], {
      y: { domain: { floor: 0.6, ceil: 1.6 } },
    })
    expect(domainOf(acwr)).toEqual([0.6, 1.6])
    // pad adds a share of the span above; the zero baseline of positive data stays put.
    const padded = domainOf(base([a], { y: { domain: { pad: 0.1 } } }))
    expect(padded?.[0]).toBe(0)
    expect(padded?.[1]).toBeCloseTo(4.4)
    // a fixed tuple and an absent domain are not the seam's business.
    expect(domainOf(base([a], { y: { domain: [0, 10] } }))).toEqual([0, 10])
    expect(domainOf(base([a]))).toBeUndefined()
    // a reversed answer falls back to the auto domain.
    expect(domainOf(base([a], { y: { domain: () => [5, 1] } }))).toBeUndefined()
  })
  test('y.gutter', () => {
    const out: GutteredSpec<Row> = through(base([a], { y: { gutter: 48 } }))
    expect(out.yGutter).toBe(48)
    const bad: GutteredSpec<Row> = through(base([a], { y: { gutter: -1 } }))
    expect(bad.yGutter).toBeUndefined()
  })
  test('plot.data', () => {
    const data = rowsOf(6)
    let seen: readonly Row[] = []
    renderToString(
      <CartesianChart
        label="T"
        data={data}
        x={x}
        series={[{ ...a, failed: true }]}
        marks={(plot) => {
          seen = plot.data
          return []
        }}
      />,
    )
    // every datum, raw, though the only series draws nothing
    expect(seen).toHaveLength(6)
    expect(seen[0]).toBe(data[0])
  })
  test('per-datum opacity', () => {
    const html = renderToString(
      <CartesianChart
        label="T"
        data={rowsOf(4)}
        x={x}
        series={[
          {
            mark: 'bar',
            key: 'a',
            label: 'A',
            color: pair('line'),
            y: (d) => d.a,
            opacity: (d) => (d.t.getTime() === day(2).getTime() ? 0.4 : 1),
          },
        ]}
      />,
    )
    expect(html).toContain(`color-mix(in srgb, ${cssColor(pair('line'))} 40%, transparent)`)
  })
  test('lone point', () => {
    const data = [null, 100, null].map((v, i) => ({ t: day(i), a: v, b: null }))
    const doc = document.implementation.createHTMLDocument('')
    doc.body.innerHTML = renderToString(<CartesianChart label="T" data={data} x={x} series={[a]} />)
    expect(doc.querySelectorAll('g[data-ts-key^="a-lone"] circle')).toHaveLength(1)
  })
  test('plot.scales', () => {
    // argo scatter-labels.ts:51: values to plot pixels and back, against both domains
    const s = plotScales({ plotWidth: 400, plotHeight: 200, yDomain: [0, 10] }, [100, 200])
    expect(s.x(150)).toBe(200)
    expect(s.y(10)).toBe(0)
    expect(s.y(0)).toBe(200)
    expect(s.xAt(s.x(120))).toBeCloseTo(120)
    expect(s.yAt(s.y(3))).toBeCloseTo(3)
    expect(plotScales({ plotWidth: 100, plotHeight: 50, yDomain: [5, 5] }, [1, 1]).x(1)).toBe(0)
  })
  test('a chart that uses no seam gets its spec back untouched', () => {
    const props = base([a])
    const spec = toEngineSpec(chartProps(props))
    expect(applySeams(spec, props)).toBe(spec)
  })
})

describe('y.domain helpers', () => {
  test('a stack spans from zero to its positive and negative totals', () => {
    const stack = (key: string, y: (d: Row) => number | null): Series<Row> => ({
      mark: 'bar',
      key,
      label: key,
      color: pair('line'),
      stack: 's',
      y,
    })
    const props = base([stack('p', (d) => d.a), stack('q', (d) => -(d.b ?? 0))])
    expect(leftExtent(props)).toEqual([-8, 4])
  })
  test('failed and right-axis series are not on the left axis', () => {
    const props = base([a, { ...b, failed: true }, { ...b, key: 'c', axis: 'right' }])
    expect(leftExtent(props)).toEqual([1, 4])
  })
  test('no finite value is no extent', () => {
    expect(leftExtent({ ...base([a]), data: [] })).toBeNull()
  })
  test('floor and ceil reach down and up, a pad does not lift a zero baseline', () => {
    expect(boundedDomain([2, 4], {})).toEqual([0, 4])
    expect(boundedDomain([-4, -2], {})).toEqual([-4, 0])
    expect(boundedDomain([2, 4], { floor: 1, ceil: 6 })).toEqual([1, 6])
  })
})
