/**
 * A read-only result list: `columnMenu: false` draws plain headers and `onRowActivate: false` makes
 * rows open nothing, so the table holds no tab stop of its own.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { col } from '../core/kinds'
import { useDataTable } from '../use-data-table'
import { DataTable } from './data-table'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

type Row = { id: string; card: string; names: string }
const ROWS: Row[] = [
  { id: 'a', card: '5', names: 'Ada, Lin' },
  { id: 'b', card: '8', names: 'Sam' },
]

const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex]'

function Subject({ quiet }: { quiet: boolean }): ReactElement {
  const c = col<Row>()
  const t = useDataTable<Row>({
    id: 'quiet-list',
    label: 'Votes',
    columns: [
      c.text('card', { header: 'Card', sortable: false }),
      c.text('names', { header: 'Voted by', sortable: false }),
    ],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    resizable: false,
    contextMenu: false,
    ...(quiet && { columnMenu: false, onRowActivate: false as const }),
  })
  return <DataTable table={t} />
}

describe('a read-only list', () => {
  test('with both options holds nothing focusable', () => {
    const { container } = render(<Subject quiet />)
    expect(screen.getByRole('columnheader', { name: 'Voted by' }).textContent).toBe('Voted by')
    expect(container.textContent).toContain('Ada, Lin')
    expect([...container.querySelectorAll(FOCUSABLE)].map((el) => el.outerHTML)).toEqual([])
    expect(container.querySelector('[data-context-trigger], [data-activatable]')).toBeNull()
  })

  test('by default keeps the header menus and the row stop', () => {
    const { container } = render(<Subject quiet={false} />)
    expect(container.querySelectorAll('[data-column-menu]')).toHaveLength(2)
    expect(container.querySelectorAll('tr[tabindex="0"]')).toHaveLength(1)
  })
})
