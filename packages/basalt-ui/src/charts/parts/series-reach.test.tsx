/**
 * The open series (reach-series): a band between two values, a custom series the page draws, a status
 * per datum on dots and bars, the axes switch, the right y axis and a reference value on the axis.
 * Read through the rendered DOM, never the engine's internals.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { Series, SeriesColor } from '../contract'
import { Bars } from './bars'
import { CartesianChart } from './cartesian'
import { Lines } from './lines'

type Row = { t: Date; lo: number | null; hi: number; v: number | null; s: 'ok' | 'late' | 'bad' }
const day = (d: number): Date => new Date(Date.UTC(2026, 8, d))
const data: Row[] = [1, 2, 3, 4, 5].map((d) => ({
  t: day(d),
  lo: d === 4 ? null : d - 3,
  hi: d + 3,
  v: d === 2 ? null : d * 2,
  s: d === 3 ? 'bad' : d === 5 ? 'late' : 'ok',
}))
const pair: SeriesColor = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
const x = { value: (d: Row): Date => d.t }
const band: Series<Row> = {
  mark: 'band',
  key: 'spread',
  label: 'Spread',
  color: pair,
  low: (d) => d.lo,
  high: (d) => d.hi,
}
const doc = (html: string): Document => {
  const out = document.implementation.createHTMLDocument('')
  out.body.innerHTML = html
  return out
}

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

describe('band', () => {
  const html = renderToString(<Lines label="Band" data={data} x={x} series={[band]} table />)
  const d = doc(html)

  test('draws an area between its edges; a datum without an edge breaks it', () => {
    expect(d.querySelectorAll('g[data-ts-key="spread-band"] path')).toHaveLength(2)
  })

  test('its table row reads low to high, and a datum without an edge reads nothing', () => {
    const cells = [...d.querySelectorAll('[data-basalt-chart-table] td')].map((c) => c.textContent)
    expect(cells[0]).toBe('-2 to 4')
    expect(cells[3]).toBe('')
  })

  test('the y domain holds the low edge below zero', () => {
    const ticks = [...d.querySelectorAll('[data-ts-key^="y-tick-label"]')].map((t) =>
      Number(t.textContent?.replace('−', '-')),
    )
    expect(Math.min(...ticks)).toBeLessThanOrEqual(-2)
  })
})

describe('custom series', () => {
  test('draw reads its own rows with a value and the series ink; its tooltip row is `y`', () => {
    const seen: { rows: number; ink: string }[] = []
    renderToString(
      <CartesianChart<Row>
        label="Custom"
        data={data}
        x={x}
        series={[
          {
            mark: 'custom',
            key: 'trend',
            label: 'Trend',
            color: pair,
            swatch: 'line',
            y: (r) => r.v,
            draw: CartesianChart.draw(({ rows, ink }) => {
              seen.push({ rows: rows.length, ink: ink() })
              return []
            }),
          },
        ]}
      />,
    )
    expect(seen.at(-1)).toEqual({
      rows: 4,
      ink: 'light-dark(var(--basalt-line), var(--basalt-line))',
    })
  })

  test('a legend toggle hides it: draw is not called while it is off', async () => {
    let calls = 0
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () => {
      root?.render(
        <CartesianChart<Row>
          label="Custom"
          data={data}
          x={x}
          series={[
            band,
            {
              mark: 'custom',
              key: 'trend',
              label: 'Trend',
              color: pair,
              swatch: 'line',
              y: (r) => r.v,
              draw: CartesianChart.draw(() => {
                calls += 1
                return []
              }),
            },
          ]}
        />,
      )
    })
    expect(calls).toBeGreaterThan(0)
    const button = el.querySelector<HTMLButtonElement>('[data-legend-key="trend"]')
    calls = 0
    await act(async () => button?.click())
    expect(button?.getAttribute('aria-pressed')).toBe('false')
    expect(calls).toBe(0)
  })
})

describe('paint', () => {
  const paint = (r: Row) =>
    r.s === 'bad'
      ? ({ tone: 'bad', label: 'Exhausted' } as const)
      : r.s === 'late'
        ? ({ tone: 'warn', label: 'At risk' } as const)
        : undefined

  test('a dot takes its state tone, the rest keep the series color, and each state is a legend key', () => {
    const d = doc(
      renderToString(
        <CartesianChart<Row>
          label="Dots"
          data={data}
          x={x}
          series={[{ mark: 'dot', key: 'v', label: 'Value', color: pair, y: (r) => r.v, paint }]}
        />,
      ),
    )
    const fills = [...d.querySelectorAll('g[data-ts-key^="v"] circle')].map((c) =>
      c.getAttribute('fill'),
    )
    expect(fills.filter((f) => f === 'var(--basalt-bad)')).toHaveLength(1)
    expect(fills.filter((f) => f === 'var(--basalt-warn)')).toHaveLength(1)
    const keys = [...d.querySelectorAll('[data-legend-key]')].map((b) => b.textContent)
    expect(keys).toEqual(['Value', 'Exhausted', 'At risk'])
  })

  test('a state toggled off in the legend draws none of its dots', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () => {
      root?.render(
        <CartesianChart<Row>
          label="Dots"
          data={data}
          x={x}
          series={[{ mark: 'dot', key: 'v', label: 'Value', color: pair, y: (r) => r.v, paint }]}
        />,
      )
    })
    const fills = (): (string | null)[] =>
      [...el.querySelectorAll('g[data-ts-key^="v"] circle')].map((c) => c.getAttribute('fill'))
    expect(fills()).toContain('var(--basalt-bad)')
    const chip = [...el.querySelectorAll<HTMLButtonElement>('[data-legend-key]')].find(
      (b) => b.textContent === 'Exhausted',
    )
    await act(async () => chip?.click())
    expect(chip?.getAttribute('aria-pressed')).toBe('false')
    expect(fills()).not.toContain('var(--basalt-bad)')
    expect(fills()).toContain('var(--basalt-warn)')
  })

  test('the series-colored dots draw first, so a state dot sits on top', () => {
    const first = (r: Row) =>
      r.t.getUTCDate() === 1 ? ({ tone: 'bad', label: 'Exhausted' } as const) : undefined
    const d = doc(
      renderToString(
        <CartesianChart<Row>
          label="Dots"
          data={data}
          x={x}
          series={[
            { mark: 'dot', key: 'v', label: 'Value', color: pair, y: (r) => r.hi, paint: first },
          ]}
        />,
      ),
    )
    const fills = [...d.querySelectorAll('g[data-ts-key^="v"] circle')].map((c) =>
      c.getAttribute('fill'),
    )
    expect(fills.at(-1)).toBe('var(--basalt-bad)')
  })

  test('a bar takes its state tone', () => {
    const html = renderToString(
      <Bars<Row>
        label="Bars"
        data={data}
        x={{ value: (r) => String(r.t.getUTCDate()) }}
        series={[{ mark: 'bar', key: 'v', label: 'Value', color: pair, y: (r) => r.hi, paint }]}
      />,
    )
    expect(html).toContain('color-mix(in srgb, var(--basalt-bad)')
    expect(html).toContain('color-mix(in srgb, var(--basalt-warn)')
  })
})

describe('axes', () => {
  const line: Series<Row> = { mark: 'line', key: 'v', label: 'V', color: pair, y: (r) => r.hi }
  const ticks = (html: string, axis: 'x' | 'y'): number =>
    doc(html).querySelectorAll(`[data-ts-key^="${axis}-tick-label"]`).length

  test("'none' draws no tick, grid or legend at 24 px", () => {
    const html = renderToString(
      <Lines label="Cell" data={data} x={x} height={24} axes="none" series={[line, band]} />,
    )
    expect(ticks(html, 'x') + ticks(html, 'y')).toBe(0)
    expect(html).not.toContain('data-ts-key="grid"')
    expect(html).not.toContain('data-basalt-chart-legend')
  })

  test("'x' keeps the x labels and drops the y axis and the legend at 72 px", () => {
    const html = renderToString(
      <Lines label="Tile" data={data} x={x} height={72} axes="x" series={[line, band]} />,
    )
    expect(ticks(html, 'x')).toBeGreaterThan(0)
    expect(ticks(html, 'y')).toBe(0)
    expect(html).not.toContain('data-basalt-chart-legend')
  })

  test("y on the right writes its labels from the plot's right edge, and `ticks` lists them", () => {
    const d = doc(
      renderToString(
        <Lines
          label="Right"
          data={data}
          x={x}
          y={{ side: 'right', ticks: [0, 4, 8] }}
          series={[line]}
        />,
      ),
    )
    const labels = [...d.querySelectorAll('[data-ts-key^="y-tick-label"]')]
    expect(labels.map((l) => l.textContent)).toEqual(['0', '4', '8'])
    expect(labels.every((l) => l.getAttribute('text-anchor') === 'start')).toBe(true)
  })

  test('a reference line on the axis writes its value as a strong tick', () => {
    const d = doc(
      renderToString(
        <Lines
          label="Alert"
          data={data}
          x={x}
          refLines={[{ value: 4.5, color: pair, onAxis: true }]}
          series={[line]}
        />,
      ),
    )
    const tick = d.querySelector('[data-ts-key="y-tick-label:number:4.5"]')
    expect(tick?.getAttribute('font-weight')).toBe('600')
  })

  test('a log y with a tick count keeps its decades beside a strong tick', () => {
    const wide = [1, 10, 100, 1000].map((v, i) => ({ ...data[0]!, t: day(i + 1), hi: v }))
    const d = doc(
      renderToString(
        <Lines
          label="Log"
          data={wide}
          x={x}
          y={{ scale: 'log', ticks: 5 }}
          refLines={[{ value: 50, color: pair, onAxis: true }]}
          series={[line]}
        />,
      ),
    )
    const values = [...d.querySelectorAll('[data-ts-key^="y-tick-label"]')].map((l) =>
      Number(l.getAttribute('data-ts-key')?.split(':').at(-1)),
    )
    expect(values).toContain(50)
    expect(values.filter((v) => v !== 50)).toEqual([1, 10, 100, 1000])
  })

  test('a listed y keeps every tick it lists beside a strong one near its end', () => {
    const d = doc(
      renderToString(
        <Lines
          label="Listed"
          data={data}
          x={x}
          y={{ ticks: [0, 4, 8] }}
          refLines={[{ value: 1, color: pair, onAxis: true }]}
          series={[line]}
        />,
      ),
    )
    const labels = [...d.querySelectorAll('[data-ts-key^="y-tick-label"]')]
    expect(labels.map((l) => l.textContent)).toEqual(['0', '1', '4', '8'])
  })
})

describe('marker', () => {
  test('a marker takes a status tone, a radius and no ring', () => {
    const html = renderToString(
      <Lines<Row>
        label="Marked"
        data={data}
        x={x}
        series={[
          {
            mark: 'line',
            key: 'v',
            label: 'V',
            color: pair,
            y: (r) => r.hi,
            getMarker: (r) => (r.s === 'bad' ? { tone: 'bad', r: 7, ring: false } : null),
          },
        ]}
      />,
    )
    const dot = doc(html).querySelector('g[data-ts-key="v-marker-0"] circle')
    expect(dot?.getAttribute('fill')).toBe('var(--basalt-bad)')
    expect(dot?.getAttribute('r')).toBe('7')
    expect(dot?.getAttribute('stroke')).toBeNull()
  })
})
