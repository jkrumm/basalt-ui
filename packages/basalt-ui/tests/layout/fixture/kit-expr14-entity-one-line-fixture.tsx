/**
 * A list of long titles with `wrap: false`, one table per phone form, plain and stacked: the name holds one
 * line and ends in an ellipsis at every container width. `data-testid` is the table's id; `wraps` is the
 * control without the option, `tagged` a stacked record with a trailing tag. Entry of `table-entity-one-line.layout.test.ts`.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { col } from '../../../src/table/core/kinds'
import { DataTable } from '../../../src/table/parts/data-table'
import { useDataTable } from '../../../src/table/use-data-table'

type Issue = { id: string; name: string; state: string; project: string }
const ISSUES: readonly Issue[] = [
  {
    id: 'i1',
    name: 'Entity title cannot stay one line: the name wraps at container widths of 800 px and up, so a list of long titles never holds one row height in a table of records',
    state: 'Waiting',
    project: 'basalt-ui',
  },
  { id: 'i2', name: 'Short title', state: 'Ready', project: 'argo' },
]
const c = col<Issue>()

function Table({
  id,
  phone,
  stacked = false,
  wrap = false,
  cardsBelow,
}: {
  id: string
  phone: 'cards' | 'fields' | 'columns'
  stacked?: boolean
  wrap?: boolean
  cardsBelow?: 'always'
}): ReactElement {
  const table = useDataTable<Issue>({
    id,
    label: 'Issues',
    columns: [
      c.entity('name', {
        header: 'Issue',
        href: () => '#issue' as const,
        ref: () => '#8614',
        width: 'content',
        ...(stacked && { stacked: true, sub: () => 'filed by an agent' }),
        ...(!wrap && { wrap: false as const }),
      }),
      c.status('state', { header: 'State', options: ['Waiting', 'Ready'], card: 'value' }),
      c.text('project', { header: 'Project', card: 'meta' }),
    ],
    data: ISSUES,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone,
    ...(cardsBelow !== undefined && { cardsBelow }),
  })
  return (
    <div data-testid={id} className="min-w-0">
      <DataTable table={table} />
    </div>
  )
}

type Doc = {
  id: string
  name: string
  issuer: string
  kind: string
  date: string
  flag: string | null
}
const DOCS: readonly Doc[] = [
  {
    id: 'd1',
    name: 'Contribution statement for the supplementary health insurance 2026',
    issuer: 'Example Insurance AG',
    kind: 'Insurance',
    date: '2026-11-04',
    flag: 'File missing, Check issuer',
  },
  {
    id: 'd2',
    name: 'Annual tax certificate',
    issuer: 'Example Bank',
    kind: 'Tax',
    date: '2026-10-12',
    flag: null,
  },
]
const d = col<Doc>()

/** A two-line record with a trailing tag, as a list of documents draws it. */
function Tagged(): ReactElement {
  const table = useDataTable<Doc>({
    id: 'tagged',
    label: 'Documents',
    columns: [
      d.entity('name', {
        header: 'Document',
        priority: 1,
        stacked: true,
        sub: (r) => r.issuer,
        href: () => '#doc' as const,
        ref: (r) => (r.flag === null ? null : '#8614'),
        tag: (r) => (r.flag === null ? null : { label: r.flag, tone: 'warn' }),
      }),
      d.text('kind', { header: 'Kind', priority: 2, card: 'meta' }),
      d.date('date', { header: 'Date', priority: 1, card: 'meta' }),
    ],
    data: DOCS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  return (
    <div data-testid="tagged" className="min-w-0">
      <DataTable table={table} />
    </div>
  )
}

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-8 p-4 text-foreground">
      <Table id="cards" phone="cards" />
      <Table id="fields" phone="fields" />
      <Table id="columns" phone="columns" />
      <Table id="cards-stacked" phone="cards" stacked />
      <Table id="columns-stacked" phone="columns" stacked />
      <Table id="cards-always" phone="cards" cardsBelow="always" stacked />
      <Table id="wraps" phone="cards" wrap />
      <Tagged />
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
