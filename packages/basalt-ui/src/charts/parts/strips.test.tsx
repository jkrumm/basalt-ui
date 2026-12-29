/**
 * `Strips`: a dot per value, the middle half and the median with its figure from five values on, on a
 * linear and a log axis; and `Bars` with `under` series, drawn below the line and read as positive.
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Bars } from './bars'
import { asGiven, mirrorUnder } from './bars-under'
import { autoSummary } from './cartesian'
import type { BarsSeries } from './bars'
import { Strips } from './strips'
import { STATS_FROM, stripStats } from './strip-stats'

type Value = { row: string; v: number }
const values = (row: string, n: number): Value[] =>
  Array.from({ length: n }, (_, i) => ({ row, v: i + 1 }))

const draw = (data: readonly Value[], scale: 'linear' | 'log' = 'linear'): string =>
  renderToString(
    <Strips<Value>
      label="Strips"
      data={data}
      getRow={(d) => d.row}
      getValue={(d) => d.v}
      scale={scale}
      format={(v) => `${v}u`}
    />,
  )

const count = (html: string, key: string): number =>
  [...html.matchAll(new RegExp(`<circle[^>]*data-ts-key="${key}`, 'g'))].length

describe('stripStats', () => {
  test('under five values has no median', () => {
    expect(stripStats([1, 2, 3, 4])).toBeNull()
    expect(STATS_FROM).toBe(5)
  })

  test('quartiles are linear between neighbours', () => {
    expect(stripStats([5, 1, 3, 2, 4])).toEqual({ q1: 2, median: 3, q3: 4 })
    expect(stripStats([1, 2, 3, 4, 5, 6])).toEqual({ q1: 2.25, median: 3.5, q3: 4.75 })
  })
})

describe('Strips', () => {
  test.each([1, 5, 300])('%i values draw as many dots', (n) => {
    const html = draw(values('a', n))
    expect(count(html, 'dots')).toBe(n)
  })

  test('the median figure stands only from five values on', () => {
    expect(draw([...values('a', 5), ...values('b', 4)])).toContain('>3u</text>')
    expect(draw(values('b', 4))).not.toContain('median-figures:')
  })

  test('a log axis draws no value of 0 or less', () => {
    const html = draw([{ row: 'a', v: 0 }, ...values('a', 3)], 'log')
    expect(count(html, 'dots')).toBe(3)
  })
})

type Day = { day: string; seen: number; agents: number }
const DAYS: readonly Day[] = [{ day: 'Mon', seen: 4, agents: 9 }]
const INK = { light: 'var(--basalt-ink)', dark: 'var(--basalt-ink)' }

const bars = (underValues: boolean): string => {
  const series: readonly BarsSeries<Day>[] = [
    { mark: 'bar', key: 'seen', label: 'Seen', color: INK, y: (d) => d.seen, values: true },
    {
      mark: 'bar',
      key: 'agents',
      label: 'Agents',
      color: INK,
      y: (d) => d.agents,
      under: true,
      ...(underValues && { values: true }),
    },
  ]
  return renderToString(
    <Bars<Day> label="Who sees" data={DAYS} x={{ value: (d) => d.day }} series={series} table />,
  )
}

const written = (html: string): string[] =>
  [...html.matchAll(/<text data-ts-key="bar-values-y[^>]*>([^<]*)<\/text>/g)].map((m) => m[1] ?? '')

describe('Bars with a series under the line', () => {
  test('only the sum over the line is written, and the line is drawn', () => {
    const html = bars(false)
    expect(written(html)).toEqual(['4'])
    expect(html).toContain('under-line')
  })

  test('the sum under the line reads positive where its series asks', () => {
    expect(written(bars(true)).toSorted()).toEqual(['4', '9'])
  })

  test('no text of the chart reads a value under the line as negative', () => {
    expect(bars(true)).not.toMatch(/>[-−]\d/)
  })
})

describe('computations over a series under the line', () => {
  const rows: readonly Day[] = [
    { day: 'Mon', seen: 1, agents: 3 },
    { day: 'Tue', seen: 2, agents: 12 },
    { day: 'Wed', seen: 3, agents: 9 },
  ]
  const under: BarsSeries<Day> = {
    mark: 'bar',
    key: 'agents',
    label: 'Agents',
    color: INK,
    y: (d) => d.agents,
    under: true,
  }

  test('the summary reads the values as given', () => {
    const drawn = mirrorUnder([under], undefined, undefined, String)
    expect(autoSummary({ data: rows, series: drawn.series })).toBe('Agents: min 3, max 12, last 9')
  })

  test('the values a change is computed from are the given ones', () => {
    const drawn = mirrorUnder([under], undefined, undefined, String)
    const read = asGiven(drawn.series[0] as BarsSeries<Day>) as Extract<
      BarsSeries<Day>,
      { y: unknown }
    >
    expect(rows.map(read.y)).toEqual([3, 12, 9])
  })

  test('another series on the same axis keeps its minus sign', () => {
    const net: BarsSeries<Day> = { mark: 'line', key: 'net', label: 'Net', color: INK, y: () => -5 }
    const drawn = mirrorUnder([under, net], undefined, undefined, String)
    expect(drawn.series[1]?.format?.(-5, rows[0] as Day)).toBe('-5')
    expect(drawn.y?.format?.(-5)).toBe('5')
  })
})
