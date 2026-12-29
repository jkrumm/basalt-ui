import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { settle } from '../../../tests/support/settle'
import { eventsByDatum, slotFocus } from '../core/compile'
import { slotsOf } from '../core/slots'
import { columnsOf } from '../range-model'
import { mirrorUnder } from './bars-under'
import { CartesianChart } from './cartesian'
import { apart, groupShift } from './mark-values'
import { stepRows } from './slot-marks'

const HOUR = 3_600_000
const T0 = Date.UTC(2026, 11, 29, 10)
type Row = { from: Date; to: Date }
/** A half hour, a whole hour, a quarter. */
const rows: Row[] = [
  { from: new Date(T0 - HOUR / 2), to: new Date(T0) },
  { from: new Date(T0), to: new Date(T0 + HOUR) },
  { from: new Date(T0 + HOUR), to: new Date(T0 + 1.25 * HOUR) },
]
const x = { value: (r: Row) => r.from, end: (r: Row) => r.to }

describe('a slot axis', () => {
  const slots = slotsOf(rows, x)!

  test('runs from the first start to the last end, a point in the middle of its slot', () => {
    expect(slots.extent).toEqual([rows[0]!.from, rows[2]!.to])
    expect(slots.mid(rows[1]!)).toEqual(new Date(T0 + HOUR / 2))
    expect(slots.startOf(slots.mid(rows[2]!))).toEqual(rows[2]!.from)
  })

  test('lists an event in the slot that holds it, the last end included', () => {
    const events = [-0.25, 0, 1.25].map((h) => ({ at: new Date(T0 + h * HOUR), label: String(h) }))
    const map = eventsByDatum({ data: rows, x: x.value, events, slot: slots.of })
    expect(rows.map((r) => map.get(r)?.map((e) => e.label))).toEqual([['-0.25'], ['0'], ['1.25']])
  })

  test('names the slot holding an x, the nearest one outside', () => {
    expect(slots.holding(slots.mid(rows[0]!))).toEqual({ from: rows[0]!.from, to: rows[0]!.to })
    expect(slots.holding(new Date(T0 + 5 * HOUR)).to).toEqual(rows[2]!.to)
    expect(slots.holding(new Date(T0 - 5 * HOUR)).from).toEqual(rows[0]!.from)
  })

  test('is none without an end or on a category x', () => {
    expect(slotsOf(rows, { value: x.value })).toBeUndefined()
    expect(slotsOf([{ a: 'Mon' }], { value: (r) => r.a, end: (r) => r.a })).toBeUndefined()
  })

  test('a column of a stretch is its slot, as wide as it is long', () => {
    const buckets = rows.map((r) => ({ from: r.from, to: r.to, xs: [slots.mid(r)] }))
    const columns = columnsOf(
      buckets,
      (v) => (((v as Date).getTime() - (T0 - HOUR / 2)) / HOUR) * 100,
      { left: 0, right: 175 },
      true,
    )
    expect(columns).toEqual([
      { left: 0, right: 50 },
      { left: 50, right: 150 },
      { left: 150, right: 175 },
    ])
  })
})

describe('labels of one x', () => {
  const gaps = (ys: (number | null)[]) =>
    ys
      .filter((y) => y !== null)
      .toSorted((a, b) => a - b)
      .map((y, i, all) => (i === 0 ? Infinity : y - (all[i - 1] as number)))

  test('stay where they are while apart', () => {
    expect(apart([20, 80], 100)).toEqual([20, 80])
  })

  test('are moved apart, inside the plot, in the order of their marks', () => {
    for (const wanted of [
      [50, 50, 50],
      [-10, 0, 4],
      [99, 100, 130],
      [90, 92, 20, 91],
    ]) {
      const placed = apart(wanted, 100)
      expect(Math.min(...gaps(placed))).toBeGreaterThanOrEqual(14)
      for (const y of placed) {
        expect(y).toBeGreaterThanOrEqual(5.5)
        expect(y).toBeLessThanOrEqual(94.5)
      }
    }
  })

  test('drop what the height has no row for', () => {
    expect(apart([1, 2, 3], 30).filter((y) => y !== null)).toHaveLength(2)
  })
})

describe('the focus of a slot axis', () => {
  const slots = slotsOf(rows, x)!
  const focus = slotFocus(rows, slots.of)
  // One pixel per minute: a line point at each slot's middle and two grouped bars painted off it.
  const px = (ms: number): number => (ms - T0) / 60_000
  const points = rows.flatMap((datum) => {
    const [from, to] = slots.of(datum)
    const mid = (from + to) / 2
    const quarter = (to - from) / 4
    const point = (series: string, x1: number, x2: number) => ({
      key: `${series}:${from}`,
      datum: { datum },
      xValue: new Date(mid),
      x1Value: new Date(x1),
      x2Value: new Date(x2),
      x: px((x1 + x2) / 2),
      y: 0,
    })
    const base = { datum: { datum }, xValue: new Date(mid), x: px(mid) }
    const anchor = { ...base, key: `s:${from}`, markId: 'basalt-slot-anchor', y: 0 }
    // The middle row draws nothing.
    if (datum === rows[1]) return [anchor]
    const line = { ...base, key: `l:${from}`, y: 1 }
    return [anchor, point('a', mid - 2 * quarter, mid), point('b', mid, mid + 2 * quarter), line]
  }) as unknown as Parameters<typeof focus.resolve>[0]
  const resolve = (x: number) =>
    focus.resolve(points, { x, y: 0, maxDistance: 1000 } as Parameters<typeof focus.resolve>[1])

  test('takes the slot that holds the pointer, every series of it or none', () => {
    for (const [at, row] of [
      [-1, 0],
      [1, 1],
      [59, 1],
      [61, 2],
    ] as const) {
      const got = resolve(at)
      expect(got).toHaveLength(row === 1 ? 1 : 4)
      expect((got[0]!.datum as { datum: Row }).datum).toBe(rows[row]!)
    }
  })

  test('steps one slot per arrow key', () => {
    const steps = focus.navigation!(points)
    expect(steps).toHaveLength(rows.length)
    for (const step of steps) expect(focus.group!(points, { point: step } as never)[0]).toBe(step)
  })
})

describe('grouped labels', () => {
  test('stand side by side over their bars, inside the body', () => {
    const shifts = [0, 1].map((i) => groupShift(i, 2, 0.2))
    expect(shifts[0]).toBeCloseTo(-shifts[1]!)
    expect(shifts[1]!).toBeGreaterThan(0.03)
    expect(shifts[1]!).toBeLessThan(0.1)
    expect(groupShift(0, 1, 0.2)).toBeCloseTo(0)
  })
})

describe('a slot with nothing drawn', () => {
  let root: ReturnType<typeof createRoot> | undefined
  afterEach(() => {
    act(() => root?.unmount())
    document.body.innerHTML = ''
  })

  test('hands the box tooltip its own datum', async () => {
    const data = rows.map((r, i) => ({ ...r, v: i === 1 ? null : 3 }))
    const headed: unknown[] = []
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () =>
      root?.render(
        <CartesianChart
          label="Jobs"
          data={data}
          x={{ value: (d) => d.from, end: (d) => d.to }}
          series={[{ key: 'v', label: 'Jobs', mark: 'bar', y: (d) => d.v }]}
          tooltip={{
            formatHeader: (d) => {
              headed.push(d)
              return d.from.toISOString()
            },
          }}
        />,
      ),
    )
    await settle()
    const plot = el.querySelector('[tabindex]') as Element
    for (let i = 0; i < 2; i++) {
      await act(async () => {
        plot.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      })
      await settle()
    }
    expect(headed.at(-1)).toBe(data[1])
  })
})

describe('what a slot says', () => {
  let root: ReturnType<typeof createRoot> | undefined
  afterEach(() => {
    act(() => root?.unmount())
    document.body.innerHTML = ''
  })

  test('rounds as its labels do, and leaves a band with a missing edge out', async () => {
    const data = rows.map((r) => ({ ...r, v: 16 / 3, low: null, high: 7 }))
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () =>
      root?.render(
        <CartesianChart
          label="Jobs"
          data={data}
          x={{ value: (d) => d.from, end: (d) => d.to }}
          series={[
            {
              key: 'range',
              label: 'Range',
              mark: 'band',
              high: (d) => d.high,
              low: (d) => d.low,
            },
            { key: 'v', label: 'Jobs', mark: 'bar', y: (d) => d.v },
          ]}
          tooltip={{ at: 'marks' }}
        />,
      ),
    )
    await settle()
    await act(async () => {
      el.querySelector('[tabindex]')?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      )
    })
    await settle()
    const said = el.querySelector('[data-basalt-chart-said]')?.textContent ?? ''
    expect(said).toMatch(/Jobs 5[.,]33$/)
    expect(said).not.toContain('Range')
  })

  test.each([
    ['its date, without a clock time', undefined, /^(?!.*22:00).*Jobs/],
    ['the header the caller writes', 'Week 45', /^Week 45, Jobs/],
  ])('names a day by %s', async (_, header, spoken) => {
    const days = [3, 4].map((d) => ({ at: new Date(Date.UTC(2026, 10, d - 1, 22)), v: d }))
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () =>
      root?.render(
        <CartesianChart
          label="Jobs"
          data={days}
          x={{ value: (d) => d.at }}
          series={[{ key: 'v', label: 'Jobs', mark: 'bar', y: (d) => d.v }]}
          tooltip={{ at: 'marks', ...(header && { formatHeader: () => header }) }}
        />,
      ),
    )
    await settle()
    await act(async () => {
      el.querySelector('[tabindex]')?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      )
    })
    await settle()
    const said = el.querySelector('[data-basalt-chart-said]')?.textContent ?? ''
    expect(said).toMatch(spoken)
  })
})

describe('an under series on a slot axis', () => {
  test('mirrors its dot for now with its bars', () => {
    const { series } = mirrorUnder(
      [{ key: 'v', label: 'Out', mark: 'bar', under: true, y: () => 2, now: 3 }],
      undefined,
      undefined,
      String,
    )
    expect(series[0]).toMatchObject({ now: -3 })
  })
})

describe('stepped rows', () => {
  const plot = (order: readonly number[]) =>
    order.map((i) => ({ datum: rows[i]!, x: rows[i]!.from, y: i, series: 's' }))
  const slots = slotsOf(rows, x)!
  const path = (order: readonly number[], connect?: boolean) =>
    stepRows(plot(order), slots.of, connect).map((r) => r.y)

  test('run forward in time whatever order the data is in', () => {
    expect(path([2, 0, 1])).toEqual([0, 0, 1, 1, 2, 2])
  })

  test('break over a stretch no slot covers, unless the gaps connect', () => {
    expect(path([0, 2])).toEqual([0, 0, null, 2, 2])
    expect(path([0, 2], true)).toEqual([0, 0, 2, 2])
  })
})
