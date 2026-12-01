/**
 * The built-in words a part reads outside its own markup (a column default, a save's fallback, a
 * mark's caption) come in the provider's language too.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render, screen } from '@testing-library/react'
import { BasaltProvider } from '../core/provider'
import { Stepper } from '../controls/stepper'
import { SUBMIT_FAILED, useShownError } from '../controls/submit'
import { DataTable } from '../table/parts/data-table'
import { col } from '../table/core/kinds'
import { useDataTable } from '../table/use-data-table'
import { de } from './de'

afterEach(cleanup)

type Row = { id: string; on: boolean }

function Flags() {
  const table = useDataTable<Row>({
    id: 'flags',
    label: 'Flags',
    data: [{ id: 'a', on: true }],
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    columns: [col<Row>().text('id'), col<Row>().boolean('on'), col<Row>().actions([])],
  })
  return <DataTable table={table} />
}

function Run() {
  const columns = col<Row>()
  const table = useDataTable<Row>({
    id: 'run',
    label: 'Run',
    data: [{ id: 'a', on: false }],
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
    columns: columns.run('day', ['mon'], {
      key: (day) => day,
      header: () => 'Montag',
      column: (id) => columns.boolean('on', { id }),
    }),
  })
  return <DataTable table={table} />
}

function Shown({ error }: { error: string }) {
  return <output>{useShownError(error)}</output>
}

describe('built-in words under the German pack', () => {
  test('a boolean column and an unnamed actions column', () => {
    render(
      <BasaltProvider locale="de-DE" messages={de}>
        <Flags />
      </BasaltProvider>,
    )
    expect(screen.getAllByText('Ja', { exact: false }).length).toBeGreaterThan(0)
    expect(screen.getByText('Aktionen')).toBeTruthy()
    expect(screen.queryByText('Yes', { exact: false })).toBeNull()
  })

  test('a run keeps its own header over a boolean column’s words', () => {
    render(
      <BasaltProvider locale="de-DE" messages={de}>
        <Run />
      </BasaltProvider>,
    )
    expect(screen.getAllByText('Montag', { exact: false }).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Nein', { exact: false }).length).toBeGreaterThan(0)
    expect(screen.queryByText('On')).toBeNull()
  })

  test('a stepper’s name and the save fallback; an app’s own error stays', () => {
    render(
      <BasaltProvider locale="de-DE" messages={de}>
        <Stepper steps={[{ label: 'A' }, { label: 'B' }, { label: 'C' }]} step={0} />
        <Shown error={SUBMIT_FAILED} />
        <Shown error="Quota exceeded" />
      </BasaltProvider>,
    )
    expect(screen.getByRole('navigation', { name: de['controls.stepperProgress'] })).toBeTruthy()
    expect(screen.getByText(de['controls.submitFailed'])).toBeTruthy()
    expect(screen.getByText('Quota exceeded')).toBeTruthy()
  })
})
