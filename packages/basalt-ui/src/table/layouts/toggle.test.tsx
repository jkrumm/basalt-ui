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
    await new Promise((done) => setTimeout(done, 700))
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
      expect(screen.getByRole('tooltip').textContent).toBe(name)
      await act(async () => {
        fireEvent.pointerLeave(item, { pointerType: 'mouse' })
        fireEvent.mouseLeave(item)
        await new Promise((done) => setTimeout(done, 50))
      })
      expect(document.querySelector('[role="tooltip"]')).toBeNull()
    }
  })
})
