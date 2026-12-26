/**
 * `BulkBar` (docs/v3/issues/g3/v3-table-t3b-selection.json): it exists only while a row is ticked,
 * shows the count, runs a declared action with the selected rows and the selection, and offers
 * "select all matching" only when `selectAll` is on and the table holds more rows than the page.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import type { ReactElement } from 'react'
import type { Action } from '../../core/action'
import type { BulkTarget, UseDataTable } from '../contract'
import { col } from '../core/kinds'
import { BulkBar } from './bulk-bar'
import { DataTable } from './data-table'
import { TableToolbar } from './toolbar'
import { useDataTable } from '../use-data-table'

afterEach(cleanup)

type Row = { id: string; payee: string }

const ROWS: Row[] = [
  { id: 'a', payee: 'Rent' },
  { id: 'b', payee: 'Bakery' },
  { id: 'c', payee: 'Gym' },
]

function Subject({
  bulk,
  selectAll,
  mode,
}: {
  bulk: Action<BulkTarget<Row>>[]
  selectAll?: boolean
  mode?: UseDataTable<Row>['mode']
}): ReactElement {
  const c = col<Row>()
  const t = useDataTable<Row>({
    id: 'b',
    label: 'Bookings',
    columns: [c.entity('payee')],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: mode ?? { kind: 'client' },
    selection: { bulk, ...(selectAll !== undefined && { selectAll }) },
  } as UseDataTable<Row>)
  return <DataTable table={t} />
}

const bar = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-slot="table-bulk"]')
const tick = (index: number): HTMLElement =>
  screen.getAllByRole('checkbox', { name: /^Select (?!all)/ })[index] as HTMLElement

describe('BulkBar', () => {
  test('selecting rows shows the count and the bulk actions; clearing hides it', () => {
    render(<Subject bulk={[{ id: 'x', label: 'Archive', run: mock(() => undefined) }]} />)
    expect(bar()).toBeNull()

    fireEvent.click(tick(0))
    fireEvent.click(tick(2))
    const found = bar() as HTMLElement
    expect(within(found).getByRole('status').textContent).toBe('2 selected')
    expect(within(found).getByRole('button', { name: 'Archive' })).toBeTruthy()

    fireEvent.click(within(found).getByRole('button', { name: 'Clear selection' }))
    expect(bar()).toBeNull()
  })

  test('an action receives the selected rows and the selection', () => {
    const run = mock((_target: BulkTarget<Row>) => undefined)
    render(<Subject bulk={[{ id: 'x', label: 'Archive', run }]} />)
    fireEvent.click(tick(1))
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(run).toHaveBeenCalledTimes(1)
    const target = run.mock.calls[0]?.[0]
    expect(target?.rows).toEqual([ROWS[1] as Row])
    expect(target?.selection).toEqual({ kind: 'ids', ids: ['b'] })
  })

  test('unticking the last row removes the bar', () => {
    render(<Subject bulk={[]} />)
    fireEvent.click(tick(0))
    expect(bar()).not.toBeNull()
    fireEvent.click(tick(0))
    expect(bar()).toBeNull()
  })

  test('no all-matching offer when the page is every row', () => {
    render(<Subject bulk={[]} selectAll />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    expect(screen.queryByRole('button', { name: /Select all \d+ rows/ })).toBeNull()
  })

  test('no all-matching offer without selectAll, though the table holds more rows', () => {
    render(<Subject bulk={[]} mode={{ kind: 'server', rowCount: 120 }} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    expect(screen.queryByRole('button', { name: /Select all \d+ rows/ })).toBeNull()
  })

  test('selectAll on a server table offers every matching row and then reads all selected', () => {
    const run = mock((_target: BulkTarget<Row>) => undefined)
    render(
      <Subject
        bulk={[{ id: 'x', label: 'Archive', run }]}
        selectAll
        mode={{ kind: 'server', rowCount: 120 }}
      />,
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe('3 selected')
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Select all 120 rows' }))
    })
    expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe(
      'All 120 rows selected',
    )
    expect(screen.queryByRole('button', { name: /Select all \d+ rows/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    const selection = run.mock.calls[0]?.[0]?.selection as { kind: string; count: number }
    expect(selection.kind).toBe('all-matching')
    expect(selection.count).toBe(120)
  })
})

type Ledger = { id: string; payee: string; amount: number }
const LEDGER: Ledger[] = [
  { id: 'a', payee: 'Rent', amount: 10 },
  { id: 'b', payee: 'Bakery', amount: 20 },
  { id: 'c', payee: 'Gym', amount: 30 },
]

function Ledgered({
  toolbar,
  bulk,
}: {
  toolbar?: boolean
  bulk: Action<BulkTarget<Ledger>>[]
}): ReactElement {
  const c = col<Ledger>()
  const t = useDataTable<Ledger>({
    id: 'ledger',
    label: 'Ledger',
    columns: [c.entity('payee'), c.money('amount', { currency: 'EUR', footer: 'sum' })],
    data: LEDGER,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    selection: { bulk },
  } as UseDataTable<Ledger>)
  return (
    <>
      {toolbar === true && <TableToolbar table={t} />}
      <DataTable table={t} />
    </>
  )
}

describe('BulkBar with a TableToolbar', () => {
  test('the bar takes the toolbar row: one bar inside it, the search gone until Clear', () => {
    render(<Ledgered toolbar bulk={[{ id: 'x', label: 'Archive', run: mock(() => undefined) }]} />)
    expect(screen.getByRole('searchbox')).toBeTruthy()

    fireEvent.click(tick(0))
    const bars = document.querySelectorAll('[data-slot="table-bulk"]')
    expect(bars.length).toBe(1)
    const toolbar = document.querySelector<HTMLElement>('[data-slot="table-toolbar"]')
    expect(toolbar?.contains(bars[0] as Node)).toBe(true)
    expect(screen.queryByRole('searchbox')).toBeNull()

    fireEvent.click(within(bar() as HTMLElement).getByRole('button', { name: 'Clear selection' }))
    expect(bar()).toBeNull()
    expect(screen.getByRole('searchbox')).toBeTruthy()
  })

  test('the aggregate of the first footed visible column sums the ticked rows', () => {
    render(<Ledgered bulk={[]} />)
    fireEvent.click(tick(0))
    fireEvent.click(tick(2))
    const total = within(bar() as HTMLElement).getByText(/^Amount \(EUR\):/)
    expect(total.className).toContain('tabular-nums')
    expect(total.textContent).toBe('Amount (EUR): 40.00')
  })
})

describe('BulkBar list form', () => {
  test('renders nothing at 0 and the count and actions otherwise', () => {
    const onClick = mock(() => undefined)
    const { container, rerender } = render(
      <BulkBar
        count={0}
        onClear={() => undefined}
        actions={[{ id: 'a', label: 'Archive', run: onClick }]}
      />,
    )
    expect(container.firstChild).toBeNull()
    rerender(
      <BulkBar
        count={2}
        onClear={() => undefined}
        actions={[{ id: 'a', label: 'Archive', run: onClick }]}
      />,
    )
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' }).textContent).toContain(
      '2 selected',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

function Paged({ data }: { data: Ledger[] }): ReactElement {
  const c = col<Ledger>()
  const t = useDataTable<Ledger>({
    id: 'paged-ledger',
    label: 'Ledger',
    columns: [c.entity('payee'), c.money('amount', { currency: 'EUR', footer: 'sum' })],
    data,
    getRowId: (r) => r.id,
    mode: { kind: 'server', rowCount: 3 },
    selection: { bulk: [] },
  } as UseDataTable<Ledger>)
  return <DataTable table={t} />
}

describe('BulkBar total', () => {
  test('a server table drops the total once a ticked row is not loaded', () => {
    const view = render(<Paged data={LEDGER.slice(0, 1)} />)
    fireEvent.click(tick(0))
    expect(within(bar() as HTMLElement).queryByText(/^Amount \(EUR\):/)).not.toBeNull()
    view.rerender(<Paged data={LEDGER.slice(1, 2)} />)
    fireEvent.click(tick(0))
    expect(within(bar() as HTMLElement).getByRole('status').textContent).toBe('2 selected')
    expect(within(bar() as HTMLElement).queryByText(/^Amount \(EUR\):/)).toBeNull()
  })
})
