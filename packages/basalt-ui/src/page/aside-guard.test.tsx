/**
 * A table whose record a page's `PageAside` shows keeps the unsaved edits guard: another row and
 * the aside's close ask before they drop what the form holds, and the question leaves with its panel.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { createLeaveGuard } from '../core/leave-guard'
import { useAppForm } from '../form'
import { col } from '../table/core/kinds'
import { DataTable } from '../table/parts/data-table'
import { useDataTable } from '../table/use-data-table'
import { settled } from '../testing/settled'
import { Input } from '../ui/input'
import { LeaveConfirm } from './leave-confirm'
import { Page } from './page'
import { PageAside } from './page-aside'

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
          {(f) => (
            <f.FormField label="Name">
              <Input />
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

function Table(): ReactElement {
  const table = useDataTable<Row>({
    id: 'aside-guard',
    label: 'Orders',
    columns: [c.entity('name', { header: 'Name' })],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    detail: (r) => <Edit key={r.id} name={r.name} />,
  })
  return <DataTable table={table} />
}

const row = (n: number): HTMLElement =>
  document.querySelectorAll<HTMLElement>('tbody tr')[n] as HTMLElement
const input = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Name' })
const asked = (): boolean => screen.queryByText('Discard unsaved changes?') !== null
const press = async (name: string | RegExp): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name }))
  await settled()
}

describe('the guard in a PageAside', () => {
  test('another row and the close ask while the form in the aside is dirty', async () => {
    render(
      <Page area="orders">
        <Table />
        <PageAside title="Details">
          <p>Pick a row</p>
        </PageAside>
      </Page>,
    )
    await settled()
    fireEvent.click(row(0))
    await settled()
    fireEvent.change(input(), { target: { value: 'Alpha 2' } })
    await settled()

    fireEvent.click(row(1))
    await settled()
    expect(asked()).toBe(true)
    await press('Keep editing')
    expect(input().value).toBe('Alpha 2')

    await press(/^Close/)
    expect(asked()).toBe(true)
    await press('Discard')
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull()
  })
})

describe('a question whose panel goes', () => {
  test('is dropped with it', async () => {
    const guard = createLeaveGuard()
    guard.hold()
    const { unmount } = render(<LeaveConfirm guard={guard} />)
    guard.request(() => {})
    expect(guard.pending()).toBe(true)
    unmount()
    expect(guard.pending()).toBe(false)
  })
})
