/**
 * Declared group heads (`group.heads`): a group draws with its count before any row is loaded, and
 * `onOpen` reports each opening so the page loads its rows then.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import type { TableGroupHead, UseDataTable } from '../contract'
import { col } from '../core/kinds'
import { useDataTable } from '../use-data-table'
import { DataTable } from './data-table'

type Row = { id: string; name: string; day: string; hours: number }

const HEADS: TableGroupHead[] = [
  { value: '2026-09-02', count: 2 },
  { value: '2026-09-01', count: 1 },
]
const LOADED: Row[] = [
  { id: 'a', name: 'Import', day: '2026-09-02', hours: 3 },
  { id: 'b', name: 'Export', day: '2026-09-02', hours: 4 },
]

function Subject({
  data = [],
  heads = HEADS,
  startClosed = true,
  onOpen,
}: {
  data?: Row[]
  heads?: TableGroupHead[]
  startClosed?: boolean
  onOpen?: (value: string) => void
}): ReactElement {
  // The display state is kept per table id, so each mount takes its own.
  const [id, _setId] = useState(() => `heads-${Math.random()}`)
  const c = col<Row>()
  const t = useDataTable<Row>({
    id,
    label: 'Ended',
    columns: [c.entity('name'), c.date('day'), c.number('hours', { footer: 'sum' })],
    data,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    now: Date.UTC(2026, 11, 1),
    group: { by: 'day', startClosed, heads, ...(onOpen !== undefined && { onOpen }) },
  } as UseDataTable<Row>)
  return <DataTable table={t} />
}

const groups = (container: HTMLElement): HTMLElement[] => [
  ...container.querySelectorAll<HTMLElement>('tbody tr[data-group]'),
]
const toggles = (): HTMLElement[] =>
  screen.getAllByRole('button').filter((b) => b.closest('[data-slot="table-group"]') !== null)
const click = async (button: HTMLElement | undefined): Promise<void> => {
  await act(async () => {
    fireEvent.click(button as HTMLElement)
  })
}

afterEach(() => {
  cleanup()
})

describe('declared group heads', () => {
  test('two heads and no rows draw closed, in order, with their counts and no footer', () => {
    const { container } = render(<Subject />)
    expect(groups(container).map((row) => row.hasAttribute('data-collapsed'))).toEqual([true, true])
    expect(toggles().map((b) => b.textContent)).toEqual(['Sep 2, 20262 rows', 'Sep 1, 20261 row'])
    expect(container.querySelector('tfoot')).toBeNull()
    expect(container.querySelector('[data-slot="table-group-reduce"]')).toBeNull()
  })

  test('opening a head reports it once, and again after it closed', async () => {
    const onOpen = mock<(value: string) => void>(() => {})
    const { rerender } = render(<Subject onOpen={onOpen} />)
    expect(onOpen).not.toHaveBeenCalled()
    await click(toggles()[0])
    rerender(<Subject onOpen={onOpen} />)
    expect(onOpen.mock.calls).toEqual([['2026-09-02']])
    await click(toggles()[0])
    await click(toggles()[0])
    expect(onOpen.mock.calls).toEqual([['2026-09-02'], ['2026-09-02']])
  })

  test('heads that start open are reported at mount', () => {
    const onOpen = mock<(value: string) => void>(() => {})
    render(<Subject startClosed={false} onOpen={onOpen} />)
    expect(onOpen.mock.calls).toEqual([['2026-09-02'], ['2026-09-01']])
  })

  test('loaded rows draw under their head, and only a whole group reduces', async () => {
    const { container } = render(<Subject data={LOADED} />)
    await click(toggles()[0])
    expect(container.textContent).toContain('Import')
    const [whole, unloaded] = groups(container)
    expect(whole?.querySelector('[data-slot="table-group-reduce"]')?.textContent).toContain('7')
    expect(unloaded?.querySelector('[data-slot="table-group-reduce"]')).toBeNull()
  })

  test('a row of no declared group does not make up for a head still unloaded', () => {
    const stray: Row = { id: 'z', name: 'Purge', day: '2026-08-31', hours: 9 }
    const { container } = render(<Subject data={[...LOADED, stray]} />)
    expect(container.querySelector('tfoot')).toBeNull()
  })

  test('an empty list of heads is an empty table', () => {
    const { container } = render(<Subject heads={[]} />)
    expect(groups(container)).toEqual([])
    expect(container.querySelector('[data-slot="table-empty"]')).not.toBeNull()
  })
})
