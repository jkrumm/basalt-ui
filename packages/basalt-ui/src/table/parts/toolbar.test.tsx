/**
 * `TableToolbar`: quick search (250 ms draft, IME-safe), the `+ Filter` popover with the kind's
 * editor, the Display popover, the `Filters (n)` sheet and the pure filter helpers. Tiers are CSS on
 * the toolbar's own container, so jsdom holds the markup and the layout test holds the geometry.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { settled } from '../../testing/settled'
import { col } from '../core/kinds'
import { SEARCH_DEBOUNCE_MS } from '../core/state'
import { useDataTable, modelOf } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { DataTable } from './data-table'
import { TableToolbar } from './toolbar'
import { filterValues, filterableSpecs, withFilter } from './toolbar-filters'
import { settle } from '../../../tests/support/settle'

afterEach(cleanup)

type Row = { id: string; name: string; state: string; amount: number }
const ROWS: Row[] = [
  { id: 'a', name: 'Acme', state: 'Open', amount: 10 },
  { id: 'b', name: 'Beta', state: 'Done', amount: 20 },
  { id: 'c', name: 'Acorn', state: 'Done', amount: 30 },
]
const c = col<Row>()

let latest: TableModel<Row> | undefined
const model = (): TableModel<Row> => {
  if (latest === undefined) throw new Error('no table rendered')
  return latest
}

function Subject({
  phone,
  searchPlaceholder,
}: {
  phone?: 'cards' | 'scroll'
  searchPlaceholder?: string
}): ReactElement {
  const t = useDataTable<Row>({
    id: 'toolbar',
    label: 'Rows',
    columns: [
      c.entity('name', { header: 'Name', filter: 'text' }),
      c.status('state', { header: 'State', options: ['Open', 'Done'], filter: 'multi' }),
      c.money('amount', { header: 'Amount', currency: 'EUR' }),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    ...(phone !== undefined && { phone }),
    searchPlaceholder,
  })
  const built = modelOf(t)
  useEffect(() => {
    latest = built
  })
  return (
    <>
      <TableToolbar table={t} />
      <DataTable table={t} />
    </>
  )
}

describe('filter helpers', () => {
  const specs = [
    { id: 'name', filter: 'contains' },
    { id: 'amount', filter: null },
    { id: 'state', filter: 'anyOf' },
  ] as never[]

  test('only kinds with a filter are filterable', () => {
    expect(filterableSpecs(specs).map((s: { id: string }) => s.id)).toEqual(['name', 'state'])
  })

  test('withFilter replaces, appends and removes on an empty value list', () => {
    const base = [{ id: 'state', op: 'anyOf', values: ['Open'] }] as const
    const name = { id: 'name', filter: 'contains' } as never
    expect(withFilter(base, name, ['x'])).toEqual([
      { id: 'state', op: 'anyOf', values: ['Open'] },
      { id: 'name', op: 'contains', values: ['x'] },
    ])
    expect(withFilter(withFilter(base, name, ['x']), name, ['y'])[1]?.values).toEqual(['y'])
    expect(withFilter(withFilter(base, name, ['x']), name, [])).toEqual([...base])
    expect(filterValues(base, 'state')).toEqual(['Open'])
    expect(filterValues(base, 'name')).toEqual([])
  })
})

describe('quick search', () => {
  test('searchPlaceholder replaces the placeholder and keeps the accessible name', () => {
    render(<Subject searchPlaceholder="Name or invoice number" />)
    const box = screen.getByRole('searchbox', { name: 'Search rows' })
    expect(box.getAttribute('placeholder')).toBe('Name or invoice number')
  })

  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })
  const elapse = (ms: number): void => {
    act(() => {
      jest.advanceTimersByTime(ms)
    })
  }

  test('writes q 250 ms after the last keystroke, not before', () => {
    render(<Subject />)
    const box = screen.getByRole('searchbox', { name: 'Search rows' })
    fireEvent.change(box, { target: { value: 'ac' } })
    expect((box as HTMLInputElement).value).toBe('ac')
    elapse(SEARCH_DEBOUNCE_MS - 1)
    expect(model().state.request.q).toBe('')
    elapse(1)
    expect(model().state.request.q).toBe('ac')
  })

  test('an IME composition writes nothing until it ends', () => {
    render(<Subject />)
    const box = screen.getByRole('searchbox', { name: 'Search rows' })
    fireEvent.compositionStart(box)
    fireEvent.change(box, { target: { value: 'ni' } })
    elapse(SEARCH_DEBOUNCE_MS)
    expect(model().state.request.q).toBe('')
    fireEvent.compositionEnd(box, { data: '你' })
    fireEvent.change(box, { target: { value: '你' } })
    elapse(SEARCH_DEBOUNCE_MS)
    expect(model().state.request.q).toBe('你')
  })

  test('Enter commits at once, but not while it confirms an IME composition', () => {
    render(<Subject />)
    const box = screen.getByRole('searchbox', { name: 'Search rows' })
    fireEvent.change(box, { target: { value: 'ac' } })
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(box, { key: 'Enter', keyCode: 229 })
    expect(model().state.request.q).toBe('')
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(model().state.request.q).toBe('ac')
  })

  test('the search box is a landmark of its own, named', () => {
    const html = renderToString(<Subject />)
    expect(html).toContain('<search')
    expect(html).toContain('data-slot="table-toolbar"')
  })
})

describe('+ Filter', () => {
  test('lists only filterable columns, then edits a text filter', async () => {
    render(<Subject />)
    fireEvent.click(screen.getByRole('button', { name: '+ Filter' }))
    await settled()
    const panel = screen.getByRole('dialog', { name: 'Filter by column' })
    expect(
      within(panel)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Name', 'State'])
    fireEvent.click(within(panel).getByRole('button', { name: 'Name' }))
    await settled()
    expect(
      within(screen.getByRole('dialog', { name: 'Filter by column' })).getByRole('button', {
        name: 'Back',
      }),
    ).toBeTruthy()
    const input = screen.getByRole('textbox', { name: 'Contains' })
    fireEvent.change(input, { target: { value: 'Ac' } })
    await settle({
      until: () => {
        expect(model().state.request.filters).toEqual([
          { id: 'name', op: 'contains', values: ['Ac'] },
        ])
        expect(model().rows.map((r) => r.id)).toEqual(['a', 'c'])
      },
    })
  })

  test('the text filter does not commit on the Enter that confirms an IME composition', async () => {
    render(<Subject />)
    fireEvent.click(screen.getByRole('button', { name: '+ Filter' }))
    await settled()
    const panel = screen.getByRole('dialog', { name: 'Filter by column' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Name' }))
    await settled()
    const input = screen.getByRole('textbox', { name: 'Contains' })
    fireEvent.change(input, { target: { value: 'ni' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(model().state.request.filters).toEqual([])
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(model().state.request.filters).toEqual([{ id: 'name', op: 'contains', values: ['ni'] }])
  })

  test('a filter write returns to page 1', async () => {
    render(<Subject />)
    act(() => model().state.setRequest({ page: 3 }))
    fireEvent.click(screen.getByRole('button', { name: '+ Filter' }))
    await settled()
    const panel = screen.getByRole('dialog', { name: 'Filter by column' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Name' }))
    await settled()
    fireEvent.change(screen.getByRole('textbox', { name: 'Contains' }), { target: { value: 'A' } })
    await settle({
      until: () => {
        expect(model().state.request.filters).toHaveLength(1)
        expect(model().state.request.page).toBe(1)
      },
    })
  })
})

describe('Display', () => {
  test('a column checkbox writes display.visibility', async () => {
    render(<Subject />)
    fireEvent.click(screen.getByRole('button', { name: 'Display' }))
    await settled()
    const box = screen.getByRole('checkbox', { name: 'Amount (EUR)' })
    expect(box.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(box)
    await settled()
    expect(model().state.display.visibility['amount']).toBe(false)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Amount (EUR)' }))
    await settled()
    expect(model().state.display.visibility['amount']).toBe(true)
  })
})

describe('Filters sheet', () => {
  test('the trigger carries the active count and opens a sheet with every editor', async () => {
    render(<Subject />)
    act(() =>
      model().state.setRequest({ filters: [{ id: 'name', op: 'contains', values: ['A'] }] }),
    )
    const trigger = screen.getByRole('button', { name: 'Filters (1)' })
    fireEvent.click(trigger)
    await settled()
    const sheet = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(sheet).getByRole('textbox', { name: 'Contains' })).toBeTruthy()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Clear all filters' }))
    await settled()
    expect(model().state.request.filters).toEqual([])
  })

  test('a status filter picks values from the closed option list', async () => {
    render(<Subject />)
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    await settled()
    const sheet = screen.getByRole('dialog', { name: 'Filters' })
    // the row's label: happy-dom also dispatches a label's own activation click on the box inside it
    const box = within(sheet).getByRole('checkbox', { name: /^Done\b/ })
    fireEvent.click(box.closest('label') as HTMLElement)
    await settled()
    expect(model().state.request.filters).toEqual([{ id: 'state', op: 'anyOf', values: ['Done'] }])
    expect(model().rows.map((r) => r.id)).toEqual(['b', 'c'])
  })

  test('the sheet trigger is hidden by the toolbar container, not the viewport', () => {
    const html = renderToString(<Subject />)
    expect(html).toContain('@container/toolbar')
    expect(html).toMatch(
      /data-slot="table-filters-sheet"[^>]*class="[^"]*@max-\[479\.9px\]\/toolbar/,
    )
  })
})
