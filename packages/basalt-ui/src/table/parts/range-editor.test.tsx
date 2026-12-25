import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { settled } from '../../testing/settled'
import { col } from '../core/kinds'
import { modelOf, useDataTable } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { NumberRangeEditor } from './range-editor'
import type { FilterableSpec } from './toolbar-filters'
import type { KindSpec } from '../core/kinds-spec'

type Row = { id: string; amount: number }
const c = col<Row>()

let latest: TableModel<Row>

afterEach(cleanup)

function Editor(): ReactElement | null {
  const t = useDataTable<Row>({
    id: 'range',
    label: 'Rows',
    columns: [c.number('amount', { header: 'Amount', filter: 'range', bounds: [5, 5000] })],
    data: [{ id: 'a', amount: 15 }],
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  const model = modelOf(t)
  useEffect(() => {
    latest = model
  })
  const spec = model.specs[0] as KindSpec<Row> & FilterableSpec
  return <NumberRangeEditor model={model} spec={spec} />
}

describe('the range editor slider', () => {
  test('an off-step minimum survives a drag of the other thumb', async () => {
    render(<Editor />)
    latest.state.setRequest({ filters: [{ id: 'amount', op: 'range', values: ['15', ''] }] })
    await settled()
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Max' }), { key: 'ArrowLeft' })
    await settled()
    expect(latest.state.request.filters[0]?.values[0]).toBe('15')
  })
})
