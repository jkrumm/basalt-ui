/**
 * What a table's detail holds while its record changes: a form with no key of its own shows the next
 * record's values after Discard, and one whose row leaves the data keeps the text.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { useAppForm } from '../form'
import { settled } from '../testing/settled'
import { Input } from '../ui/input'
import { col } from './core/kinds'
import { DataTable } from './parts/data-table'
import { useDataTable } from './use-data-table'

afterEach(cleanup)

type Row = { id: string; name: string }
const ROWS: Row[] = [
  { id: 'a', name: 'Alpha' },
  { id: 'b', name: 'Beta' },
]
const c = col<Row>()

function Edit({ name }: { name: string }): ReactElement {
  const form = useAppForm({ defaultValues: { name } })
  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="name">
          {(f) => <f.FormField label="Name">{(bind) => <Input {...bind} />}</f.FormField>}
        </form.AppField>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

function Table({ rows = ROWS }: { rows?: Row[] }): ReactElement {
  const table = useDataTable<Row>({
    id: 'detail-guard',
    label: 'Orders',
    columns: [c.entity('name', { header: 'Name' })],
    data: rows,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    detail: (r) => <Edit name={r.name} />,
  })
  return <DataTable table={table} />
}

const row = (n: number): HTMLElement =>
  document.querySelectorAll<HTMLElement>('tbody tr')[n] as HTMLElement
const input = (): HTMLInputElement =>
  screen.getByRole('textbox', { name: 'Name', hidden: true }) as HTMLInputElement
const type = async (value: string): Promise<void> => {
  fireEvent.change(input(), { target: { value } })
  await settled()
}

describe('a detail form with no key', () => {
  test('shows the next record after Discard, not the text of the last one', async () => {
    render(<Table />)
    await settled()
    fireEvent.click(row(0))
    await settled()
    await type('Alpha 2')
    fireEvent.click(row(1))
    await settled()
    expect(input().value).toBe('Alpha 2')
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    await settled()
    expect(input().value).toBe('Beta')
  })

  test('keeps its text when new data no longer holds its row', async () => {
    const { rerender } = render(<Table />)
    await settled()
    fireEvent.click(row(0))
    await settled()
    await type('Alpha 2')
    rerender(<Table rows={[{ id: 'b', name: 'Beta' }]} />)
    await settled()
    expect(input().value).toBe('Alpha 2')
  })
})
