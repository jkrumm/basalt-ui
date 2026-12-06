/**
 * Generated columns, two-line headers, cell tint and row state (reach-table-types): the markup the
 * table CSS reads. A run's columns carry `<prefix>.<key>` ids under a group row in the grid look,
 * today's column is marked, a tinted cell carries its tone and the common one none, and a row state
 * marks the row and, with a text, replaces its value cells.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import type { RowState, RowTone } from './contract'
import { tableCodec } from './core/codec'
import { col } from './core/kinds'
import { DataTable } from './parts/data-table'
import { useDataTable } from './use-data-table'

afterEach(cleanup)

type Row = { id: string; name: string; days: Record<string, 'done' | 'missed'>; state: string }
const DAYS = [
  { iso: '2026-10-31', date: '31', weekday: 'Sa', month: 'October' },
  { iso: '2026-11-01', date: '1', weekday: 'Su', month: 'November' },
  { iso: '2026-11-02', date: '2', weekday: 'Mo', month: 'November' },
] as const
const ROWS: Row[] = [
  { id: 'a', name: 'Alpha', days: { '2026-10-31': 'missed', '2026-11-01': 'done' }, state: 'open' },
  { id: 'b', name: 'Beta', days: {}, state: 'paused' },
  { id: 'c', name: 'Gamma', days: { '2026-11-02': 'done' }, state: 'closed' },
]

const c = col<Row>()
const columns = [
  c.entity('name', { header: 'Kitchen' }),
  ...c.run('day', DAYS, {
    key: (d) => d.iso,
    group: (d) => d.month,
    header: (d) => ({ label: d.date, sub: d.weekday }),
    current: (d) => d.iso === '2026-11-01',
    column: (id, d) =>
      c.cell(id, {
        value: (r) => r.days[d.iso],
        text: (v) => v,
        render: (v) => v,
        tint: (v) => (v === 'missed' ? 'bad' : v === 'done' ? 'good' : undefined),
        width: 3,
      }),
  }),
  c.status('state', { header: 'State', options: ['open', 'paused', 'closed'], filter: 'multi' }),
]

const TONE: Record<string, RowTone | undefined> = {
  open: 'accent',
  paused: { tone: 'warn', label: 'Paused for review' },
}

const STATE: Record<string, RowState | undefined> = {
  paused: 'muted',
  closed: { state: 'muted', text: 'Closed' },
}

function Subject({ variant = 'grid' }: { variant?: 'grid' | 'reading' }): ReactElement {
  const t = useDataTable({
    id: `runs-${variant}`,
    label: 'Visits',
    columns,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    variant,
    rowState: (r) => STATE[r.state],
    rowTone: (r) => TONE[r.state],
  })
  return <DataTable table={t} />
}

const head = (col: string): HTMLElement | null =>
  document.querySelector(`thead tr:not([data-group-row]) th[data-col="${col}"]`)
const cell = (row: number, col: string): HTMLElement | null =>
  document.querySelector(`tbody tr:nth-child(${row}) td[data-col="${col}"]`)

describe('a run of generated columns', () => {
  test('ids are prefix.key, each header its date over its weekday', () => {
    render(<Subject />)
    const day = head('day.2026-11-02')
    expect(day?.querySelector('[data-slot="table-head-sub"]')?.textContent).toBe('Mo')
    expect(day?.textContent).toContain('2')
    expect(day?.getAttribute('aria-label')).toBe('November 2 Mo')
  })

  test('the grid look draws a group row: one spanning cell per month, empty pinned cells elsewhere', () => {
    render(<Subject />)
    const groups = [...document.querySelectorAll('[data-group-row] [data-group-head]')]
    expect(groups.map((g) => [g.textContent, g.getAttribute('colspan')])).toEqual([
      ['October', '1'],
      ['November', '2'],
    ])
    // A visual row: the group is read in each header's name.
    expect(document.querySelector('[data-group-row]')?.getAttribute('aria-hidden')).toBe('true')
  })

  test('the reading look draws no group row', () => {
    render(<Subject variant="reading" />)
    expect(document.querySelector('[data-group-row]')).toBeNull()
  })

  test("today's column is marked in its header and its cells", () => {
    render(<Subject />)
    expect(head('day.2026-11-01')?.hasAttribute('data-current')).toBe(true)
    expect(cell(1, 'day.2026-11-01')?.hasAttribute('data-current')).toBe(true)
    expect(head('day.2026-11-02')?.hasAttribute('data-current')).toBe(false)
  })
})

describe('cell tint and row state', () => {
  test('a cell carries its tone; an empty day and the common value carry none', () => {
    render(<Subject />)
    expect(cell(1, 'day.2026-10-31')?.getAttribute('data-tint')).toBe('bad')
    expect(cell(1, 'day.2026-11-01')?.getAttribute('data-tint')).toBe('good')
    expect(cell(1, 'day.2026-11-02')?.hasAttribute('data-tint')).toBe(false)
  })

  test('a row state marks the row; the common row has none', () => {
    render(<Subject />)
    const rows = [...document.querySelectorAll('tbody tr')]
    expect(rows.map((r) => r.getAttribute('data-row-state'))).toEqual([null, 'muted', 'muted'])
  })

  test('a row text replaces its value cells and drops their tint; the name stays', () => {
    render(<Subject />)
    expect(cell(3, 'name')?.textContent).toBe('Gamma')
    expect(cell(3, 'day.2026-11-02')?.textContent).toBe('Closed')
    expect(cell(3, 'day.2026-11-02')?.hasAttribute('data-tint')).toBe(false)
    expect(cell(3, 'state')?.textContent).toBe('Closed')
  })

  test('the first value cell speaks the text; the copies are marked for the narrow tiers to hide', () => {
    render(<Subject />)
    const text = 'tbody tr:nth-child(3) [data-slot="table-row-text"]'
    expect(document.querySelectorAll(`${text}:not([data-rest])`).length).toBe(1)
    expect(
      cell(3, 'day.2026-10-31')?.querySelector('[data-slot="table-row-text"]:not([data-rest])')
        ?.textContent,
    ).toBe('Closed')
    expect(cell(3, 'state')?.querySelector('[data-rest]')).not.toBeNull()
    expect(cell(3, 'state')?.getAttribute('data-card')).toBe('hidden')
  })
})

describe('row tone', () => {
  test('a row carries its tone; a row with none carries no bar', () => {
    render(<Subject />)
    const rows = [...document.querySelectorAll('tbody tr')]
    expect(rows.map((r) => r.getAttribute('data-row-tone'))).toEqual(['accent', 'warn', null])
    expect(rows.map((r) => r.querySelectorAll('[data-slot="table-row-tone"]').length)).toEqual([
      1, 1, 0,
    ])
  })

  test('the row carries its tone color for the bar', () => {
    render(<Subject />)
    const row = document.querySelector<HTMLElement>('tbody tr:nth-child(2)')
    expect(row?.style.getPropertyValue('--basalt-table-bar')).toBe('var(--basalt-warn)')
  })

  test('the bar hangs on the name cell, aria-hidden, once per row', () => {
    render(<Subject />)
    const bar = cell(1, 'name')?.querySelector('[data-slot="table-row-tone"]')
    expect(bar?.getAttribute('aria-hidden')).toBe('true')
    expect(
      document.querySelectorAll('tbody tr:nth-child(1) [data-slot="table-row-tone"]').length,
    ).toBe(1)
  })

  test('a label is spoken once, in the name cell; a bare tone speaks nothing', () => {
    render(<Subject />)
    expect(cell(2, 'name')?.querySelector('.sr-only')?.textContent).toBe('Paused for review. ')
    expect(document.querySelectorAll('tbody tr:nth-child(2) .sr-only').length).toBe(1)
    expect(cell(1, 'name')?.querySelector('.sr-only')).toBeNull()
  })

  test('it stays beside a row state', () => {
    render(<Subject />)
    const row = document.querySelector('tbody tr:nth-child(2)')
    expect(row?.getAttribute('data-row-state')).toBe('muted')
    expect(row?.getAttribute('data-row-tone')).toBe('warn')
  })
})

describe('the codec read off the columns', () => {
  const codec = tableCodec(c.codec(columns), { warn: () => undefined })

  test('owns a param per filterable column, a run column included', () => {
    expect(codec.params('t')).toContain('f.state')
  })

  test("a status filter keeps only the column's options", () => {
    const state = codec.decode('t', { 'f.state': 'open,lost' })
    expect(state?.request.filters).toEqual([{ id: 'state', op: 'anyOf', values: ['open'] }])
  })
})
