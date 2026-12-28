/**
 * The layout toggle of `TableToolbar`: an icon-only switch, so each item names its layout in a
 * `Tooltip` (a native `title` has no key, a 1.5 s delay and no touch) and keeps its own accessible name.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { col } from '../core/kinds'
import { DataTable } from '../parts/data-table'
import { TableToolbar } from '../parts/toolbar'
import { useDataTable } from '../use-data-table'
import { settle } from '../../../tests/support/settle'

type Deal = { id: string; name: string; stage: string }

const DEALS: Deal[] = [
  { id: 'a', name: 'Acme', stage: 'new' },
  { id: 'b', name: 'Bolt', stage: 'won' },
]

beforeEach(() => localStorage.clear())
afterEach(cleanup)

function Subject(): ReactElement {
  const c = col<Deal>()
  const t = useDataTable<Deal>({
    id: 'deals',
    label: 'Deals',
    columns: [
      c.entity('name', { header: 'Deal' }),
      c.select('stage', {
        header: 'Stage',
        label: (d) => `Stage of ${d.name}`,
        options: ['new', 'won'],
        commit: () => undefined,
      }),
    ],
    data: DEALS,
    getRowId: (d) => d.id,
    mode: { kind: 'client' },
    layouts: ['table', 'board', 'gallery'],
  })
  return (
    <>
      <TableToolbar table={t} />
      <DataTable table={t} />
    </>
  )
}

const hover = async (el: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.pointerEnter(el, { pointerType: 'mouse' })
    fireEvent.mouseEnter(el)
    fireEvent.mouseMove(el)
  })
}

describe('the layout toggle', () => {
  test('each switch item names its layout in a tooltip and carries no native title', async () => {
    render(<Subject />)
    const group = screen.getByRole('group', { name: 'Layout' })
    const names = ['Table', 'Board', 'Gallery']
    for (const name of names) {
      const item = screen.getByRole('button', { name })
      expect(item.hasAttribute('title')).toBe(false)
      expect(group.contains(item)).toBe(true)
    }
    for (const name of names) {
      const item = screen.getByRole('button', { name })
      await hover(item)
      await settle({ until: () => expect(screen.getByRole('tooltip').textContent).toBe(name) })
      act(() => {
        // jsdom boxes are empty, so a leave at 0,0 reads as still on the way to the popup
        fireEvent.pointerLeave(item, { pointerType: 'mouse', clientX: 500, clientY: 500 })
        fireEvent.mouseLeave(item)
      })
      await settle({
        until: () => expect(document.querySelector('[role="tooltip"]') === null).toBe(true),
      })
    }
  })
})
