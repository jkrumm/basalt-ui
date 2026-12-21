/**
 * The focus benchmark (reach-focus): 2,000 table rows linked to a chart, the pointer moving across the
 * chart. Each step publishes the hovered x on the chart's cursor, as the engine does under a pointer, and
 * counts what React renders for it: the table (a profiler around it), its rows (a counted cell) and the
 * time the step takes. The page holds the scope (`useFocusScope`); the card that reads the readout
 * subscribes (`useChartFocus(scope)`). The budget: a hover renders no row and not the table, entering
 * and leaving included; the store paints the rows it changes.
 *
 * `FOCUS_BENCH_WIRING=page` measures the other wiring, `useChartFocus(rows, …)` in the page: the page
 * renders on every hover, and the table with it. `FOCUS_BENCH_ROWS` and `FOCUS_BENCH_STEPS` size the run.
 */
import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { Profiler } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { settle } from '../../tests/support/settle'
import { installLayoutDoubles, restoreLayoutDoubles } from '../page/page.test-support'
import { col } from '../table/core/kinds'
import { useMemoryHandle } from '../table/core/state'
import { DataTable } from '../table/parts/data-table'
import { useDataTable } from '../table/use-data-table'
import type { DataTableInstance } from '../table/contract'
import { chartCursor } from './core/cursor'
import { useChartFocus, useFocusScope } from './focus'
import type { ChartFocus, FocusScope } from './focus'
import { CartesianChart } from './parts/cartesian'

const ROWS_N = Number(process.env['FOCUS_BENCH_ROWS'] ?? 2000)
const STEPS = Number(process.env['FOCUS_BENCH_STEPS'] ?? 20)
const PAGE_WIRING = process.env['FOCUS_BENCH_WIRING'] === 'page'

type Row = { id: string; at: number; v: number; name: string }
const ROWS: readonly Row[] = Array.from({ length: ROWS_N }, (_, i) => ({
  id: `r${i}`,
  at: i,
  v: (i * 37) % 100,
  name: `Row ${i}`,
}))
const COLOR = { light: '#0077bd', dark: '#5fb4f0' }
const ANNOUNCE = { announce: (d: Row) => `${d.name}: ${d.v}` }

let cells = 0
let tableRenders = 0
const c = col<Row>()
const COLUMNS = [
  c.text('name', { header: 'Name' }),
  c.cell('v', {
    header: 'Value',
    value: (row) => row.v,
    text: (v) => String(v),
    render: (v) => {
      cells += 1
      return String(v)
    },
    card: 'meta',
    priority: 1,
  }),
]
const counted = (): void => {
  tableRenders += 1
}

function useRows(): DataTableInstance<Row> {
  const state = useMemoryHandle()
  return useDataTable<Row>({
    id: 'focus-bench',
    label: 'Rows',
    columns: COLUMNS,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    state,
  })
}

/** The card that reads the focus: its readout and its chart render on a hover. */
function Card({ focus }: { focus: ChartFocus<Row> }): ReactElement {
  return (
    <div>
      <output data-readout="">{focus.readout('all rows', (d) => `${d.name}: ${d.v}`)}</output>
      <CartesianChart
        label="Value by row"
        data={ROWS}
        x={{ value: (d) => d.at }}
        series={[{ key: 'v', label: 'Value', color: COLOR, mark: 'line', y: (d) => d.v }]}
        cursor="focus-bench"
        focus={focus}
      />
    </div>
  )
}

function ScopedCard({ scope }: { scope: FocusScope<Row> }): ReactElement {
  return <Card focus={useChartFocus(scope)} />
}

/** The page holds the scope and renders nothing on a hover. */
function ScopedPage(): ReactElement {
  const scope = useFocusScope(ROWS, ANNOUNCE)
  const table = useRows()
  return (
    <div>
      <ScopedCard scope={scope} />
      <Profiler id="table" onRender={counted}>
        <DataTable table={table} focus={scope} />
      </Profiler>
    </div>
  )
}

/** The page reads the focus itself: it renders on every hover, and the table with it. */
function HandlePage(): ReactElement {
  const focus = useChartFocus(ROWS, ANNOUNCE)
  const table = useRows()
  return (
    <div>
      <Card focus={focus} />
      <Profiler id="table" onRender={counted}>
        <DataTable table={table} focus={focus} />
      </Profiler>
    </div>
  )
}

let root: ReturnType<typeof createRoot> | undefined
beforeEach(installLayoutDoubles)
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
  restoreLayoutDoubles()
})

const hover = (x: number | null): void =>
  chartCursor('focus-bench').setState(
    x === null ? null : { anchor: 'value', value: { x }, source: 'pointer', pinned: false },
  )

type Step = { rows: number; table: number; ms: number }

/** What one or more hover steps cost, per step. */
function measure(steps: readonly (number | null)[]): Step {
  const [rows, table, t] = [cells, tableRenders, performance.now()]
  for (const x of steps) act(() => hover(x))
  const n = steps.length
  return {
    rows: (cells - rows) / n,
    table: (tableRenders - table) / n,
    ms: (performance.now() - t) / n,
  }
}

const say = (s: Step): string => `${s.rows} rows, ${s.table} table renders, ${s.ms.toFixed(1)} ms`

describe('focus benchmark: 2,000 rows linked to a chart', () => {
  test('a hover across the chart renders no row and not the table', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    const t0 = performance.now()
    await act(async () => root?.render(PAGE_WIRING ? <HandlePage /> : <ScopedPage />))
    await settle({
      until: () =>
        expect(el.querySelectorAll('[data-slot="table-body"] [role="row"]').length).toBe(ROWS_N),
    })
    const mountMs = performance.now() - t0
    const rows = [...el.querySelectorAll('[data-slot="table-body"] [role="row"]')]
    expect(rows.length).toBe(ROWS_N)
    const readout = (): string | null | undefined => el.querySelector('[data-readout]')?.textContent
    const focused = (): string[] =>
      rows.filter((r) => r.hasAttribute('data-focused')).map((r) => r.textContent ?? '')
    const dimmed = (): number => rows.filter((r) => r.hasAttribute('data-dimmed')).length

    // Entering the chart dims every other row.
    const enter = measure([0])
    expect(readout()).toBe('Row 0: 0')
    expect(focused()).toEqual(['Row 00'])
    expect(dimmed()).toBe(ROWS_N - 1)

    const move = measure(Array.from({ length: STEPS }, (_, i) => (i + 1) * 7))
    const last = ROWS[STEPS * 7] as Row
    expect(readout()).toBe(`${last.name}: ${last.v}`)
    expect(focused()).toEqual([`${last.name}${last.v}`])
    expect(dimmed()).toBe(ROWS_N - 1)

    const leave = measure([null])
    expect(readout()).toBe('all rows')
    expect(focused()).toEqual([])
    expect(dimmed()).toBe(0)

    console.info(
      `[focus-bench] ${PAGE_WIRING ? 'page' : 'scope'} wiring, ${ROWS_N} rows, mount ${mountMs.toFixed(0)} ms; ` +
        `enter: ${say(enter)}; move: ${say(move)} per step; leave: ${say(leave)}`,
    )
    if (PAGE_WIRING) return
    for (const step of [enter, move, leave]) {
      expect(step.rows).toBe(0)
      expect(step.table).toBe(0)
    }
  }, 120_000)
})
