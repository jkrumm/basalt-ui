/**
 * `useDataTable` through `DataTable`: sort cycle, natural order, client filter and paging, the
 * selection (one writer, cleared by `resetOn`), the empty arms and the activation contract.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { externalField } from '../core/external-field'
import type { ControlHandle } from '../core/ports'
import { Page } from '../page/page'
import { PageAside } from '../page/page-aside'
import { installLayoutDoubles, restoreLayoutDoubles, setWidth } from '../page/page.test-support'
import { tableEngine } from './core/features'
import { tableCodec } from './core/codec'
import { col } from './core/kinds'
import { useMemoryHandle } from './core/state'
import { DataTable } from './parts/data-table'
import { modelOf, useDataTable } from './use-data-table'
import type { BulkTarget, ColumnKeysOf, StateHandle, TableState, UseDataTable } from './contract'
import { settle } from '../../tests/support/settle'

beforeEach(installLayoutDoubles)
afterEach(() => {
  cleanup()
  restoreLayoutDoubles()
})

type Row = { id: string; name: string; amount: number | null; state: string }

const ROWS: Row[] = [
  { id: 'a', name: 'Project 10', amount: 12, state: 'Engineering' },
  { id: 'b', name: 'Project 2', amount: null, state: 'Eng' },
  { id: 'c', name: 'Project 1', amount: 7, state: 'Engineering' },
]

type Options = Partial<UseDataTable<Row, readonly string[]>>

function Subject({ options = {} }: { options?: Options }): ReactElement {
  const c = col<Row>()
  const handle = useMemoryHandle()
  const t = useDataTable<Row>({
    id: 'use-data-table-test',
    label: 'Rows',
    columns: [
      c.text('name', { header: 'Name', filter: 'text' }),
      c.money('amount', { currency: 'EUR', header: 'Amount' }),
      c.status('state', {
        options: ['Engineering', 'Eng'],
        filter: 'multi',
        header: 'State',
      }),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    state: handle,
    ...options,
  } as UseDataTable<Row>)
  return <DataTable table={t} />
}

const names = (): (string | null)[] =>
  [...document.querySelectorAll('tbody tr')].map(
    (tr) => tr.querySelector('td')?.textContent ?? null,
  )

// A header's one button, named by its label and, while it holds one, its sort or filter state.
const headerButton = (header: string): HTMLElement => {
  const escaped = header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return screen.getByRole('button', { name: new RegExp(`^${escaped}(, |$)`) })
}
// Opens a header's menu and picks one sort item. A sort radio closes the menu on click; Escape covers a menu that stayed open.
const sortBy = (
  header: string,
  item: 'Sort ascending' | 'Sort descending' | 'No sorting',
): void => {
  fireEvent.click(headerButton(header))
  const radio = screen.getByRole('menuitemradio', { name: item })
  fireEvent.click(radio)
  fireEvent.keyDown(radio, { key: 'Escape' })
}

describe('sort', () => {
  test('the header menu cycles none, ascending, descending, none and reflects it in aria-sort', () => {
    render(<Subject />)
    const header = () => screen.getByRole('columnheader', { name: 'Name' })
    expect(header().getAttribute('aria-sort')).toBe('none')
    sortBy('Name', 'Sort ascending')
    expect(header().getAttribute('aria-sort')).toBe('ascending')
    expect(names()).toEqual(['Project 1', 'Project 2', 'Project 10'])
    sortBy('Name', 'Sort descending')
    expect(header().getAttribute('aria-sort')).toBe('descending')
    expect(names()).toEqual(['Project 10', 'Project 2', 'Project 1'])
    sortBy('Name', 'No sorting')
    expect(header().getAttribute('aria-sort')).toBe('none')
    expect(names()).toEqual(['Project 10', 'Project 2', 'Project 1'])
  })

  test('an absent amount sorts last both ways and renders a dash, not 0', () => {
    render(<Subject />)
    sortBy('Amount (EUR)', 'Sort ascending')
    expect(names().at(-1)).toBe('Project 2')
    sortBy('Amount (EUR)', 'Sort descending')
    expect(names().at(-1)).toBe('Project 2')
    expect(document.querySelector('[data-slot="table-absent"]')).not.toBeNull()
  })
})

describe('client filter and paging', () => {
  const state = (patch: object) => ({
    useValue: () =>
      [
        {
          v: 1,
          request: {
            q: '',
            filters: [],
            sort: [],
            page: 1,
            pageSize: 25,
            ...patch,
          },
          display: { visibility: {} },
        },
        () => undefined,
      ] as never,
  })

  test('an anyOf filter is an exact match: Eng does not match Engineering (I17)', () => {
    render(
      <Subject
        options={{
          state: state({
            filters: [{ id: 'state', op: 'anyOf', values: ['Eng'] }],
          }),
        }}
      />,
    )
    expect(names()).toEqual(['Project 2'])
  })

  test('the search phrase filters text columns; no match shows the filtered empty arm', () => {
    render(<Subject options={{ state: state({ q: 'zzz' }) }} />)
    expect(document.querySelector('[data-slot="table-empty"]')?.textContent).toContain(
      'No rows match',
    )
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
    expect(document.querySelector('[data-slot="table-root"]')?.getAttribute('data-phase')).toBe(
      'empty',
    )
  })

  test('`empty` names why an empty table is empty and offers its action', () => {
    const run = mock(() => undefined)
    render(
      <Subject
        options={{
          data: [],
          empty: {
            cause: 'No orders this week.',
            action: { label: 'New order', onClick: run },
          },
        }}
      />,
    )
    const row = document.querySelector('[data-slot="table-empty"]')
    expect(row?.textContent).toContain('No orders this week.')
    fireEvent.click(screen.getByRole('button', { name: 'New order' }))
    expect(run).toHaveBeenCalledTimes(1)
  })

  test('an `empty` action with an href renders a link', () => {
    render(
      <Subject
        options={{
          data: [],
          empty: {
            cause: 'No orders this week.',
            action: { label: 'All orders', href: 'https://example.com/orders' },
          },
        }}
      />,
    )
    expect(screen.getByRole('link', { name: 'All orders' }).getAttribute('href')).toBe(
      'https://example.com/orders',
    )
  })

  test('a filtered-empty table keeps the no-matches sentence and Clear filters over `empty`', () => {
    render(
      <Subject
        options={{
          state: state({ q: 'zzz' }),
          empty: {
            cause: 'No orders this week.',
            action: { label: 'New order', onClick: () => {} },
          },
        }}
      />,
    )
    const row = document.querySelector('[data-slot="table-empty"]')
    expect(row?.textContent).toContain('No rows match')
    expect(row?.textContent).not.toContain('No orders this week.')
    expect(screen.queryByRole('button', { name: 'New order' })).toBeNull()
  })

  test('a page-filtered empty says so and Clear filters calls its reset', () => {
    const reset = mock(() => undefined)
    render(
      <Subject
        options={{
          data: [],
          empty: {
            cause: 'Nothing matches these filters.',
            action: { label: 'New order', onClick: () => {} },
            filtered: { reset },
          },
        }}
      />,
    )
    const row = document.querySelector('[data-slot="table-empty"]')
    expect(row?.textContent).toContain('Nothing matches these filters.')
    expect(screen.queryByRole('button', { name: 'New order' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(reset).toHaveBeenCalledTimes(1)
  })

  test('with no `empty` the default line does not claim the data is new', () => {
    render(<Subject options={{ data: [] }} />)
    const text = document.querySelector('[data-slot="table-empty"]')?.textContent
    expect(text).toContain('The source returned no rows.')
    expect(text).not.toContain('yet')
  })

  // An own cell whose text filter reads its `text` keeps its sort on the value, absent last.
  const custom = (): Options => {
    const c = col<Row>()
    return {
      columns: [
        c.text('name', { header: 'Name' }),
        c.cell('amt', {
          header: 'Amt',
          value: (r) =>
            r.amount === undefined || r.amount === null
              ? undefined
              : { amount: r.amount, team: r.state },
          text: (v) => `team ${v.team}`,
          render: (v) => String(v.amount),
          sort: (a, b) => a.amount - b.amount,
          filter: 'text',
          card: 'meta',
          priority: 1,
        }),
      ],
    }
  }

  test('an own cell sorts on its comparator, an absent value last both ways', () => {
    const { unmount } = render(
      <Subject options={{ ...custom(), state: state({ sort: [{ id: 'amt', desc: false }] }) }} />,
    )
    expect(names()).toEqual(['Project 1', 'Project 10', 'Project 2'])
    unmount()
    render(
      <Subject options={{ ...custom(), state: state({ sort: [{ id: 'amt', desc: true }] }) }} />,
    )
    expect(names()).toEqual(['Project 10', 'Project 1', 'Project 2'])
  })

  test("an own cell's text filter matches its text", () => {
    render(
      <Subject
        options={{
          ...custom(),
          state: state({ filters: [{ id: 'amt', op: 'contains', values: ['team engineering'] }] }),
        }}
      />,
    )
    expect(names()).toEqual(['Project 10', 'Project 1'])
  })

  test('pager pages slices the client rows', () => {
    render(<Subject options={{ pager: 'pages', state: state({ pageSize: 2 }) }} />)
    expect(names()).toHaveLength(2)
  })

  test('pageSize is the page size of a table nobody has touched', () => {
    // `Subject` passes a memory handle of its own, which would win
    render(
      <Subject options={{ pager: 'pages', pageSize: 2, state: undefined } as unknown as Options} />,
    )
    expect(names()).toHaveLength(2)
  })

  test('a state handle wins over pageSize', () => {
    render(<Subject options={{ pager: 'pages', pageSize: 2, state: state({ pageSize: 3 }) }} />)
    expect(names()).toHaveLength(3)
  })

  test('a filter on an unknown column id throws in development, naming it', () => {
    const quiet = mock(() => undefined)
    const original = console.error
    console.error = quiet
    try {
      expect(() =>
        render(
          <Subject
            options={{
              state: state({
                filters: [{ id: 'nope', op: 'contains', values: ['x'] }],
              }),
            }}
          />,
        ),
      ).toThrow(/nope/)
    } finally {
      console.error = original
    }
  })
})

describe('selection', () => {
  const ticks = () => [
    ...document.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]'),
  ]

  test('ticks follow the row id across a re-sort (I4)', () => {
    render(<Subject options={{ selection: { bulk: [] } }} />)
    fireEvent.click(ticks()[0]!)
    expect(
      document.querySelector('tbody tr[data-selected]')?.querySelector('td + td')?.textContent,
    ).toBe('Project 10')
    sortBy('Name', 'Sort ascending')
    expect(
      document.querySelector('tbody tr[data-selected]')?.querySelector('td + td')?.textContent,
    ).toBe('Project 10')
  })

  test('the header tick selects and clears the page', () => {
    render(<Subject options={{ selection: { bulk: [] } }} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    expect(document.querySelectorAll('tbody tr[data-selected]')).toHaveLength(3)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    expect(document.querySelectorAll('tbody tr[data-selected]')).toHaveLength(0)
  })

  test('a resetOn change clears the selection', () => {
    const { rerender } = render(<Subject options={{ selection: { bulk: [] }, resetOn: ['x'] }} />)
    fireEvent.click(ticks()[0]!)
    expect(document.querySelectorAll('tbody tr[data-selected]')).toHaveLength(1)
    rerender(<Subject options={{ selection: { bulk: [] }, resetOn: ['y'] }} />)
    expect(document.querySelectorAll('tbody tr[data-selected]')).toHaveLength(0)
  })
})

describe('activation and keyboard', () => {
  test('Enter on a row activates it; Space never does (I10)', () => {
    const onRowActivate = mock((_row: Row) => undefined)
    render(<Subject options={{ onRowActivate }} />)
    const row = document.querySelector('tbody tr') as HTMLElement
    expect(row.tabIndex).toBe(0)
    fireEvent.keyDown(row, { key: ' ' })
    expect(onRowActivate).not.toHaveBeenCalled()
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(onRowActivate).toHaveBeenCalledWith(ROWS[0])
  })

  test('activeRowId marks the page-owned open row selected and current, and no other', () => {
    render(<Subject options={{ onRowActivate: () => undefined, activeRowId: 'b' }} />)
    const rows = [...document.querySelectorAll('tbody tr')]
    expect(rows.map((tr) => tr.hasAttribute('data-selected'))).toEqual([false, true, false])
    expect(rows.map((tr) => tr.getAttribute('aria-current'))).toEqual([null, 'true', null])
  })

  test('with detail the opened row is marked until its sheet closes', () => {
    function Detail(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-active-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name} body</span>,
      })
      return <DataTable table={t} />
    }
    render(<Detail />)
    expect(document.querySelector('tbody tr[aria-current]')).toBeNull()
    fireEvent.click(document.querySelectorAll('tbody tr')[2] as HTMLElement)
    const open = document.querySelector('tbody tr[aria-current="true"]')
    expect(open?.textContent).toContain('Project 1')
    expect(open?.hasAttribute('data-selected')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.querySelector('tbody tr[aria-current]')).toBeNull()
  })

  test('a Page aside that closes on its own unmarks the row it showed', () => {
    setWidth(1440)
    function InPage(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-aside-active-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name} body</span>,
      })
      return (
        <Page>
          <DataTable table={t} />
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
    }
    render(<InPage />)
    fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
    expect(document.querySelector('tbody tr[aria-current="true"]')?.textContent).toContain(
      'Project 2',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('tbody tr[aria-current]')).toBeNull()
  })

  test('activeRowId marks the row with no onRowActivate too', () => {
    render(<Subject options={{ activeRowId: 'c' }} />)
    expect(document.querySelectorAll('tbody tr[aria-current="true"]')).toHaveLength(1)
  })

  test('detail shows its entry in the host', () => {
    const show = mock((_entry: unknown) => undefined)
    function WithHost(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name}</span>,
      })
      return <DataTable table={t} detail={{ isOpen: false, show, hide: () => undefined }} />
    }
    render(<WithHost />)
    fireEvent.click(document.querySelector('tbody tr') as HTMLElement)
    expect(show).toHaveBeenCalledTimes(1)
  })

  test('detail opens in the enclosing Page aside with no host passed, titled by detailTitle', () => {
    setWidth(1440)
    function InPage(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-page-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span data-testid="body">{row.name} body</span>,
        detailTitle: (row) => `Row ${row.id}`,
      })
      return (
        <Page>
          <DataTable table={t} />
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
    }
    render(<InPage />)
    fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
    const aside = screen.getByLabelText('Row b')
    expect(aside.getAttribute('data-slot')).toBe('page-aside')
    expect(aside.textContent).toContain('Project 2 body')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('the page aside follows a value the detail reads outside its row', async () => {
    function InPage({ currency }: { currency: string }): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-outside-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => (
          <span data-testid="outside">
            {row.name} in {currency}
          </span>
        ),
        detailTitle: (row) => `${row.name} (${currency})`,
      })
      return (
        <Page>
          <DataTable table={t} />
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
    }
    const { rerender } = render(<InPage currency="EUR" />)
    fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
    await settle()
    rerender(<InPage currency="USD" />)
    await settle()
    expect(screen.queryByTestId('outside')?.textContent).toBe('Project 2 in USD')
    expect(screen.getByLabelText('Project 2 (USD)').getAttribute('data-slot')).toBe('page-aside')
  })

  test('without detailTitle the entry is titled by the table label; outside a Page it is a sheet', () => {
    function Bare(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-sheet-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name} body</span>,
      })
      return <DataTable table={t} />
    }
    render(<Bare />)
    fireEvent.click(document.querySelector('tbody tr') as HTMLElement)
    expect(screen.getByRole('dialog', { name: 'Rows' }).textContent).toContain('Project 10 body')
  })

  test('without detailTitle a date identity column titles the sheet as its cell shows the date, never as a raw Date', () => {
    type Dated = { at: Date; x: string }
    function Dated(): ReactElement {
      const c = col<Dated>()
      const t = useDataTable<Dated>({
        id: 'detail-date-title-test',
        label: 'Submissions',
        columns: [c.date('at', { header: 'At' }), c.text('x', { header: 'X' })],
        data: [{ at: new Date('2026-12-11T12:00:00Z'), x: 'a' }],
        getRowId: (r) => r.x,
        mode: { kind: 'client' },
      })
      return <DataTable table={t} />
    }
    render(<Dated />)
    const cell = document.querySelector('tbody tr td')?.textContent?.trim() ?? ''
    fireEvent.click(document.querySelector('tbody tr') as HTMLElement)
    expect(cell).not.toBe('')
    expect(screen.getByRole('dialog', { name: cell })).not.toBeNull()
  })

  test('a table with neither activation nor selection still has a row to activate: the auto sheet', () => {
    render(<Subject />)
    expect(document.querySelector('tbody tr[tabindex]')).not.toBeNull()
  })
})

describe('the instance', () => {
  test('a value not made by useDataTable is refused with a clear error', () => {
    expect(() => modelOf({ __brand: 'DataTableInstance' } as never)).toThrow(/useDataTable/)
  })

  test('a column the display state hides leaves the head and the cells', () => {
    act(() => {
      localStorage.setItem(
        'basalt:table:hidden-test',
        JSON.stringify({ v: 1, value: { visibility: { state: false } } }),
      )
    })
    render(<Subject options={{ id: 'hidden-test' }} />)
    expect(screen.queryByRole('columnheader', { name: 'State' })).toBeNull()
    localStorage.clear()
  })
})

/** A string field kept outside React, as the URL keeps it: `set` is a navigation, `clear` unsets. */
function urlField(
  initial: string,
): ControlHandle<string> & { set(v: string): void; value(): string } {
  let value = initial
  const listeners = new Set<() => void>()
  const set = (next: string): void => {
    value = next
    for (const listener of listeners) listener()
  }
  return {
    key: 'row',
    kind: 'string',
    isDefault: true,
    useValue: () => [
      useSyncExternalStore(
        (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        () => value,
        () => value,
      ),
      set,
    ],
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear: () => set(''),
    set,
    value: () => value,
  }
}

/** The sheet leaves the DOM after its exit animation; closed means gone or no longer open. */
const closed = (): boolean => {
  const dialog = screen.queryByRole('dialog')
  return (
    dialog === null ||
    dialog.hasAttribute('data-closed') ||
    dialog.hasAttribute('data-ending-style')
  )
}

describe('detail bound to a field', () => {
  function Bound({
    field,
    phase,
    byId,
    extra,
  }: {
    field: ControlHandle<string>
    phase?: 'loading'
    byId?: (id: string) => ReactElement
    extra?: object
  }): ReactElement {
    const c = col<Row>()
    const t = useDataTable<Row>({
      id: 'detail-state-test',
      label: 'Rows',
      columns: [c.text('name', { filter: 'text' })],
      data: ROWS,
      getRowId: (r) => r.id,
      mode: { kind: 'client' },
      ...(phase !== undefined && { phase }),
      detail: (row) => <span>{row.name} body</span>,
      detailState: field,
      ...(byId !== undefined && { detailById: (id: string) => byId(id) }),
      ...extra,
    })
    return <DataTable table={t} />
  }

  test('a field that names a row opens its detail on load', () => {
    render(<Bound field={urlField('b')} />)
    expect(screen.getByRole('dialog', { name: 'Rows' }).textContent).toContain('Project 2 body')
  })

  test('a field that names no row opens nothing and is cleared with a dev warning', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const field = urlField('zzz')
    render(<Bound field={field} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(field.value()).toBe('')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('detail-state-test')
    expect(String(warn.mock.calls[0]?.[0])).toContain('zzz')
    warn.mockRestore()
  })

  test('a field naming an unloaded id waits for the query, then clears', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const field = urlField('zzz')
    const { rerender } = render(<Bound field={field} phase="loading" />)
    expect(field.value()).toBe('zzz')
    expect(warn).not.toHaveBeenCalled()
    rerender(<Bound field={field} />)
    expect(field.value()).toBe('')
    warn.mockRestore()
  })

  test('activating a row writes its id, closing the sheet clears the field', async () => {
    const field = urlField('')
    render(<Bound field={field} />)
    fireEvent.click(document.querySelectorAll('tbody tr')[2] as HTMLElement)
    expect(field.value()).toBe('c')
    expect(screen.getByRole('dialog').textContent).toContain('Project 1 body')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(field.value()).toBe('')
    await waitFor(() => expect(closed()).toBe(true))
  })

  test('a close clears on the field lane; a name no row has is cleared as a replace', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const calls: (object | undefined)[] = []
    const base = urlField('')
    const field = { ...base, clear: (o?: object) => (calls.push(o), base.set('')) }
    render(<Bound field={field} />)
    fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(calls).toEqual([undefined])
    await waitFor(() => expect(closed()).toBe(true))
    cleanup()
    calls.length = 0
    const stale = { ...urlField('zzz'), clear: (o?: object) => void calls.push(o) }
    render(<Bound field={stale} />)
    expect(calls).toEqual([{ replace: true }])
    warn.mockRestore()
  })

  test('a Page aside that closes on its own clears the field and unmarks the row', () => {
    setWidth(1440)
    const field = urlField('')
    function InPage(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-state-aside-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name} body</span>,
        detailState: field,
      })
      return (
        <Page>
          <DataTable table={t} />
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
    }
    render(<InPage />)
    fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
    expect(field.value()).toBe('b')
    expect(document.querySelector('tbody tr[aria-current="true"]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(field.value()).toBe('')
    expect(document.querySelector('tbody tr[aria-current]')).toBeNull()
  })

  describe.each([{ bound: false }, { bound: true }])(
    'a deep link into a Page aside (aside state bound: $bound)',
    ({ bound }) => {
      function DeepLinked({ field }: { field: ControlHandle<string> }): ReactElement {
        const c = col<Row>()
        const t = useDataTable<Row>({
          id: 'detail-state-deep-link-test',
          label: 'Rows',
          columns: [c.text('name')],
          data: ROWS,
          getRowId: (r) => r.id,
          mode: { kind: 'client' },
          detail: (row) => <span>{row.name} body</span>,
          detailState: field,
        })
        return (
          <Page>
            <DataTable table={t} />
            <PageAside title="Inspector" {...(bound && { state: field })}>
              own
            </PageAside>
          </Page>
        )
      }

      test('keeps its id and marks its row until the user closes it', async () => {
        setWidth(1440)
        const field = urlField('b')
        render(<DeepLinked field={field} />)
        await settle({
          until: () =>
            expect(screen.getByRole('complementary', { name: /./ }).textContent).toContain(
              'Project 2 body',
            ),
        })
        expect(field.value()).toBe('b')
        expect(document.querySelectorAll('tbody tr[aria-current="true"]')).toHaveLength(1)
        fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
        expect(field.value()).toBe('')
        expect(document.querySelector('tbody tr[aria-current]')).toBeNull()
      })

      test('leaves no sheet of the table in the document once the aside took it over', async () => {
        setWidth(1440)
        render(<DeepLinked field={urlField('b')} />)
        await settle({
          until: () => {
            expect(screen.getByRole('complementary', { name: /./ }).textContent).toContain(
              'Project 2 body',
            )
            expect(document.querySelector('[data-slot="sheet-content"]') === null).toBe(true)
          },
        })
      })
    },
  )

  test('a deep link with no page host opens in the table’s own sheet', async () => {
    setWidth(1440)
    function Bare(): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-state-bare-test',
        label: 'Rows',
        columns: [c.text('name')],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name} body</span>,
        detailState: urlField('b'),
      })
      return <DataTable table={t} />
    }
    render(<Bare />)
    await settle({
      until: () =>
        expect(document.querySelector('[data-slot="sheet-content"]')?.textContent).toContain(
          'Project 2 body',
        ),
    })
  })

  describe('the Page aside follows the table', () => {
    const OTHER: Row[] = [{ id: 'z', name: 'Other 1', amount: 1, state: 'Eng' }]

    function Pane({
      field,
      keyed,
      data,
    }: {
      field: ControlHandle<string>
      keyed: string
      data: Row[]
    }): ReactElement {
      const c = col<Row>()
      const t = useDataTable<Row>({
        id: 'detail-state-follow-test',
        label: 'Rows',
        columns: [c.text('name')],
        data,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        detail: (row) => <span>{row.name} body</span>,
        detailState: field,
        resetOn: [keyed],
      })
      return <DataTable table={t} />
    }
    const asideText = (): string | null =>
      document.querySelector('[data-slot="page-aside"]')?.textContent ?? null

    test('a table that unmounts takes its shown record out of the aside', () => {
      setWidth(1440)
      const field = urlField('')
      const view = (shown: boolean): ReactElement => (
        <Page>
          {shown && <Pane field={field} keyed="x" data={ROWS} />}
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
      const { rerender } = render(view(true))
      fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
      expect(asideText()).toContain('Project 2 body')
      rerender(view(false))
      expect(asideText()).toContain('own')
      expect(asideText()).not.toContain('Project 2 body')
    })

    test('a resetOn change whose rows lack the open id clears the field and the aside', () => {
      setWidth(1440)
      const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
      const field = urlField('')
      const view = (keyed: string, data: Row[]): ReactElement => (
        <Page>
          <Pane field={field} keyed={keyed} data={data} />
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
      const { rerender } = render(view('x', ROWS))
      fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
      expect(field.value()).toBe('b')
      expect(asideText()).toContain('Project 2 body')
      rerender(view('y', OTHER))
      expect(field.value()).toBe('')
      expect(asideText()).not.toContain('Project 2 body')
      warn.mockRestore()
    })

    test('a resetOn change whose rows keep the open id keeps it open', () => {
      setWidth(1440)
      const field = urlField('')
      const view = (keyed: string): ReactElement => (
        <Page>
          <Pane field={field} keyed={keyed} data={ROWS} />
          <PageAside title="Inspector">own</PageAside>
        </Page>
      )
      const { rerender } = render(view('x'))
      fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
      rerender(view('y'))
      expect(field.value()).toBe('b')
      expect(asideText()).toContain('Project 2 body')
    })
  })

  test('the field going unset (Back) closes the sheet', async () => {
    const field = urlField('a')
    render(<Bound field={field} />)
    expect(screen.getByRole('dialog')).not.toBeNull()
    act(() => field.set(''))
    await waitFor(() => expect(closed()).toBe(true))
  })

  test('a render before the field clears does not reopen the closed sheet', async () => {
    const field = { ...urlField('a'), clear: () => undefined }
    const { rerender } = render(<Bound field={field} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    await waitFor(() => expect(closed()).toBe(true))
    rerender(<Bound field={field} />)
    expect(closed()).toBe(true)
    fireEvent.click(document.querySelectorAll('tbody tr')[0] as HTMLElement)
    expect(closed()).toBe(false)
  })

  test('the field changing to another row swaps the detail', () => {
    const field = urlField('a')
    render(<Bound field={field} />)
    act(() => field.set('c'))
    expect(screen.getByRole('dialog').textContent).toContain('Project 1 body')
  })

  const filtered = (q: string): object => ({
    state: {
      useValue: () =>
        [
          {
            v: 1,
            request: { q, filters: [], sort: [], page: 1, pageSize: 1 },
            display: { visibility: {} },
          },
          () => undefined,
        ] as never,
    },
    pager: 'pages',
  })

  test('a row on another page of a client table still opens its detail', () => {
    render(<Bound field={urlField('c')} extra={filtered('')} />)
    expect(names()).toEqual(['Project 10'])
    expect(screen.getByRole('dialog').textContent).toContain('Project 1 body')
  })

  test('a row the client filter excludes opens detailById, else clears', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    render(
      <Bound
        field={urlField('c')}
        byId={(id) => <span>fetched {id}</span>}
        extra={filtered('Project 2')}
      />,
    )
    expect(screen.getByRole('dialog').textContent).toContain('fetched c')
    cleanup()
    const field = urlField('c')
    render(<Bound field={field} extra={filtered('Project 2')} />)
    expect(field.value()).toBe('')
    warn.mockRestore()
  })

  describe('detailById', () => {
    const byId = (id: string): ReactElement => <span>fetched {id}</span>

    test('opens a record no loaded row has, once the query settled', () => {
      const field = urlField('zzz')
      const { rerender } = render(<Bound field={field} byId={byId} phase="loading" />)
      expect(screen.queryByRole('dialog')).toBeNull()
      rerender(<Bound field={field} byId={byId} />)
      const dialog = screen.getByRole('dialog', { name: 'Rows' })
      expect(dialog.textContent).toContain('fetched zzz')
      expect(field.value()).toBe('zzz')
    })

    test('closing it clears the field', async () => {
      const field = urlField('zzz')
      render(<Bound field={field} byId={byId} />)
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
      expect(field.value()).toBe('')
      await waitFor(() => expect(closed()).toBe(true))
    })

    test('a loaded row still opens through detail, from the field and on click', () => {
      const field = urlField('b')
      render(<Bound field={field} byId={byId} />)
      expect(screen.getByRole('dialog').textContent).toContain('Project 2 body')
      act(() => field.set('zzz'))
      expect(screen.getByRole('dialog').textContent).toContain('fetched zzz')
      act(() => field.set(''))
      fireEvent.click(document.querySelectorAll('tbody tr')[2] as HTMLElement)
      expect(field.value()).toBe('c')
      expect(screen.getByRole('dialog').textContent).toContain('Project 1 body')
    })

    test('a record opened by id carries the title detailTitleById gives it, a row the one detailTitle gives', () => {
      const field = urlField('zzz')
      const title = (id: string): string => `Edit ${id}`
      render(
        <Bound
          field={field}
          byId={byId}
          extra={{ detailTitle: (row: Row) => title(row.id), detailTitleById: title }}
        />,
      )
      expect(screen.getByRole('dialog', { name: 'Edit zzz' }).textContent).toContain('fetched zzz')
      act(() => field.set('b'))
      expect(screen.getByRole('dialog', { name: 'Edit b' }).textContent).toContain('Project 2 body')
    })

    test('without detail every activation opens through detailById, on the row id', () => {
      function ByIdOnly(): ReactElement {
        const c = col<Row>()
        const t = useDataTable<Row>({
          id: 'detail-by-id-only',
          label: 'Rows',
          columns: [c.text('name', { filter: 'text' })],
          data: ROWS,
          getRowId: (r) => r.id,
          mode: { kind: 'client' },
          detailTitle: (row) => `Edit ${row.id}`,
          detailById: byId,
        })
        return <DataTable table={t} />
      }
      render(<ByIdOnly />)
      fireEvent.click(document.querySelectorAll('tbody tr')[1] as HTMLElement)
      const dialog = screen.getByRole('dialog', { name: 'Edit b' })
      expect(dialog.textContent).toContain('fetched b')
    })
  })
})

/** An enum field with a fallback, as a page store's filter: `clear()` returns it to `all`. */
function filterField(key: string): ControlHandle<string> & { set(v: string): void } {
  let value = 'all'
  const listeners = new Set<() => void>()
  const set = (next: string): void => {
    value = next
    for (const listener of listeners) listener()
  }
  return {
    key,
    kind: 'enum',
    get isDefault() {
      return value === 'all'
    },
    useValue: () => [
      useSyncExternalStore(
        (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        () => value,
        () => value,
      ),
      set,
    ],
    useSource: () => ({ source: 'own', inherited: undefined }),
    clear: () => set('all'),
    set,
  }
}

describe('page filters bound to the table', () => {
  const state = filterField('state')
  const name = filterField('name')
  function Bound(): ReactElement {
    return (
      <Subject
        options={
          {
            filters: [
              { state: state, match: (row: Row, value: string) => row.state === value },
              { state: name, match: (row: Row, value: string) => row.name === value },
            ],
          } as Options
        }
      />
    )
  }
  afterEach(() => {
    state.clear()
    name.clear()
  })

  test('rows narrow by every field off its default, with no page code', () => {
    render(<Bound />)
    expect(names()).toHaveLength(3)
    act(() => state.set('Eng'))
    expect(names()).toEqual(['Project 2'])
    act(() => state.set('Engineering'))
    expect(names()).toHaveLength(2)
    act(() => name.set('Project 1'))
    expect(names()).toEqual(['Project 1'])
  })

  test('a re-render with the same kept rows gives the engine the same array', () => {
    const spy = spyOn(tableEngine, 'useAppTable')
    const last = (): unknown => (spy.mock.calls.at(-1) as unknown as [{ data: unknown }])[0].data
    act(() => state.set('Engineering'))
    const view = render(<Bound />)
    const first = last()
    view.rerender(<Bound />)
    expect(last()).toBe(first)
    act(() => state.set('Eng'))
    expect(last()).not.toBe(first)
    expect(names()).toEqual(['Project 2'])
    spy.mockRestore()
  })

  test('no row left draws Clear filters, which clears exactly the bound fields', () => {
    render(<Bound />)
    act(() => {
      state.set('Eng')
      name.set('Project 1')
    })
    expect(document.querySelector('[data-slot="table-empty"]')?.textContent).toContain('No')
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(state.isDefault).toBe(true)
    expect(name.isDefault).toBe(true)
    expect(names()).toHaveLength(3)
  })
})

describe('the empty sentence of a table the page filtered', () => {
  const state = filterField('state')
  const name = filterField('name')
  const bound = (empty?: Options['empty']): ReactElement => (
    <Subject
      options={
        {
          filters: [
            { state: state, match: (row: Row, value: string) => row.state === value },
            { state: name, match: (row: Row, value: string) => row.name === value },
          ],
          ...(empty !== undefined && { empty }),
        } as Options
      }
    />
  )
  const sentence = (): string | null | undefined =>
    document.querySelector('[data-slot="table-empty"]')?.textContent
  afterEach(() => {
    state.clear()
    name.clear()
  })

  test('the page cause replaces the default and Clear filters stays', () => {
    render(bound({ cause: 'No Issue matches this filter.' }))
    act(() => state.set('Nope'))
    expect(sentence()).toContain('No Issue matches this filter.')
    expect(sentence()).not.toContain('No rows match')
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeTruthy()
  })

  test('without a cause the default names filters only, there being no search', () => {
    render(bound())
    act(() => state.set('Nope'))
    expect(sentence()).toContain('No rows match the current filters')
    expect(sentence()).not.toContain('search')
  })

  test('a search phrase keeps the default that names the search, over the page cause', () => {
    render(
      <Subject
        options={
          {
            state: {
              useValue: () =>
                [
                  {
                    v: 1,
                    request: { q: 'zzz', filters: [], sort: [], page: 1, pageSize: 25 },
                    display: { visibility: {} },
                  },
                  () => undefined,
                ] as never,
            },
            filters: [{ state: state, match: (row: Row, value: string) => row.state === value }],
            empty: { cause: 'No Issue matches this filter.' },
          } as Options
        }
      />,
    )
    act(() => state.set('Eng'))
    expect(sentence()).toContain('No rows match the current search and filters')
  })
})

describe('a table acts on and shows the rows the reader sees', () => {
  /** A client table of one row a page, so ticking the page offers every matching row. */
  const onePerPage = (q: string) => {
    const state = {
      v: 1,
      request: { q, filters: [], sort: [], page: 1, pageSize: 1 },
      display: { visibility: {} },
    }
    return { useValue: () => [state, () => undefined] as never }
  }
  const selectEveryRow = (total: number): void => {
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }))
    fireEvent.click(screen.getByRole('button', { name: `Select all ${total} rows` }))
  }

  test('select all with a search hands run() only the matching rows', () => {
    const run = mock((_target: BulkTarget<Row>) => undefined)
    render(
      <Subject
        options={{
          state: onePerPage('project 1'),
          pager: 'pages',
          selection: { selectAll: true, bulk: [{ id: 'x', label: 'Archive', run }] },
        }}
      />,
    )
    selectEveryRow(2)
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(run.mock.calls[0]?.[0].rows.map((r) => r.id)).toEqual(['a', 'c'])
  })

  test('a changed page filter clears all-matching', () => {
    const field = urlField('')
    render(
      <Subject
        options={{
          state: onePerPage(''),
          pager: 'pages',
          selection: { selectAll: true, bulk: [] },
          filters: [
            {
              state: { ...field, isDefault: false },
              match: (row: Row, state: string) => state === '' || row.state === state,
            },
          ] as never,
        }}
      />,
    )
    selectEveryRow(3)
    expect(screen.getByRole('status').textContent).toBe('All 3 rows selected')
    act(() => field.set('Engineering'))
    expect(document.querySelector('[data-slot="table-bulk"]')).toBeNull()
  })

  test.each([
    ['a declared detail', { detail: (row: Row) => <span>{row.name} body</span> }],
    ['the auto detail', {}],
  ])('%s follows a row that sorts off the page', async (_name, detail) => {
    const state = {
      v: 1,
      request: { q: '', filters: [], sort: [{ id: 'amount', desc: false }], page: 1, pageSize: 1 },
      display: { visibility: {} },
    }
    const options = {
      state: { useValue: () => [state, () => undefined] as never },
      pager: 'pages' as const,
      ...detail,
    }
    const view = render(<Subject options={options} />)
    fireEvent.click(document.querySelector('tbody tr') as HTMLElement)
    await settle()
    const edited = ROWS.map((r) => (r.id === 'c' ? { ...r, name: 'Renamed', amount: 99 } : r))
    view.rerender(<Subject options={{ ...options, data: edited }} />)
    expect(names()).toEqual(['Project 10'])
    expect(screen.getByRole('dialog').textContent).toContain('Renamed')
  })

  test.each([
    ['a client table', { kind: 'client' }],
    ['a server table with a row count', { kind: 'server', rowCount: 3 }],
  ])("pager 'more' with no cursor draws the pages on %s", (_name, mode) => {
    render(<Subject options={{ pager: 'more', pageSize: 1, mode: mode as never }} />)
    expect(screen.getByRole('button', { name: 'Next page' })).toBeTruthy()
  })
})

describe('a row open in the page aside follows edits', () => {
  const c = col<Row>()
  const edited = (id: string, name: string): Row[] =>
    ROWS.map((r) => (r.id === id ? { ...r, name } : r))
  const asideText = (): string =>
    document.querySelector('[data-slot="page-aside"]')?.textContent ?? ''
  const title = (): string | null | undefined =>
    document.querySelector('[data-slot="page-aside"]')?.getAttribute('aria-label')
  const click = (table: number, row: number): void => {
    const body = document.querySelectorAll('tbody')[table] as HTMLElement
    fireEvent.click(body.querySelectorAll('tr')[row] as HTMLElement)
  }

  function Pane({ data, declared }: { data: Row[]; declared: boolean }): ReactElement {
    const t = useDataTable<Row>({
      id: 'aside-follow-test',
      label: 'Rows',
      columns: [c.entity('name', { header: 'Name' })],
      // New row objects on every render: following them must not loop.
      data: data.map((r) => ({ ...r })),
      getRowId: (r) => r.id,
      mode: { kind: 'client' },
      ...(declared && {
        detail: (row: Row) => (
          <>
            <span>{row.name} body</span>
            <input aria-label="Note" />
          </>
        ),
        detailTitle: (row: Row) => `Edit ${row.name}`,
      }),
    })
    return <DataTable table={t} />
  }

  const view = (data: Row[], declared: boolean): ReactElement => (
    <Page>
      <Pane data={data} declared={declared} />
      <PageAside title="Inspector">own</PageAside>
    </Page>
  )

  test('title and body of a declared detail follow, and typed text stays', async () => {
    setWidth(1440)
    const { rerender } = render(view(ROWS, true))
    click(0, 1)
    await settle()
    const note = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Note' })
    fireEvent.change(note(), { target: { value: 'typed' } })
    rerender(view(edited('b', 'Renamed'), true))
    await settle()
    expect(title()).toBe('Edit Renamed')
    expect(asideText()).toContain('Renamed body')
    expect(note().value).toBe('typed')
  })

  test('title and body of an automatic detail follow', async () => {
    setWidth(1440)
    const { rerender } = render(view(ROWS, false))
    click(0, 1)
    await settle()
    rerender(view(edited('b', 'Renamed'), false))
    await settle()
    expect(title()).toBe('Renamed')
    expect(asideText()).toContain('Renamed')
    expect(asideText()).not.toContain('Project 2')
  })

  test("an edit of the row one table showed before leaves the other table's row open", async () => {
    setWidth(1440)
    const two = (first: Row[]): ReactElement => (
      <Page>
        <Pane data={first} declared />
        <Pane data={ROWS} declared />
        <PageAside title="Inspector">own</PageAside>
      </Page>
    )
    const { rerender } = render(two(ROWS))
    click(0, 1)
    await settle()
    click(1, 2)
    await settle()
    rerender(two(edited('b', 'Renamed')))
    await settle()
    expect(title()).toBe('Edit Project 1')
    expect(asideText()).toContain('Project 1 body')
  })
})

describe('a page multi filter whose default is not empty', () => {
  const none: readonly string[] = []
  const picked = externalField<readonly string[]>(
    { get: () => none, set: () => undefined, subscribe: () => () => undefined },
    { key: 'state', kind: 'multi', fallback: ['Eng'] },
  )

  test('emptied, it keeps every row', () => {
    render(
      <Subject
        options={
          {
            filters: [
              {
                state: picked,
                match: (row: Row, values: readonly string[]) => values.includes(row.state),
              },
            ],
          } as unknown as Options
        }
      />,
    )
    expect(names()).toHaveLength(3)
  })
})

describe('a codec that holds only some of the columns', () => {
  test('a column beyond it offers no sort; a held one does', () => {
    const c = col<Row>()
    const fixed = [c.text('name', { header: 'Name', filter: 'text' })]
    const codec = tableCodec(c.codec(fixed))
    function Partial(): ReactElement {
      const memory = useMemoryHandle()
      const t = useDataTable({
        id: 'partial-codec',
        label: 'Rows',
        columns: [...fixed, c.money('amount', { currency: 'EUR', header: 'Amount' })],
        data: ROWS,
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        state: { ...memory, codec } as unknown as StateHandle<
          TableState<ColumnKeysOf<typeof fixed>>
        >,
      })
      return <DataTable table={t} />
    }
    render(<Partial />)
    const sortItem = { name: 'Sort ascending' }
    fireEvent.click(headerButton('Amount (EUR)'))
    expect(screen.queryByRole('menuitemradio', sortItem)).toBeNull()
    expect(
      screen.getByRole('columnheader', { name: /^Amount/ }).getAttribute('aria-sort'),
    ).toBeNull()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    fireEvent.click(headerButton('Name'))
    expect(screen.getByRole('menuitemradio', sortItem)).toBeDefined()
  })
})
