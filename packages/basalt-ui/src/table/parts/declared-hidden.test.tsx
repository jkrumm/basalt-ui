/**
 * A column declared hidden (`show: false`) is part of the declared table: it draws without the column,
 * the base tab reads clean, the Display list holds it unchecked, and turning it on is the edit.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { settled } from '../../testing/settled'
import { col } from '../core/kinds'
import { createState } from '../core/state'
import { useDataTable, modelOf } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { DataTable } from './data-table'
import { TableToolbar } from './toolbar'
import { isBaseDirty, isViewDirty } from './views-model'

afterEach(() => {
  cleanup()
  localStorage.clear()
})
beforeEach(() => localStorage.clear())

type Row = { id: string; name: string; origin: string; amount: number }
const c = col<Row>()
let latest: TableModel<Row> | undefined
const model = (): TableModel<Row> => {
  if (latest === undefined) throw new Error('no table rendered')
  return latest
}

function Subject(): ReactElement {
  const t = useDataTable<Row>({
    id: 'declared-hidden',
    label: 'Rows',
    columns: [
      c.entity('name', { header: 'Name' }),
      c.text('origin', { header: 'Origin', show: false }),
      c.number('amount', { header: 'Amount' }),
    ],
    data: [{ id: 'a', name: 'Acme', origin: 'Web', amount: 3 }],
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    views: {},
  })
  const built = modelOf(t)
  useEffect(() => {
    latest = built
  })
  return (
    <>
      <TableToolbar table={t} />
      <DataTable table={t} />
    </>
  )
}

const shownHeaders = (): string[] =>
  [...document.querySelectorAll('[role="columnheader"]')].map((h) => h.textContent ?? '')

describe('a column declared hidden', () => {
  test('draws without it, and All rows reads clean', async () => {
    render(<Subject />)
    await settled()
    expect(model().declaredHidden).toEqual(['origin'])
    expect(shownHeaders().join(' ')).not.toContain('Origin')
    expect(model().state.display.visibility).toEqual({ origin: false })
    expect(isBaseDirty(model().state.state, model().declaredHidden)).toBe(false)
    expect(document.querySelector('[data-slot="table-view-modified"]')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Discard' })).toBeNull()
  })

  test('the Display list holds it unchecked and turning it on shows it, as the edit', async () => {
    render(<Subject />)
    fireEvent.click(screen.getByRole('button', { name: /^Display/ }))
    await settled()
    const box = screen.getByRole('checkbox', { name: 'Origin' })
    expect(box.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(box)
    await settled()
    expect(shownHeaders().join(' ')).toContain('Origin')
    expect(isBaseDirty(model().state.state, model().declaredHidden)).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Origin' }))
    await settled()
    expect(shownHeaders().join(' ')).not.toContain('Origin')
    expect(isBaseDirty(model().state.state, model().declaredHidden)).toBe(false)
  })

  test("hiding another column keeps it hidden and stores only the reader's own choice", async () => {
    render(<Subject />)
    await settled()
    act(() =>
      model().state.setDisplay({
        visibility: { ...model().state.display.visibility, amount: false },
      }),
    )
    await settled()
    expect(
      JSON.parse(localStorage.getItem('basalt:table:declared-hidden') ?? '{}').value.visibility,
    ).toEqual({
      amount: false,
    })
    expect(shownHeaders().join(' ')).not.toContain('Origin')
  })
})

describe('the dirty checks against the declared table', () => {
  const state = { ...createState(), display: { visibility: { origin: false } } }
  test('a view that says nothing of a declared column has it hidden', () => {
    const view = { id: 'v', name: 'V', state: createState() }
    expect(isViewDirty(view, state, ['origin'])).toBe(false)
    expect(isViewDirty(view, state)).toBe(true)
  })
})
