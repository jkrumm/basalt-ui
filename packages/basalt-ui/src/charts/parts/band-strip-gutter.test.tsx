/**
 * A `BandStrip` stacked with a `Bars` chart over one x axis: with the same left gutter, both plots start and
 * end on the same pixel columns.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { BandStrip } from './band-strip'
import { Bars } from './bars'
import { ChartPanes } from './chart-panes'
import { settle } from '../../../tests/support/settle'

type Slot = { t: string; v: number }
const data: Slot[] = Array.from({ length: 12 }, (_, i) => ({ t: `s${i}`, v: 10_000 * (i + 1) }))
const x = { value: (d: Slot) => d.t }
const fill = { light: 'var(--basalt-good)', dark: 'var(--basalt-good)' }

const bars = (gutter?: number): React.ReactElement => (
  <Bars
    label="Load"
    height={200}
    data={data}
    x={x}
    series={[{ mark: 'bar', key: 'v', label: 'V', y: (d: Slot) => d.v, color: fill }]}
    {...(gutter !== undefined && { y: { gutter } })}
  />
)
const strip = (gutter?: number): React.ReactElement => (
  <BandStrip
    label="State"
    height={40}
    data={data}
    x={x}
    states={[{ key: 'up', label: 'Up', color: fill }]}
    getBand={() => ({ state: 'up' })}
    {...(gutter !== undefined && { y: { gutter } })}
  />
)

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

/** The left and right pixel column of each chart's plot, read from the engine's clip rect. */
async function columns(node: React.ReactNode): Promise<[number, number][]> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => {
    root?.render(node)
  })
  await act(async () => settle())
  return [...el.querySelectorAll('svg clipPath rect')].map((r) => {
    const left = Number(r.getAttribute('x'))
    return [left, left + Number(r.getAttribute('width'))]
  })
}

describe('BandStrip y gutter', () => {
  test("a strip with a chart's gutter starts and ends on the chart's columns", async () => {
    const [chart, under] = await columns(
      <>
        {bars(48)}
        {strip(48)}
      </>,
    )
    expect(chart?.[0]).toBe(48)
    expect(under).toEqual(chart!)
  })

  test("a strip in a card's panes takes the gutter the chart above it reports", async () => {
    const [chart, under] = await columns(
      <ChartPanes
        box={{ height: 400, phase: 'ready' }}
        panes={[{ chart: () => bars() }, { chart: () => strip() }]}
      />,
    )
    // A real gutter, not the strip's own 4 px inset.
    expect(chart?.[0]).toBeGreaterThan(20)
    expect(under).toEqual(chart!)
  })
})
