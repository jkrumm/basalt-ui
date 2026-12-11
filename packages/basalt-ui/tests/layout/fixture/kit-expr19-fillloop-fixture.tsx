/**
 * A `DataPanel` with a table in a grid row a taller neighbour stretches: a card whose form mounts after
 * its skeleton, beside 30 rows under `bodySize={{ rows: 13 }}`. `window.load` mounts the page afresh
 * and returns what React threw. Entry of `kit-expr19-fillloop.layout.test.ts`.
 */
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { DataPanel } from '../../../src/cards/data-panel'
import { CardGrid } from '../../../src/page/card-grid'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'
import { Card, CardPhase } from '../../../src/ui/card'

type Row = { id: string; name: string; amount: string }
const ROWS: readonly Row[] = Array.from({ length: 30 }, (_, i) => ({
  id: `r${i}`,
  name: `Entry ${i}`,
  amount: `${i}`,
}))
const c = col<Row>()

export type Load = { form: number; panelMs: number; formMs: number; fill: boolean }

function useAfter(ms: number): boolean {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), ms)
    return () => clearTimeout(timer)
  }, [ms])
  return done
}

function Records({ ms, fill }: { ms: number; fill: boolean }): ReactElement {
  const phase = useAfter(ms) ? 'ready' : 'loading'
  const table = useDataTable<Row>({
    id: 'fillloop',
    label: 'Records',
    columns: [c.entity('name'), c.text('amount')],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    bodyRows: 12,
  })
  return (
    <DataPanel
      title="Records"
      phase={phase}
      bodySize={{ rows: 13 }}
      body={() => <DataTable table={table} height={fill ? 'fill' : 'auto'} />}
    />
  )
}

function Form({ ms, height }: { ms: number; height: number }): ReactElement {
  const phase = useAfter(ms) ? 'ready' : 'loading'
  return (
    <Card>
      <CardPhase phase={phase}>
        {() => (
          <div data-form style={{ height }}>
            Form
          </div>
        )}
      </CardPhase>
    </Card>
  )
}

const frame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()))

/** Frames the box holds one height for before the load counts as done. */
const STILL = 6
/**
 * The one wall-clock guard: a page that draws no frame for this long is wedged. Every drawn frame
 * restarts it, so a slow runner that draws a frame every second or two is never called unsettled.
 */
const IDLE_MS = 10_000
/** A box that still changes after this many frames is an update loop, not a slow load (a healthy one holds in about 10). */
const MAX_FRAMES = 120

/** Resolves true once the next frame draws, false when none draws within IDLE_MS. */
async function nextFrame(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const idle = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), IDLE_MS)
  })
  const drawn = await Promise.race([frame().then(() => true as const), idle])
  clearTimeout(timer)
  return drawn
}

/** Names the part that never mounted, or that the box still changes. */
function stuckCause(mount: HTMLElement): string {
  if (mount.querySelector('[data-slot="data-panel-rows"]') === null)
    return 'panel box never mounted'
  if (mount.querySelector('[data-form]') === null) return 'form never mounted'
  return 'box still changing'
}

/**
 * Waits for the answer, never for a time: the whole-rows measure runs from a `ResizeObserver`, which a
 * browser delivers with a frame, so the load is done when the box has held still for STILL frames.
 * A load that stops settling is an error that tells the two causes apart: no frame for IDLE_MS means
 * the browser stopped drawing, MAX_FRAMES frames without a still box means a part never mounted or the box keeps changing height.
 */
async function settled(mount: HTMLElement, errors: string[]): Promise<void> {
  const heights: number[] = []
  let frames = 0
  let still = 0
  const seen = () => heights.slice(-8).join(' ') || 'none read'
  while (still < STILL && errors.length === 0) {
    if (!(await nextFrame())) {
      errors.push(
        `not settled: no frame in ${IDLE_MS} ms after ${frames} frames, box heights ${seen()}`,
      )
      return
    }
    frames++
    const box = mount.querySelector('[data-slot="data-panel-rows"]')
    if (box !== null && mount.querySelector('[data-form]') !== null) {
      const height = box.getBoundingClientRect().height
      still = height === heights.at(-1) ? still + 1 : 0
      heights.push(height)
    }
    if (frames >= MAX_FRAMES && still < STILL) {
      errors.push(`not settled: ${stuckCause(mount)} after ${frames} frames, box heights ${seen()}`)
      return
    }
  }
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')

const host = window as unknown as {
  basaltMountFixture: () => Promise<void>
  load: (load: Load) => Promise<string[]>
}
host.basaltMountFixture = async () => {}

let unmount: (() => void) | undefined
host.load = async ({ form, panelMs, formMs, fill }) => {
  unmount?.()
  const errors: string[] = []
  const mount = document.createElement('div')
  container.replaceChildren(mount)
  const keep = (error: unknown): void => void errors.push(String(error))
  const root = createRoot(mount, { onUncaughtError: keep, onCaughtError: keep })
  unmount = () => root.unmount()
  root.render(
    <main className="p-4 text-foreground">
      <CardGrid min="regular">
        <Form ms={formMs} height={form} />
        <Records ms={panelMs} fill={fill} />
      </CardGrid>
    </main>,
  )
  await settled(mount, errors)
  return errors
}
document.body.classList.add('bg-background')
