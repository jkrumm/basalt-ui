/** One change in a `Belt`, a flat `RowList` and a `DataTable`: pointing at any one lights the others. */
import { beforeAll, afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { col } from '../table/core/kinds'
import { DataTable } from '../table/parts/data-table'
import { useDataTable } from '../table/use-data-table'
import { Belt } from '../ui/belt'
import { RowList } from './row-list'
import { loadFlatList } from './row-list-flat.test-support'

type Change = { id: string; name: string }

const c = col<Change>()
const columns = [c.text('name', { header: 'Name' })] as const
const DATA: readonly Change[] = [{ id: '7', name: 'Mail saves' }]

function Page(): ReactElement {
  const table = useDataTable({
    id: 'changes',
    label: 'Changes',
    columns,
    data: DATA,
    getRowId: (row) => row.id,
    getChangeId: (row) => row.id,
    mode: { kind: 'client' },
  })
  return (
    <>
      <Belt
        aria-label="b"
        stations={[{ id: 's', label: 'Building', items: [{ id: '7', label: 'Mail saves' }] }]}
      />
      <RowList
        size={32}
        items={[
          { key: '7', label: 'Mail saves', change: '7' },
          { key: '8', label: 'Drafts tab', change: '8' },
        ]}
      />
      <DataTable table={table} />
    </>
  )
}

const mark = (): HTMLElement => screen.getByRole('button', { name: 'Mail saves, at work' })
const listRow = (): HTMLElement =>
  document.querySelector('[data-slot="row-list-row"]') as HTMLElement
const tableRow = (): HTMLElement =>
  document.querySelector('tbody [data-slot="table-row"]') as HTMLElement
const lit = (): boolean[] =>
  [mark(), listRow(), tableRow()].map((el) => el.hasAttribute('data-lit'))

beforeAll(loadFlatList)
afterEach(cleanup)

describe('rows of one change', () => {
  test('a pointer on any part lights all three, and leaving puts them out', () => {
    render(<Page />)
    for (const part of [mark, listRow, tableRow]) {
      fireEvent.pointerEnter(part())
      expect(lit()).toEqual([true, true, true])
      fireEvent.pointerLeave(part())
      expect(lit()).toEqual([false, false, false])
    }
  })

  test('the keyboard does the same, on rows with nothing to press too', () => {
    render(<Page />)
    const stop = listRow().querySelector('[data-row-focus]') as HTMLElement
    expect(stop.tabIndex).toBe(0)
    expect(tableRow().tabIndex).toBe(0)
    for (const part of [mark, () => stop, tableRow]) {
      act(() => part().focus())
      expect(lit()).toEqual([true, true, true])
      act(() => part().blur())
      expect(lit()).toEqual([false, false, false])
    }
  })
})
