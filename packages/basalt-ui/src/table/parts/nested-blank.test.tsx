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
const ROWS: readonly Row[] = [
  { id: 'a', name: 'Alpha', qty: 3 },
  { id: 'a1', name: '', note: 'Ana, Ben, Cy', parent: 'a' },
]
const c = col<Row>()
const columns = [c.entity('name'), c.text('note'), c.number('qty')]

function Subject({ blank }: { blank: boolean }): ReactElement {
  const t = useDataTable<Row>({
    id: `nested-blank-${blank}`,
    label: 'Rows',
    columns,
    data: ROWS,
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
})
