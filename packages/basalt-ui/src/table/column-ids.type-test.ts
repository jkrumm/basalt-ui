/**
 * Compile-time proof that a table's column ids are in its type (reach-table-types): `group.by`, the
 * state handle's sort, filter and rank ids, and a status column's filter values are checked against
 * the columns, and the codec is read off the same column list. One `@ts-expect-error` per bad line,
 * proven by `tsc --noEmit`; nothing runs.
 */
import { defineControls } from '../router/controls/define'
import { field } from '../router/controls/field'
import { col } from './core/kinds'
import { tableCodec } from './core/codec'
import { useDataTable } from './use-data-table'
import type {
  ColumnIdOf,
  ColumnKeysOf,
  FilterModel,
  KindColumn,
  StateHandle,
  TableRequest,
  TableState,
} from './contract'

type Booking = {
  id: string
  payee: string
  state: string
  amount: number
  days: Record<string, string | undefined>
}

const c = col<Booking>()
const DAYS = ['2026-11-01', '2026-11-02'] as const

const columns = [
  c.entity('payee', { filter: 'text' }),
  c.status('state', { options: ['open', 'paid'], filter: 'multi' }),
  c.money('amount', { currency: 'EUR', id: 'total' }),
  ...c.run('day', DAYS, {
    key: (d) => d,
    header: (d) => ({ label: d.slice(8), sub: 'Mo' }),
    column: (id, d) =>
      c.cell(id, { value: (r) => r.days[d], text: (v) => v, render: (v) => v, width: 4 }),
  }),
  c.actions([]),
]

type Ids = ColumnIdOf<typeof columns>
type Keys = ColumnKeysOf<typeof columns>

const ids: Ids[] = ['payee', 'state', 'total', 'day.2026-11-01']
// @ts-expect-error the `id` option renames the column: its key is no id
const byKey: Ids = 'amount'
// @ts-expect-error the actions column has no id a state may name
const actions: Ids = 'actions'

const schema = c.codec(columns, { defaults: { sort: [{ id: 'total', desc: true }] } })
// @ts-expect-error a codec default sorts by a column of the list
c.codec(columns, { defaults: { sort: [{ id: 'totl', desc: true }] } })
// @ts-expect-error URL grammar v1 has no default filters
c.codec(columns, { defaults: { filters: [] } })
const handle = {} as StateHandle<TableState<Keys>>
const codecOf: { fallback: TableState<Keys> } = tableCodec(schema)

// ── The request names only the columns ─────────────────────────────────────────────────────

const good: TableRequest<Keys> = {
  q: '',
  filters: [
    { id: 'state', op: 'anyOf', values: ['open'] },
    { id: 'day.2026-11-02', op: 'contains', values: ['x'] },
  ],
  sort: [{ id: 'payee', desc: false }],
  page: 1,
  pageSize: 10,
  ranks: { state: ['paid', 'open'] },
}
// @ts-expect-error a sort id is a column id
const badSort: TableRequest<Keys>['sort'] = [{ id: 'paye', desc: false }]
// @ts-expect-error a filter id is a column id
const badFilter: FilterModel<Keys> = { id: 'stat', op: 'anyOf', values: [] }
// @ts-expect-error a status column's filter holds its options
const badValue: FilterModel<Keys> = { id: 'state', op: 'anyOf', values: ['closed'] }
// @ts-expect-error a rank holds the column's options
const badRank: TableRequest<Keys>['ranks'] = { state: ['closed'] }

// ── useDataTable infers the ids from its columns ───────────────────────────────────────────

const base = { id: 't', label: 'T', data: [] as Booking[], getRowId: (b: Booking) => b.id }

export function Valid(): void {
  useDataTable({ ...base, columns, mode: { kind: 'client' }, group: { by: 'state' } })
  useDataTable({ ...base, columns, mode: { kind: 'client' }, state: handle })
  useDataTable({
    ...base,
    columns: [c.entity('payee'), c.status('state', { options: ['a', 'b'] })],
    mode: { kind: 'client' },
    group: { by: 'payee' },
  })
  // Loading: no data yet, `T` comes from the columns.
  useDataTable({
    id: 't',
    label: 'T',
    columns,
    data: undefined,
    getRowId: (b) => b.id,
    mode: { kind: 'client' },
    rowState: (b) => (b.amount === 0 ? { state: 'muted', text: 'No sales' } : undefined),
  })
  // A list spread into a wider one keeps every id.
  useDataTable({
    ...base,
    columns: [...columns, c.number('amount', { id: 'count' })],
    mode: { kind: 'client' },
    group: { by: 'count' },
  })
  // Columns named by data join the fixed ones the codec holds, as do fixed columns beyond it.
  const declared: Record<string, string> = { a: 'A' }
  const fixed = [c.entity('payee'), c.status('state', { options: ['open', 'paid'] })]
  const fixedSearch = defineControls({
    id: 't',
    scope: 'page',
    fields: { table: field.composite(tableCodec(c.codec(fixed))) },
  })
  useDataTable({
    ...base,
    columns: [...fixed, ...Object.keys(declared).map((key) => c.text('payee', { id: key }))],
    mode: { kind: 'client' },
    state: fixedSearch.field.table,
  })
  useDataTable({
    ...base,
    columns: [...fixed, c.number('amount', { id: 'count' })],
    mode: { kind: 'client' },
    state: fixedSearch.field.table,
  })
  // An explicit row type keeps the ids loose.
  useDataTable<Booking>({ ...base, columns, mode: { kind: 'client' }, group: { by: 'anything' } })
}

export function Invalid(): void {
  useDataTable({
    ...base,
    columns: [c.entity('payee'), c.money('amount', { currency: 'EUR' })],
    mode: { kind: 'client' },
    // @ts-expect-error inline columns keep their ids too
    group: { by: 'paye' },
  })
  useDataTable({
    ...base,
    columns: [...columns, c.number('amount', { id: 'count' })],
    mode: { kind: 'client' },
    // @ts-expect-error a spread list keeps its ids
    group: { by: 'cont' },
  })
  // @ts-expect-error group.by names a column of the table
  useDataTable({ ...base, columns, mode: { kind: 'client' }, group: { by: 'stat' } })
  const other = [c.entity('payee'), c.number('amount', { id: 'elsewhere' })]
  const otherHandle = {} as StateHandle<TableState<ColumnKeysOf<typeof other>>>
  // @ts-expect-error the codec holds a column the table does not have
  useDataTable({ ...base, columns, mode: { kind: 'client' }, state: otherHandle })
  useDataTable({
    ...base,
    columns,
    mode: { kind: 'client' },
    // @ts-expect-error a row state is closed to the tone set
    rowState: () => 'warn',
  })
}

const loose: readonly KindColumn<Booking>[] = columns

// ── A status or select option is a value of its field ──────────────────────────────────────

type Deal = { stage: 'lead' | 'won'; paused: 'yes' | null; owner: string }
const d = col<Deal>()
const label = (deal: Deal): string => deal.owner
const commit = (): undefined => undefined
const STAGES = ['lead', 'won'] as const
const OUTSIDE = ['lead', 'lost'] as const

export function Options(): void {
  d.status('stage', { options: STAGES })
  d.status('stage', { options: ['won'] })
  d.status('paused', { options: ['yes'] })
  d.status('owner', { options: ['anyone'] })
  d.status('stage', { id: 'second', options: ['won'], labels: { won: 'Won' } })
  d.select('stage', {
    label,
    options: STAGES,
    // The committed value is one of the options, not any string.
    commit: (_deal, value) => value satisfies Deal['stage'],
  })
  // @ts-expect-error 'lost' is no value of `stage`
  d.status('stage', { options: ['lead', 'lost'] })
  // @ts-expect-error a list declared elsewhere is checked too
  d.status('stage', { options: OUTSIDE })
  // @ts-expect-error a wider `string[]` does not say its options are values of the field
  d.status('stage', { options: [] as string[] })
  // @ts-expect-error 'no' is no value of `paused`
  d.status('paused', { options: ['no'] })
  // @ts-expect-error 'lost' is no value of `stage`
  d.select('stage', { label, options: ['lost'], commit })
}
export { ids, byKey, actions, codecOf, good, badSort, badFilter, badValue, badRank, loose }
