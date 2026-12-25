/**
 * What a hover and a resize may cost, counted: the followers of one pointer move share one read of the page's
 * chart boxes (`followsChart` asks per tick label), and a resize compiles a chart once, on the measured plot.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { hoverPlot } from '../../tests/support/hover-plot'
import { settle } from '../../tests/support/settle'
import * as compile from './core/compile'
import { chartCursor } from './core/cursor'
import { CartesianChart } from './parts/cartesian'

type Row = { at: number; v: number }
const ROWS: readonly Row[] = Array.from({ length: 50 }, (_, i) => ({ at: i, v: (i * 37) % 100 }))
const COLOR = { light: '#0077bd', dark: '#5fb4f0' }
const X = { value: (d: Row) => d.at }
const SERIES = [
  { key: 'v', label: 'Value', color: COLOR, mark: 'line', y: (d: Row) => d.v },
] as const
const CHARTS = 4
const GROUP = 'hover-cost'

/** Every live observer's callback, called with the size a resize gives the chart. */
const observers = new Set<ResizeObserverCallback>()
class ResizeDouble {
  private readonly callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }
  observe(): void {
    observers.add(this.callback)
  }
  unobserve(): void {}
  disconnect(): void {
    observers.delete(this.callback)
  }
}
const resizeTo = async (width: number): Promise<void> => {
  const entries = [{ contentRect: { width, height: 200 } }] as unknown as ResizeObserverEntry[]
  await act(async () => {
    for (const callback of Array.from(observers))
      callback(entries, undefined as unknown as ResizeObserver)
  })
  await settle()
}

const realObserver = globalThis.ResizeObserver
let root: ReturnType<typeof createRoot> | undefined
beforeEach(() => {
  globalThis.ResizeObserver = ResizeDouble as unknown as typeof ResizeObserver
})
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  chartCursor(GROUP).setState(null)
  document.body.innerHTML = ''
  observers.clear()
  globalThis.ResizeObserver = realObserver
})

async function mount(charts: number): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () =>
    root?.render(
      Array.from({ length: charts }, (_, i) => (
        <CartesianChart
          key={i}
          label={`Chart ${i}`}
          data={ROWS}
          x={X}
          series={SERIES}
          cursor={GROUP}
          height={200}
        />
      )),
    ),
  )
  await settle()
  return el
}

describe('what a hover and a resize cost', () => {
  test('one published state reads each chart box once, however many charts follow', async () => {
    const el = await mount(CHARTS)
    const roots = [...el.querySelectorAll('[data-chart-id]')]
    expect(roots.length).toBe(CHARTS)
    let reads = 0
    for (const chart of roots) {
      const real = chart.getBoundingClientRect.bind(chart)
      chart.getBoundingClientRect = () => {
        reads += 1
        return real()
      }
    }
    let states = 0
    const stop = chartCursor(GROUP).subscribe(() => (states += 1))
    await hoverPlot(el.querySelector('svg.ts-chart'))
    stop()
    expect(states).toBe(1)
    expect(reads).toBe(CHARTS)
  })

  test('a resize compiles a chart once', async () => {
    const compiles = spyOn(compile, 'compileCartesian')
    try {
      await mount(1)
      await resizeTo(800)
      compiles.mockClear()
      await resizeTo(500)
      expect(compiles).toHaveBeenCalledTimes(1)
    } finally {
      compiles.mockRestore()
    }
  })
})
