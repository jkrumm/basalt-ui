/**
 * `c.cell` end to end through `useDataTable`: an own cell sorts, filters by range and by its words,
 * counts its facets under its words, groups under them with a reduce, prints a footer, exports and
 * reads in the phone card what its `text` writes, and a codec names it by its filter.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { installLayoutDoubles, restoreLayoutDoubles } from '../../page/page.test-support'
import type { DataTableInstance, DateRangeLike, TableRequest, UseDataTable } from '../contract'
import { cardFace } from '../layouts/model'
import { DataTable } from '../parts/data-table'
import { footerValue } from '../parts/footer-model'
import { modelOf, useDataTable } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { tableCodec } from './codec'
import { CellMeta, CellStack } from './cell-parts'
import { checkSchema } from './kinds-codec'
import { col } from './kinds'
import { specOf } from './kinds-spec'

beforeEach(installLayoutDoubles)
afterEach(() => {
  cleanup()
  restoreLayoutDoubles()
})

type Account = { name: string; country: string }
type Row = { id: string; account: Account; spend: number; budget: number; seen: Date | null }

const ROWS: Row[] = [
  {
    id: 'a',
    account: { name: 'Acme', country: 'DE' },
    spend: 40,
    budget: 100,
    seen: new Date('2026-11-02T10:00:00Z'),
  },
  { id: 'b', account: { name: 'Bolt', country: 'FR' }, spend: 900, budget: 1000, seen: null },
  {
    id: 'c',
    account: { name: 'Acme', country: 'DE' },
    spend: 260,
    budget: 400,
    seen: new Date('2026-11-20T10:00:00Z'),
  },
]

const Picker: DateRangeLike = () => null
const c = col<Row>()
const COLUMNS = [
  c.cell('account', {
    value: (r) => r.account,
    text: (v) => v.name,
    render: (v) => <CellMeta items={[v.name, v.country]} />,
    filter: 'multi',
    group: true,
    card: 'title',
    priority: 1,
  }),
  c.cell('spend', {
    value: (r) => r.spend,
    text: (v) => `€${v}`,
    render: (v, r) => (
      <CellStack text={`€${v}`} sub={`${Math.round((v / r.budget) * 100)}% of budget`} />
    ),
    filter: 'range',
    bounds: [0, 1000],
    aggregate: { fn: 'sum', draw: (n) => `€${n}` },
    align: 'end',
  }),
  c.cell('seen', {
    value: (r) => r.seen,
    text: (v) => v.toISOString().slice(0, 10),
    render: (v) => v.toISOString().slice(0, 10),
    filter: 'range',
    picker: Picker,
  }),
]

const REQUEST: TableRequest = { q: '', filters: [], sort: [], page: 1, pageSize: 25 }

function Subject({
  request,
  options = {},
  seen,
}: {
  request?: Partial<TableRequest> | undefined
  options?: Partial<UseDataTable<Row>> | undefined
  seen: (t: DataTableInstance<Row>) => void
}): ReactElement {
  const t = useDataTable<Row>({
    id: 'cell-seam',
    label: 'Accounts',
    columns: COLUMNS,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    state: {
      use: () =>
        [
          { v: 1, request: { ...REQUEST, ...request }, display: { visibility: {} } },
          () => undefined,
        ] as never,
    },
    ...options,
  } as UseDataTable<Row>)
  seen(t)
  return <DataTable table={t} />
}

function mount(request?: Partial<TableRequest>, options?: Partial<UseDataTable<Row>>) {
  let instance: DataTableInstance<Row> | undefined
  render(<Subject request={request} options={options} seen={(t) => (instance = t)} />)
  if (instance === undefined) throw new Error('no table')
  return { table: instance.table, model: modelOf(instance) as TableModel<Row> }
}

const ids = (model: TableModel<Row>): string[] => model.rows.map((row) => row.id)

describe('c.cell sorts', () => {
  test('a number by its value, an object by its text, an absent value last', () => {
    expect(ids(mount({ sort: [{ id: 'spend', desc: true }] }).model)).toEqual(['b', 'c', 'a'])
    cleanup()
    expect(ids(mount({ sort: [{ id: 'account', desc: true }] }).model)).toEqual(['b', 'a', 'c'])
    cleanup()
    expect(ids(mount({ sort: [{ id: 'seen', desc: true }] }).model).at(-1)).toBe('b')
  })
})

describe('c.cell filters', () => {
  test('a range over a number value', () => {
    const { model } = mount({ filters: [{ id: 'spend', op: 'range', values: ['100', '500'] }] })
    expect(ids(model)).toEqual(['c'])
  })

  test('a range of calendar days over a Date value', () => {
    const { model } = mount({ filters: [{ id: 'seen', op: 'range', values: ['2026-11-10', ''] }] })
    expect(ids(model)).toEqual(['c'])
    expect(model.domainOf('seen').kind).toBe('day')
  })

  test('multi matches its words, and the checklist counts under them', () => {
    const { model } = mount({ filters: [{ id: 'account', op: 'anyOf', values: ['Acme'] }] })
    expect(ids(model)).toEqual(['a', 'c'])
    cleanup()
    const all = mount().model
    expect([...(all.facetsOf('account') ?? new Map())]).toEqual([
      ['Acme', 2],
      ['Bolt', 1],
    ])
  })
})

describe('c.cell groups, reduces and prints its footer', () => {
  test('groups under its words, with the declared reduce on the group and the footer', () => {
    const { model } = mount(undefined, { group: { by: 'account' } } as Partial<UseDataTable<Row>>)
    expect(model.groupable('account')).toBe(true)
    expect(model.groupable('spend')).toBe(false)
    const groups = model.items.flatMap((item) => (item.type === 'group' ? [item.value] : []))
    expect(groups).toEqual(['Acme', 'Bolt'])
    // the heading writes the group's words, never the first member's render with its row facts
    const heading = document.querySelector('[data-group] [role="cell"]:not(:empty)')
    expect(heading?.textContent).toStartWith('Acme')
    expect(heading?.textContent).not.toContain('DE')
    expect(model.aggregateOf('spend')).toBe('sum')
    expect(model.aggregatesOf('spend')).toContain('mean')
    const spec = model.specs.find((s) => s.id === 'spend')
    if (spec === undefined) throw new Error('no spend')
    expect(footerValue(spec, { kind: 'client', rows: model.matched })).toEqual({
      kind: 'number',
      value: 1200,
    })
    expect(document.querySelector('[data-slot="table-footer"]')?.textContent).toContain('€1200')
  })
})

describe('a kind keeps its own group heading', () => {
  test('a status group draws the status cell, not the bare group value', () => {
    const columns = [
      ...COLUMNS,
      c.status('id', { options: ['a', 'b', 'c'], labels: { a: 'Open', b: 'Done', c: 'Open' } }),
    ]
    mount(undefined, { columns, group: { by: 'id' } } as Partial<UseDataTable<Row>>)
    expect(document.querySelector('[data-group] [data-slot="status"]')?.textContent).toBe('Open')
  })
})

describe('c.cell reads the same everywhere', () => {
  test('export writes its text, the phone card shows it, and the cell draws its parts', () => {
    const { table, model } = mount()
    expect(table.columns.map((column) => column.text(ROWS[0] as Row))).toEqual([
      'Acme',
      '€40',
      '2026-11-02',
    ])
    expect(table.columns.map((column) => column.text(ROWS[1] as Row))).toEqual(['Bolt', '€900', ''])
    const face = cardFace(model, ROWS[0] as Row)
    expect(face.title).toBe('Acme')
    expect(face.meta.map((m) => m.text)).toContain('€40')
    expect(document.querySelector('[data-slot="table-cell-meta"]')?.textContent).toBe('Acme·DE')
    expect(document.querySelector('[data-slot="table-cell-stack-sub"]')?.textContent).toBe(
      '40% of budget',
    )
  })

  test('the table search reads its text', () => {
    expect(ids(mount({ q: 'bolt' }).model)).toEqual(['b'])
  })
})

describe('c.cell in a codec', () => {
  test('a codec names a cell by its filter; the wrong one fails the dev check', () => {
    const schema = c.codec({ account: 'cell:multi', spend: 'cell:range', seen: 'cell:days' })
    expect(() => checkSchema(schema, COLUMNS)).not.toThrow()
    expect(() => checkSchema(c.codec({ spend: 'cell' }), COLUMNS)).toThrow(
      /as cell, but the column is cell:range/,
    )
    const codec = tableCodec(schema)
    const state = codec.decode('t', {
      'f.spend': '10..500',
      'f.account': 'Acme,Bolt',
      'f.seen': '2026-11-01..',
    })
    expect(state?.request.filters).toEqual([
      { id: 'account', op: 'anyOf', values: ['Acme', 'Bolt'] },
      { id: 'spend', op: 'range', values: ['10', '500'] },
      { id: 'seen', op: 'range', values: ['2026-11-01', ''] },
    ])
  })

  test('the spec of a cell carries no class, style or color', () => {
    const spec = specOf(COLUMNS[1] as (typeof COLUMNS)[number])
    expect(spec.kind).toBe('cell')
    expect(Object.keys(spec).some((key) => /class|style|color/i.test(key))).toBe(false)
  })
})
