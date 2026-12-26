/**
 * `CartesianChart` behaviour no kind test covers: the hidden summary and data table, `selection` on
 * click and Enter and inert on the server, custom `marks` and dot series.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { ChartStretch, Series, SeriesColor } from '../contract'
import { useChartFocus } from '../focus'
import {
  chartsIn,
  drag,
  key,
  mountRange,
  pointer,
  press,
  said,
  unmountRange,
  xOf,
  yOf,
} from '../../../tests/support/range'
import { toEngineSpec } from './cartesian-adapt'
import { chartSelection, indexMap } from './cartesian-selection'
import { CartesianChart, TABLE_MAX_POINTS, autoSummary } from './cartesian'

const pair = (v: string): SeriesColor => ({
  light: `var(--basalt-${v})`,
  dark: `var(--basalt-${v})`,
})
type Row = { t: number; v: number | null }
const rowsOf = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ t: Date.UTC(2026, 8, 1) + i * 86_400_000, v: i + 1 }))
const x = { value: (d: Row): Date => new Date(d.t) }
const v: Series<Row> = {
  mark: 'line',
  key: 'v',
  label: 'Volume',
  color: pair('line'),
  y: (d) => d.v,
}

describe('summary', () => {
  test('states min, max and last of the first series when none is given', () => {
    expect(autoSummary({ data: rowsOf(4), series: [v] })).toBe('Volume: min 1, max 4, last 4')
  })
  test('reports an empty series as no data, never a number', () => {
    expect(autoSummary({ data: [], series: [v] })).toBe('Volume: no data')
  })
  test('a series past the argument-spread limit still summarizes', () => {
    const big = rowsOf(200_000)
    expect(autoSummary({ data: big, series: [v] })).toBe('Volume: min 1, max 200k, last 200k')
  })
  test('a given summary wins and renders hidden but in the tree', () => {
    const html = renderToString(
      <CartesianChart label="V" data={rowsOf(4)} x={x} series={[v]} summary="Rising all week" />,
    )
    expect(html).toContain('Rising all week')
    expect(html).toContain('data-basalt-chart-summary')
  })
})

describe('table opt-in', () => {
  const tableOf = (n: number, table?: boolean): string =>
    renderToString(
      <CartesianChart
        label="V"
        data={rowsOf(n)}
        x={x}
        series={[v]}
        {...(table !== undefined && { table })}
      />,
    )
  const rows = (html: string): number => (html.match(/<tr>/g) ?? []).length

  test(`renders a hidden data table for ${TABLE_MAX_POINTS} points`, () => {
    const html = tableOf(TABLE_MAX_POINTS, true)
    expect(html).toContain('data-basalt-chart-table')
    expect(rows(html)).toBe(TABLE_MAX_POINTS + 1) // header row + one per point
    expect(html).toContain('<caption>V</caption>')
  })
  test('renders none above the cap', () => {
    expect(tableOf(TABLE_MAX_POINTS + 1, true)).not.toContain('data-basalt-chart-table')
  })
  test('is opt-in', () => {
    expect(tableOf(10)).not.toContain('data-basalt-chart-table')
  })
})

describe('selection', () => {
  const data = rowsOf(6)

  test('the engine controller proposes the datum on click and on Enter, and null on clear', () => {
    const calls: (Row | null)[] = []
    const controller = chartSelection(data, indexMap(data), {
      selected: null,
      onSelect: (d) => calls.push(d),
    })
    const row = { x: new Date(data[2]!.t), y: 3, series: 'v', datum: data[2]! }
    const point = { datum: row, xValue: row.x } as never
    controller.change(point, 'pointer')
    controller.change(point, 'keyboard')
    expect(calls).toEqual([data[2]!, data[2]!])
    // A blank-surface click clears only a selection that exists.
    const held = chartSelection(data, indexMap(data), {
      selected: data[2]!,
      onSelect: (d) => calls.push(d),
    })
    held.change(null, 'pointer')
    expect(calls.at(-1)).toBeNull()
  })

  test('the selected datum is drawn, and the server render is inert', () => {
    let called = 0
    const html = renderToString(
      <CartesianChart
        label="V"
        data={data}
        x={x}
        series={[v]}
        selection={{ selected: data[2]!, onSelect: () => called++ }}
      />,
    )
    expect(html).toContain('data-ts-key="selection')
    expect(called).toBe(0)
  })
})

describe('marks', () => {
  test('custom marks see datums of visible series and the plot height', () => {
    let seen: { rows: number; height: number; keys: string[] } | undefined
    renderToString(
      <CartesianChart
        label="V"
        data={rowsOf(5)}
        x={x}
        series={[v]}
        marks={(plot) => {
          seen = {
            rows: plot.rows('v').length,
            height: plot.plotHeight,
            keys: plot.visible.map((s) => s.key),
          }
          return []
        }}
      />,
    )
    expect(seen).toEqual({ rows: 5, height: expect.any(Number), keys: ['v'] })
  })

  test('a dot series with spread draws coincident dots apart', () => {
    const same: Row[] = [0, 1, 2].map(() => ({ t: Date.UTC(2026, 8, 1), v: 5 }))
    // The drawn centres of the three coincident dots, read off the server render.
    const centres = (spread?: 'x'): string[] => {
      const html = renderToString(
        <CartesianChart
          label="V"
          data={[...same, { t: Date.UTC(2026, 8, 30), v: 1 }]}
          x={x}
          y={{ domain: [0, 10] }}
          series={[
            {
              mark: 'dot',
              key: 'v',
              label: 'V',
              color: pair('dot'),
              y: (d) => d.v,
              ...(spread !== undefined && { spread }),
            },
          ]}
        />,
      )
      return [...html.matchAll(/<circle[^>]*cx="([^"]+)"/g)].slice(0, 3).map((m) => m[1] ?? '')
    }
    expect(new Set(centres()).size).toBe(1)
    expect(new Set(centres('x')).size).toBe(3)
  })

  test('custom marks get pixel positions on the axis scales', () => {
    let seen:
      | {
          x0: number | null
          x4: number | null
          off: number | null
          top: number
          bottom: number
          width: number
          height: number
        }
      | undefined
    renderToString(
      <CartesianChart
        label="V"
        data={rowsOf(5)}
        x={x}
        y={{ domain: [0, 10] }}
        series={[v]}
        marks={(plot) => {
          const first = rowsOf(5)[0]?.t ?? 0
          seen = {
            x0: plot.x(new Date(first)),
            x4: plot.x(new Date(first + 4 * 86_400_000)),
            off: plot.x('not a date'),
            top: plot.y(10),
            bottom: plot.y(0),
            width: plot.plotWidth,
            height: plot.plotHeight,
          }
          return []
        }}
      />,
    )
    expect(seen?.x0).toBe(0)
    expect(seen?.x4).toBeCloseTo(seen?.width ?? -1, 6)
    expect(seen?.off).toBeNull()
    expect(seen?.top).toBe(0)
    expect(seen?.bottom).toBeCloseTo(seen?.height ?? -1, 6)
  })

  test('an x zone is an x range with a y bound; a y zone stays a y band', () => {
    const spec = toEngineSpec({
      label: 'V',
      data: rowsOf(3),
      x,
      series: [v],
      zones: [
        { from: 1, to: 2, fill: 'var(--basalt-good)' },
        {
          axis: 'x',
          from: new Date(0),
          to: new Date(1),
          fill: 'var(--basalt-bad)',
          y: { from: 0, to: 5 },
          label: 'Window',
        },
        { axis: 'x', from: 'Mon', to: 'Tue', fill: 'var(--basalt-bad)' },
      ],
    })
    expect(spec.zones).toEqual([{ from: 1, to: 2, fill: 'var(--basalt-good)' }])
    expect(spec.xZones).toEqual([
      {
        from: new Date(0),
        to: new Date(1),
        fill: 'var(--basalt-bad)',
        y: { from: 0, to: 5 },
        label: 'Window',
      },
      { from: 'Mon', to: 'Tue', fill: 'var(--basalt-bad)', align: 'edge' },
    ])
  })

  test('a labelled x zone draws its band and its caption', () => {
    const host = document.createElement('div')
    const first = rowsOf(5)[0]?.t ?? 0
    host.innerHTML = renderToString(
      <CartesianChart
        label="V"
        data={rowsOf(5)}
        x={x}
        series={[v]}
        zones={[
          {
            axis: 'x',
            from: new Date(first + 86_400_000),
            to: new Date(first + 3 * 86_400_000),
            y: { from: 2, to: 4 },
            fill: 'var(--basalt-brand)',
            label: 'Window',
          },
        ]}
      />,
    )
    expect(host.querySelector('[data-ts-key="xzone-0"]')).not.toBeNull()
    expect(host.textContent).toContain('Window')
  })

  test('a dot series draws one dot per row with a value', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToString(
      <CartesianChart
        label="V"
        data={rowsOf(5)}
        x={x}
        series={[{ mark: 'dot', key: 'd', label: 'Dots', color: pair('accent'), y: (d) => d.v }]}
      />,
    )
    expect(host.querySelectorAll('g[data-ts-key="d"] circle').length).toBe(5)
  })
})

describe('a zone in the legend', () => {
  let root: ReturnType<typeof createRoot> | undefined
  afterEach(() => {
    act(() => root?.unmount())
    root = undefined
    document.body.innerHTML = ''
  })

  test('its toggle takes the band off the plot and brings it back', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () =>
      root?.render(
        <CartesianChart
          label="V"
          data={rowsOf(5)}
          x={x}
          series={[v]}
          zones={[
            {
              from: 2,
              to: 4,
              fill: 'var(--basalt-good)',
              legend: 'Normal',
              edge: { side: 'both', color: pair('good') },
            },
            { from: 4, to: 5, fill: 'var(--basalt-warn)' },
          ]}
        />,
      ),
    )
    const band = () => el.querySelector('[data-ts-key^="zone-0"]')
    const entry = [...el.querySelectorAll<HTMLButtonElement>('button[data-legend-key]')].find((b) =>
      b.textContent?.includes('Normal'),
    )
    expect(band()).not.toBeNull()
    await act(async () => entry?.click())
    expect(band()).toBeNull()
    expect(el.querySelector('[data-ts-key="zone-1"]')).not.toBeNull()
    await act(async () => entry?.click())
    expect(band()).not.toBeNull()
  })
})

describe('legend naming', () => {
  const dots: Series<Row> = {
    mark: 'dot',
    key: 'd',
    label: 'Spikes',
    color: pair('accent'),
    y: (d) => d.v,
  }
  const hideWide = (series: Series<Row>[]): boolean =>
    renderToString(<CartesianChart label="V" data={rowsOf(4)} x={x} series={series} />).includes(
      'data-hide-wide',
    )

  test('lines alone hand the legend to end labels at the wide class', () => {
    expect(hideWide([v, { ...v, key: 'w', label: 'Other' }])).toBe(true)
  })
  test('a dot series keeps the legend: end labels never name it', () => {
    expect(hideWide([v, dots])).toBe(false)
  })
})

describe('range', () => {
  afterEach(unmountRange)

  const HOUR = 3_600_000
  // 20:00 to 03:00, hourly.
  const hours: Row[] = Array.from({ length: 8 }, (_, i) => ({
    t: Date.UTC(2026, 8, 1, 20) + i * HOUR,
    v: i + 1,
  }))
  const at = (h: number): Date => new Date(Date.UTC(2026, 8, 1, 20) + h * HOUR)
  const n = hours.length

  type Seen = (ChartStretch<Date> | null)[]

  function Ranged(props: {
    seen: Seen
    start?: ChartStretch<Date>
    snap?: (x: Date) => ChartStretch<Date>
    picked?: (Row | null)[]
    focused?: boolean
  }) {
    const [value, setValue] = useState<ChartStretch<Date> | null>(props.start ?? null)
    const focus = useChartFocus(hours, { announce: (d) => String(d.v) })
    return (
      <CartesianChart<Row, Date>
        label="V"
        data={hours}
        x={x}
        series={[v]}
        {...(props.focused === true && { focus })}
        {...(props.picked && {
          selection: { selected: null, onSelect: (d: Row | null) => props.picked?.push(d) },
        })}
        range={{
          value,
          onChange: (next) => {
            props.seen.push(next)
            setValue(next)
          },
          ...(props.snap && { snap: props.snap }),
        }}
      />
    )
  }

  const mounted = async (
    props: Omit<Parameters<typeof Ranged>[0], 'seen'> = {},
  ): Promise<{ chart: HTMLElement; seen: Seen; px: (i: number) => number }> => {
    const seen: Seen = []
    const [chart] = chartsIn(await mountRange(<Ranged seen={seen} {...props} />))
    return { chart: chart!, seen, px: (i) => xOf(chart!, i, n) }
  }

  const veils = (chart: Element) => chart.querySelectorAll('[data-range-veil]').length
  const stretch = (a: number, b: number) => ({ from: at(a), to: at(b) })

  test('a chart without range renders the same markup as before', () => {
    const plain = renderToString(<CartesianChart label="V" data={hours} x={x} series={[v]} />)
    const none = renderToString(
      <CartesianChart label="V" data={hours} x={x} series={[v]} range={undefined} />,
    )
    expect(plain).not.toContain('data-basalt-range')
    expect(none).toBe(plain)
  })

  test('a drag marks whole buckets, paints once and commits on release only', async () => {
    const { chart, seen, px } = await mounted()
    const y = yOf(chart)
    await pointer(chart, 'pointerdown', px(2) + 3, y)
    await pointer(chart, 'pointermove', px(4) - 3, y)
    expect(seen).toEqual([])
    expect(veils(chart)).toBe(2)
    expect(said(chart)).toBe('22:00 to 01:00, 3 hours')
    await pointer(chart, 'pointerup', px(4) - 3, y)
    expect(seen).toEqual([stretch(2, 5)])
    expect(veils(chart)).toBe(2)
  })

  test('a drag leftwards marks the same stretch, and no click reaches the engine', async () => {
    const picked: (Row | null)[] = []
    const { chart, seen, px } = await mounted({ picked })
    await drag(chart, px(4), px(2))
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    chart.querySelector('svg')!.dispatchEvent(click)
    expect(seen).toEqual([stretch(2, 5)])
    expect(click.defaultPrevented).toBe(true)
    expect(picked).toEqual([])
  })

  test('snap marks the steps the page names', async () => {
    const two = (d: Date): ChartStretch<Date> => {
      const from = new Date(Math.floor(d.getTime() / (2 * HOUR)) * 2 * HOUR)
      return { from, to: new Date(from.getTime() + 2 * HOUR) }
    }
    const { chart, seen, px } = await mounted({ snap: two })
    await drag(chart, px(3), px(4))
    expect(seen).toEqual([stretch(2, 6)])
  })

  test('a press under 5 px stays a click', async () => {
    const { chart, seen, px } = await mounted()
    const y = yOf(chart)
    await pointer(chart, 'pointerdown', px(3), y)
    await pointer(chart, 'pointermove', px(3) + 4, y)
    await pointer(chart, 'pointerup', px(3) + 4, y)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    chart.querySelector('svg')!.dispatchEvent(click)
    expect(seen).toEqual([])
    expect(click.defaultPrevented).toBe(false)
  })

  test('a click beside the stretch and Escape clear it; a click inside keeps it', async () => {
    const { chart, seen, px } = await mounted({ start: stretch(2, 5) })
    await press(chart, px(3))
    expect(seen).toEqual([])
    await press(chart, px(7))
    expect(seen).toEqual([null])
    expect(veils(chart)).toBe(0)
    await drag(chart, px(2), px(4))
    await key(chart.querySelector('[data-range-handle]')!, 'Escape')
    expect(seen.at(-1)).toBeNull()
  })

  test('both edges move by pointer and by arrow', async () => {
    const { chart, seen, px } = await mounted({ start: stretch(2, 5) })
    const edge = (name: string) => chart.querySelector(`[data-range-handle="${name}"]`)!
    const y = yOf(chart)
    await pointer(edge('end'), 'pointerdown', px(4), y)
    await pointer(chart, 'pointermove', px(6), y)
    await pointer(chart, 'pointerup', px(6), y)
    expect(seen.at(-1)).toEqual(stretch(2, 7))
    await key(edge('start'), 'ArrowLeft')
    expect(seen.at(-1)).toEqual(stretch(1, 7))
    expect(edge('start').getAttribute('aria-valuetext')).toBeTruthy()
  })

  test('Shift and an arrow widen from the focused datum, Enter commits, Escape drops', async () => {
    const { chart, seen } = await mounted({ focused: true })
    const stop = chart.querySelector('[data-chart-focus]')!
    for (const _ of [0, 1, 2]) await key(stop, 'ArrowRight')
    await key(stop, 'ArrowRight', true)
    await key(stop, 'ArrowRight', true)
    expect(said(chart)).toBe('22:00 to 01:00, 3 hours')
    expect(seen).toEqual([])
    await key(stop, 'Enter')
    expect(seen).toEqual([stretch(2, 5)])
    await key(stop, 'ArrowLeft', true)
    await key(stop, 'Escape')
    expect(seen).toHaveLength(1)
    await key(stop, 'Escape')
    expect(seen.at(-1)).toBeNull()
  })

  test('Shift and an arrow widen a marked stretch from inside it', async () => {
    const { chart, seen } = await mounted({ focused: true, start: stretch(2, 5) })
    const stop = chart.querySelector('[data-chart-focus]')!
    // From rest the first arrow enters at the oldest datum: the fourth reaches 23:00.
    for (const _ of [0, 1, 2, 3]) await key(stop, 'ArrowRight')
    await key(stop, 'ArrowRight', true)
    await key(stop, 'Enter')
    expect(seen).toEqual([stretch(2, 6)])
  })

  test('a keyboard draft is dropped when focus leaves the chart', async () => {
    const { chart, seen } = await mounted({ focused: true })
    const stop = chart.querySelector('[data-chart-focus]')!
    await key(stop, 'ArrowRight')
    await key(stop, 'ArrowRight', true)
    expect(veils(chart)).toBe(2)
    await act(async () => {
      stop.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    })
    expect(veils(chart)).toBe(0)
    expect(seen).toEqual([])
  })

  test('a narrowed domain keeps a drag on the data it shows', async () => {
    const seen: Seen = []
    const [chart] = chartsIn(
      await mountRange(
        <CartesianChart<Row, Date>
          label="V"
          data={hours}
          x={{ ...x, domain: [at(2), at(5)] }}
          series={[v]}
          range={{ value: null, onChange: (next) => seen.push(next) }}
        />,
      ),
    )
    await drag(chart!, xOf(chart!, 1, 4), xOf(chart!, 3, 4) + 200)
    expect(seen).toEqual([stretch(3, 6)])
  })

  test('a plot that shows no datum marks nothing', async () => {
    const seen: Seen = []
    const [chart] = chartsIn(
      await mountRange(
        <CartesianChart<Row, Date>
          label="V"
          data={hours}
          x={{ ...x, domain: [at(100), at(200)] }}
          series={[v]}
          range={{ value: null, onChange: (next) => seen.push(next) }}
        />,
      ),
    )
    await drag(chart!, xOf(chart!, 1, 4), xOf(chart!, 3, 4))
    expect(seen).toEqual([])
    expect(said(chart!)).toBe('')
  })

  test('24 hours from the evening read as hours, not as a day', async () => {
    const long: Row[] = Array.from({ length: 30 }, (_, i) => ({ t: at(i).getTime(), v: i }))
    const [chart] = chartsIn(
      await mountRange(
        <CartesianChart
          label="V"
          data={long}
          x={x}
          series={[v]}
          range={{ value: null, onChange: () => {} }}
        />,
      ),
    )
    await drag(chart!, xOf(chart!, 0, 30), xOf(chart!, 23, 30))
    expect(said(chart!)).toContain('20:00')
    expect(said(chart!)).toContain('24 hours')
  })

  test('a release outside the chart leaves no press behind', async () => {
    const { chart, seen, px } = await mounted()
    const y = yOf(chart)
    await pointer(chart, 'pointerdown', px(2), y)
    await act(async () => {
      chart.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          clientX: px(5),
          clientY: y,
          pointerId: 1,
          pointerType: 'mouse',
          buttons: 0,
        }),
      )
    })
    expect(veils(chart)).toBe(0)
    expect(seen).toEqual([])
  })

  test('a tap marks one bucket, a second the stretch between; a moving finger marks nothing', async () => {
    const { chart, seen, px } = await mounted()
    await press(chart, px(2), 'touch')
    expect(seen).toEqual([stretch(2, 3)])
    expect(said(chart)).toBe('22:00 to 23:00, 1 hour')
    await press(chart, px(4), 'touch')
    expect(seen.at(-1)).toEqual(stretch(2, 5))
    await drag(chart, px(1), px(6), 'touch')
    expect(seen).toHaveLength(2)
    await press(chart, px(3), 'touch')
    expect(seen.at(-1)).toBeNull()
  })

  test('nothing changes the domain', async () => {
    const { chart, px } = await mounted()
    const ticks = () => chart.querySelector('svg .ts-chart__axes')?.textContent
    const before = ticks()
    await drag(chart, px(2), px(4))
    expect(ticks()).toBe(before)
  })
})
