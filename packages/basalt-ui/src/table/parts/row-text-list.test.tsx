/**
 * A row state's text in the list layout (Issue 5088): the list is drawn as the phone list row whatever
 * `phone` says, so the cell that speaks is one that row keeps.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { col } from '../core/kinds'
import { modelOf, useDataTable } from '../use-data-table'
import { DataTable } from './data-table'

type Row = { id: string; name: string; qty: number; note: string; owner: string }
const ROWS: readonly Row[] = [{ id: 'a', name: 'Alpha', qty: 3, note: 'x', owner: 'Ada' }]
const c = col<Row>()
const columns = [
  c.entity('name'),
  c.text('owner', { card: 'detail' }),
  c.number('qty', { card: 'value' }),
  c.text('note', { card: 'meta' }),
]

afterEach(cleanup)

function Subject(): ReactElement {
  const t = useDataTable<Row>({
    id: 'row-text-list',
    label: 'Rows',
    columns,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    phone: 'fields',
    layouts: ['table', 'list'],
    // A custom detail leaves the column behind the tap out of the detail sheet, so `owner` is no card place.
    detail: () => null,
    rowState: () => ({ state: 'muted', text: 'Closed' }),
  })
  const model = modelOf(t)
  useEffect(() => {
    if (model.layout !== 'list') model.setLayout('list')
  })
  return <DataTable table={t} />
}

describe('the row text in the list layout', () => {
  test('is spoken by a cell the phone list row draws', () => {
    render(<Subject />)
    const speaker = document.querySelector('[data-slot="table-row-text"]:not([data-rest])')
    const cell = speaker?.closest('[data-slot="table-cell"]')
    expect(cell).not.toBeNull()
    expect(cell?.hasAttribute('data-phone-value') || cell?.hasAttribute('data-phone-meta')).toBe(
      true,
    )
  })
})
