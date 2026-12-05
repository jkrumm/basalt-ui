/**
 * `nested.blank` (Issue 5088): a row below the root draws nothing where it has no value; the roots
 * keep the dash.
 */
import { describe, expect, test } from 'bun:test'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { col } from '../core/kinds'
import { useDataTable } from '../use-data-table'
import { DataTable } from './data-table'

type Row = { id: string; name: string; note?: string; qty?: number; parent?: string }
const SAID: readonly Row[] = [
  { id: 'a', name: 'Alpha', qty: 3, note: 'x' },
  { id: 'a1', name: '', parent: 'a' },
]
const ROWS: readonly Row[] = [
  { id: 'a', name: 'Alpha', qty: 3 },
  { id: 'a1', name: '', note: 'Ana, Ben, Cy', parent: 'a' },
]
const c = col<Row>()
const columns = [c.entity('name'), c.text('note'), c.number('qty')]

function Subject({ blank, said = false }: { blank: boolean; said?: boolean }): ReactElement {
  const t = useDataTable<Row>({
    id: `nested-blank-${blank}`,
    label: 'Rows',
    columns,
    data: said ? SAID : ROWS,
    ...(said && {
      rowState: (r: Row) =>
        r.parent === undefined ? undefined : { state: 'muted' as const, text: 'Closed' },
    }),
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    nested: { parentOf: (r) => r.parent, blank },
  })
  return <DataTable table={t} />
}

const dashes = (row: number): number =>
  document.querySelectorAll(`tbody tr:nth-child(${row}) [data-slot="table-absent"]`).length

describe('nested rows without a value', () => {
  test('draw the dash by default', () => {
    render(<Subject blank={false} />)
    expect(dashes(1)).toBe(1)
    expect(dashes(2)).toBe(1)
  })

  test('with blank the continuation row draws nothing and the root keeps its dash', () => {
    render(<Subject blank />)
    expect(dashes(1)).toBe(1)
    expect(dashes(2)).toBe(0)
    expect(document.querySelector('tbody tr:nth-child(2)')?.textContent).toContain('Ana, Ben, Cy')
  })

  test('a blank cell that speaks a row text is no card-hidden cell', () => {
    render(<Subject blank said />)
    const speaker = document.querySelector(
      'tbody tr:nth-child(2) [data-slot="table-row-text"]:not([data-rest])',
    )
    expect(speaker?.textContent).toBe('Closed')
    expect(speaker?.closest('[data-slot="table-cell"]')?.hasAttribute('data-card')).toBe(false)
  })
})
