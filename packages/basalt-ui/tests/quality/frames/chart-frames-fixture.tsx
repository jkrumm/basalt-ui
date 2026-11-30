/**
 * The `chart-frames` fixture: one CartesianChart at a time, for the frame-time lane. Entry of
 * `chart-frames.test.ts`, which bundles it in memory and serves it. `window.__frames.mount(kind, n, renderer)`
 * unmounts the previous chart, renders one chart of `n` marks drawn from a seeded PRNG, and resolves once
 * the chart's `data-renderer` reads the requested renderer, its svg exists (and a canvas under it, for
 * `canvas`) and two animation frames have run.
 *
 * Kinds: `dots` (one dot series, a number x and y: a scatter), `bars` (one bar series over `n` category
 * keys on a band axis), `line` (one line series of `n` points).
 */
import type { ReactElement } from 'react'
import type { Root } from 'react-dom/client'
import { createRoot } from 'react-dom/client'
import { CartesianChart } from '../../../src/charts/parts/cartesian'

export type FrameKind = 'dots' | 'bars' | 'line'
export type FrameRenderer = 'svg' | 'canvas'

export type FramesApi = {
  mount(kind: FrameKind, n: number, renderer: FrameRenderer): Promise<void>
}

declare global {
  interface Window {
    // oxlint-disable-next-line eslint/no-underscore-dangle -- the probe global is named by the lane contract
    __frames: FramesApi
  }
}

type Row = { key: string; x: number; y: number }
type Request = { kind: FrameKind; n: number; renderer: FrameRenderer }

const blue = { light: '#0b6bcb', dark: '#5aa9f0' }
const HEIGHT = 360

/** mulberry32: the same `n` draws the same marks on every run, so the cells compare across runs. */
function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function rowsFor({ kind, n }: Request): Row[] {
  const rand = seeded(n)
  if (kind === 'dots')
    return Array.from({ length: n }, (_, i) => ({
      key: String(i),
      x: rand() * 1000,
      y: rand() * 1000,
    }))
  if (kind === 'bars')
    return Array.from({ length: n }, (_, i) => ({
      key: `c${i}`,
      x: i,
      y: Math.round(rand() * 1000),
    }))
  let walk = 50
  return Array.from({ length: n }, (_, i) => {
    walk += (rand() - 0.5) * 4
    return { key: String(i), x: i, y: walk }
  })
}

const byKey = { value: (d: Row): string => d.key }
const byX = { value: (d: Row): number => d.x }

const dotSeries = {
  mark: 'dot',
  key: 'v',
  label: 'Points',
  color: blue,
  y: (d: Row) => d.y,
} as const
const barSeries = {
  mark: 'bar',
  key: 'v',
  label: 'Count',
  color: blue,
  y: (d: Row) => d.y,
} as const
const lineSeries = {
  mark: 'line',
  key: 'v',
  label: 'Value',
  color: blue,
  y: (d: Row) => d.y,
} as const

function Plot(req: Request): ReactElement {
  const data = rowsFor(req)
  const label = `Frame-time ${req.kind} chart, ${req.n} marks`
  if (req.kind === 'bars')
    return (
      <CartesianChart
        label={label}
        data={data}
        x={byKey}
        series={[barSeries]}
        height={HEIGHT}
        renderer={req.renderer}
      />
    )
  if (req.kind === 'dots')
    return (
      <CartesianChart
        label={label}
        data={data}
        x={byX}
        series={[dotSeries]}
        height={HEIGHT}
        renderer={req.renderer}
      />
    )
  return (
    <CartesianChart
      label={label}
      data={data}
      x={byX}
      series={[lineSeries]}
      height={HEIGHT}
      renderer={req.renderer}
    />
  )
}

const host = document.createElement('div')
host.id = 'frames-host'
host.className = 'w-[1200px]'
document.body.append(host)
document.body.classList.add('bg-background')

let root: Root | null = null
const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()))

function drawn(renderer: FrameRenderer): boolean {
  const chart = host.querySelector<HTMLElement>('[data-renderer]')
  if (chart === null || chart.dataset['renderer'] !== renderer) return false
  if (chart.querySelector('svg.ts-chart') === null) return false
  return renderer === 'svg' || chart.querySelector('canvas') !== null
}

async function mount(kind: FrameKind, n: number, renderer: FrameRenderer): Promise<void> {
  root?.unmount()
  root = createRoot(host)
  root.render(<Plot kind={kind} n={n} renderer={renderer} />)
  while (!drawn(renderer)) await nextFrame()
  await nextFrame()
  await nextFrame()
}

// oxlint-disable-next-line eslint/no-underscore-dangle -- the probe global is named by the lane contract
window.__frames = { mount }
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
