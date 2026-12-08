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
      <CardPhase phase={phase}>{() => <div style={{ height }}>Form</div>}</CardPhase>
    </Card>
  )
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
  await new Promise((resolve) => setTimeout(resolve, Math.max(panelMs, formMs) + 60))
  return errors
}
document.body.classList.add('bg-background')
