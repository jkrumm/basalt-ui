/**
 * The Console's Work screen reduced to its kit parts: a four-lane read-only board, the Issue table
 * (loaded, loading, failed), a failed stat strip and the table's toolbar. `data-testid` is
 * `"wk-board"`, `"wk-bones"`, `"wk-bar"`, `"wk-table"`, `"wk-loading"`, `"wk-error"`, `"wk-stats"`, `"wk-stats-cell"` and
 * `"wk-toolbar"`. Entry of `kit-work-console.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { Board } from '../../../src/cards/board'
import { KanbanCard } from '../../../src/cards/kanban-card'
import { StatCell } from '../../../src/cards/stat-cell'
import { StatGroup } from '../../../src/cards/stat-group'
import { PageBar } from '../../../src/page/page-bar'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { TableToolbar } from '../../../src/table/parts/toolbar'
import { useTableViews } from '../../../src/table/parts/views'
import { modelOf, useDataTable } from '../../../src/table/use-data-table'

type State = 'running' | 'waiting' | 'ready' | 'held'
const STATES: readonly State[] = ['running', 'waiting', 'ready', 'held']
const WORD: Record<State, string> = {
  running: 'Running',
  waiting: 'Waiting',
  ready: 'Ready',
  held: 'Held',
}
type Row = {
  id: string
  title: string
  state: State
  reason: string
  age: number
  project: string
  origin: string
  seat: string
}
const ROWS: readonly Row[] = STATES.map((state, i) => ({
  id: `w${i}`,
  title: 'Board, DataTable and StatGroup gaps seen on the Work screen',
  state,
  reason: 'lead',
  age: i + 1,
  project: 'software-factory',
  origin: 'factory',
  seat: 'sonnet high',
}))

const c = col<Row>()
const COLUMNS = [
  c.entity('title', { header: 'Issue', width: 'content', priority: 1, filter: 'text' }),
  c.status('state', { header: 'State', options: STATES, labels: WORD, priority: 1 }),
  c.status('reason', {
    header: 'Reason',
    options: ['lead'],
    labels: { lead: 'A lead works on it' },
    priority: 2,
    filter: 'multi',
  }),
  c.meter('age', { header: 'In state', max: () => 5, format: String, priority: 2, card: 'value' }),
  c.cell('project', {
    header: 'Project',
    value: (r) => r.project,
    text: (p) => p,
    render: (p) => p,
    priority: 2,
  }),
  c.status('origin', { header: 'Origin', options: ['factory'], priority: 3 }),
  c.cell('seat', {
    header: 'Seat',
    value: (r) => r.seat,
    text: (s) => s,
    render: (s) => s,
    priority: 3,
  }),
]

function Table({ id, phase }: { id: string; phase?: 'loading' | 'error' }): ReactElement {
  const table = useDataTable<Row>({
    id,
    label: 'Issues',
    columns: COLUMNS,
    data: phase === undefined ? ROWS : undefined,
    ...(phase === 'loading' && { phase: 'loading' as const }),
    ...(phase === 'error' && { phase: { tag: 'error' as const, retry: () => {} } }),
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={table} />
}

function Toolbar(): ReactElement {
  const table = useDataTable<Row>({
    id: 'wk-toolbar',
    label: 'Issues',
    columns: COLUMNS,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return <TableToolbar table={table} />
}

/** The list page's one view row: the saved-view tabs, `+ View` and `+ Filter` in a `PageBar`. */
function Bar(): ReactElement {
  const table = useDataTable<Row>({
    id: 'wk-bar',
    label: 'Issues',
    columns: COLUMNS,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  const views = useTableViews(table)
  return (
    <PageBar
      title="Work"
      tabs={views.tabs}
      search={views.search}
      controls={views.controls}
      settings={views.settings}
    />
  )
}

/** The Issue table drawn as a board, still loading: its skeleton lanes. */
function LoadingBoard(): ReactElement {
  const table = useDataTable<Row>({
    id: 'wk-bones',
    label: 'Issues',
    columns: [
      c.entity('title', { header: 'Issue' }),
      c.status('state', { header: 'State', options: STATES, labels: WORD, board: true }),
    ],
    phase: 'loading',
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    layouts: ['table', 'board'],
  })
  const model = modelOf(table)
  useEffect(() => {
    if (model.layout !== 'board') model.setLayout('board')
  })
  return <DataTable table={table} />
}

function Stats({ states }: { states?: 'cell' }): ReactElement {
  const phase = { tag: 'error' as const, message: 'Not loaded' }
  return (
    <StatGroup variant="strip" label="Open Issues by state" {...(states && { states })}>
      {STATES.map((s) => (
        <StatCell key={s} title={WORD[s]} value={null} phase={phase} sub="by state" />
      ))}
    </StatGroup>
  )
}

function BoardDemo(): ReactElement {
  return (
    <Board
      label="Issues by state"
      columns={STATES.map((id) => ({ id, label: WORD[id] }))}
      items={
        Object.fromEntries(STATES.map((s) => [s, ROWS.filter((r) => r.state === s)])) as Record<
          State,
          Row[]
        >
      }
      move="static"
      card={(r) => <KanbanCard id={r.id} title={r.title} move="static" />}
    />
  )
}

/** One part per page, picked by the document's `data-part`, so each is measured alone. */
function Fixture(): ReactElement {
  return (
    <main className="flex min-w-0 flex-col gap-8 p-4 text-foreground">
      <div data-testid="wk-bar" className="min-w-0">
        <Bar />
      </div>
      <div data-testid="wk-board" className="min-w-0">
        <BoardDemo />
      </div>
      <div data-testid="wk-bones" className="min-w-0">
        <LoadingBoard />
      </div>
      <div data-testid="wk-stats" className="min-w-0">
        <Stats />
      </div>
      <div data-testid="wk-stats-cell" className="min-w-0">
        <Stats states="cell" />
      </div>
      <div data-testid="wk-toolbar" className="min-w-0">
        <Toolbar />
      </div>
      <div data-testid="wk-table" className="min-w-0">
        <Table id="wk-table" />
      </div>
      <div data-testid="wk-loading" className="min-w-0">
        <Table id="wk-loading" phase="loading" />
      </div>
      <div data-testid="wk-error" className="min-w-0">
        <Table id="wk-error" phase="error" />
      </div>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
