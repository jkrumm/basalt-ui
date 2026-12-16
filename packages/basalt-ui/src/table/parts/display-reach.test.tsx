/**
 * A column the plan hides at the table's width stays reachable: a priority 3 column draws only from
 * `data-full-at` up (never above 1800 px of columns), so the Display list says where it shows. At 1200 px
 * every column of a wide table is either drawn or named there.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { col } from '../core/kinds'
import { useDataTable } from '../use-data-table'
import { DataTable } from './data-table'
import { TableToolbar } from './toolbar'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

type Row = {
  id: string
  name: string
  owner: string
  plan: string
  seats: number
  weekly: number
  region: string
  health: string
  seen: string
  renews: string
  source: string
  note: string
}
const c = col<Row>()
const CONTAINER_PX = 1200

const wide = [
  c.entity('name', { header: 'Account' }),
  c.text('owner', { header: 'Owner' }),
  c.text('plan', { header: 'Plan' }),
  c.number('seats', { header: 'Seats' }),
  c.number('weekly', { header: 'Weekly users' }),
  c.text('region', { header: 'Region' }),
  c.text('health', { header: 'Health' }),
  c.text('seen', { header: 'Last seen' }),
  c.text('renews', { header: 'Renews' }),
  c.text('source', { header: 'Source' }),
  c.text('note', { header: 'Note' }),
]

function Subject({ columns }: { columns: typeof wide }): ReactElement {
  const t = useDataTable<Row>({
    id: 'display-reach',
    label: 'Accounts',
    columns,
    data: [
      {
        id: 'a',
        name: 'Acme',
        owner: 'Ada',
        plan: 'Pro',
        seats: 3,
        weekly: 2,
        region: 'EU',
        health: 'ok',
        seen: 'today',
        renews: 'May',
        source: 'web',
        note: '',
      },
    ],
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    views: {},
  })
  return (
    <>
      <TableToolbar table={t} />
      <DataTable table={t} />
    </>
  )
}

const openDisplay = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /^Display/ }))
  })
}

describe('a column the plan hides stays reachable', () => {
  test('11 columns at 1200 px: each is drawn or named in the Display list', async () => {
    const view = render(<Subject columns={wide} />)
    await openDisplay()
    const root = view.container.querySelector('[data-slot="table-root"]')
    const fullAt = Number(root?.getAttribute('data-full-at') ?? Infinity)
    const priorities = [...view.container.querySelectorAll('colgroup col[data-priority]')].map(
      (el) => el.getAttribute('data-priority'),
    )
    const headers = [...view.container.querySelectorAll('[role="columnheader"]')].map(
      (el) => el.textContent ?? '',
    )
    expect(headers).toHaveLength(wide.length)
    expect(priorities).toHaveLength(wide.length)
    const hidden = headers.filter((_, i) => priorities[i] === '3' && !(fullAt <= CONTAINER_PX))
    expect(hidden.length).toBeGreaterThan(0)
    const named = [...document.querySelectorAll('[data-slot="table-display-reach"]')].filter(
      (el) => (el.textContent ?? '') !== '',
    )
    const listed = named.map((el) => el.parentElement?.textContent ?? '')
    for (const header of hidden) {
      expect(listed.some((text) => text.includes(header))).toBe(true)
    }
  })

  test('a priority 3 column names the width it needs, or that no width shows it', async () => {
    const view = render(<Subject columns={wide} />)
    await openDisplay()
    const root = view.container.querySelector('[data-slot="table-root"]')
    const fullAt = root?.getAttribute('data-full-at')
    const notes = [...document.querySelectorAll('[data-slot="table-display-reach"]')]
      .map((el) => el.textContent ?? '')
      .filter((text) => text !== '')
    expect(notes.length).toBeGreaterThan(0)
    expect(
      notes.every((text) => (fullAt === null ? /^Never shown$/ : /^From [\d,]+ px$/).test(text)),
    ).toBe(true)
  })

  test('a table whose columns all draw has no note', async () => {
    render(<Subject columns={wide.slice(0, 3)} />)
    await openDisplay()
    const notes = [...document.querySelectorAll('[data-slot="table-display-reach"]')]
    expect(notes.every((el) => el.textContent === '')).toBe(true)
  })
})
