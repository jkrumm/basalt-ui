import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import type { DragData, DragEdge, DragLike } from '../core/ports'
import { DocumentTabs } from './document-tabs'
import type { DocumentTab } from './document-tabs'
import { drag } from './sortable-list'
import type { SortableMove } from './sortable-list'

const TABS: DocumentTab[] = [
  { id: 'readme', label: 'README', pinned: true },
  { id: 'notes', label: 'Notes', pinned: true },
  { id: 'plan', label: 'Plan' },
  { id: 'draw', label: 'Drawing' },
  { id: 'log', label: 'Log' },
]

const real = { ...drag }
let realMatchMedia: typeof window.matchMedia
type Item = Parameters<DragLike['item']>[0]
type Target = Parameters<DragLike['target']>[0]
type Watch = Parameters<DragLike['watch']>[0]
let items: Map<HTMLElement, Item>
let targets: Map<HTMLElement, Target>
let watchers: Set<Watch>
let moves: SortableMove[]
let closed: string[]
let selected: string[]
let pins: [string, boolean][]
let others: string[]

const widthAt = (wide: boolean): void => {
  window.matchMedia = ((query: string) => ({
    matches: wide,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

beforeEach(() => {
  items = new Map()
  targets = new Map()
  watchers = new Set()
  moves = []
  closed = []
  selected = []
  pins = []
  others = []
  realMatchMedia = window.matchMedia
  widthAt(true)
  drag.item = (o) => (items.set(o.element, o), () => void items.delete(o.element))
  drag.target = (o) => (targets.set(o.element, o), () => void targets.delete(o.element))
  drag.watch = (o) => (watchers.add(o), () => void watchers.delete(o))
})
afterEach(() => {
  cleanup()
  Object.assign(drag, real)
  window.matchMedia = realMatchMedia
})

function Harness({ closeOthers = true }: { closeOthers?: boolean }): ReactElement {
  const [tabs, setTabs] = useState(TABS)
  const [active, setActive] = useState('plan')
  return (
    <DocumentTabs
      label="Open files"
      tabs={tabs}
      activeId={active}
      onSelect={(id) => {
        selected.push(id)
        setActive(id)
      }}
      onClose={(id) => {
        closed.push(id)
        setTabs((prev) => prev.filter((tab) => tab.id !== id))
      }}
      onMove={(m) => {
        moves.push(m)
        setTabs((prev) => prev.toSpliced(m.from, 1).toSpliced(m.to, 0, prev[m.from]!))
      }}
      onPin={(id, pinned) => {
        pins.push([id, pinned])
        setTabs((prev) => prev.map((tab) => (tab.id === id ? { ...tab, pinned } : tab)))
      }}
      {...(closeOthers && { onCloseOthers: (id: string) => void others.push(id) })}
    />
  )
}

const tabOf = (name: string): HTMLElement => screen.getByRole('tab', { name })
const order = (): string[] => screen.getAllByRole('tab').map((tab) => tab.textContent ?? '')
const closeButtons = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('[data-document-tab="close"]'),
]
const boxOf = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-id="${id}"]`)!

/** An item of a tab's context menu (a native popover of plain buttons beside the tab). */
const menuItem = (id: string, name: string): HTMLElement | undefined =>
  [...boxOf(id).querySelectorAll<HTMLElement>('[data-slot="target-menu"] button')].find(
    (item) => item.textContent === name,
  )

const dragTab = (id: string, over: string, edge: DragEdge | null): void => {
  const source = items.get(boxOf(id))!
  const target: DragData | null = targets.get(boxOf(over))?.data ?? null
  act(() => {
    source.onDrag?.(true)
    targets.get(boxOf(over))?.onHover?.(edge)
  })
  act(() => {
    targets.get(boxOf(over))?.onHover?.(null)
    source.onDrag?.(false)
    for (const w of watchers) w.onDrop({ source: source.data, target, edge })
  })
}

describe('DocumentTabs', () => {
  test('draws one tab per entry with the active one selected', () => {
    render(<Harness />)
    expect(screen.getByRole('tablist', { name: 'Open files' })).toBeTruthy()
    expect(order()).toEqual(['README', 'Notes', 'Plan', 'Drawing', 'Log'])
    expect(tabOf('Plan').getAttribute('aria-selected')).toBe('true')
    expect(tabOf('Log').getAttribute('aria-selected')).toBe('false')
    fireEvent.click(tabOf('Log'))
    expect(selected).toEqual(['log'])
  })

  test('a close button is for the pointer alone: hidden, unnamed and never focused', () => {
    render(<Harness />)
    const buttons = closeButtons()
    expect(buttons).toHaveLength(3)
    expect(buttons[0]!.getAttribute('aria-hidden')).toBe('true')
    expect(buttons[0]!.getAttribute('aria-label')).toBeNull()
    expect(buttons[0]!.getAttribute('aria-describedby')).toBeNull()
    expect(buttons[0]!.getAttribute('tabindex')).toBe('-1')
    expect(fireEvent.mouseDown(buttons[0]!)).toBe(false)
    fireEvent.click(buttons[0]!)
    expect(closed).toEqual(['plan'])
  })

  test('every unpinned tab says Delete closes it', () => {
    render(<Harness />)
    expect(tabOf('Plan').getAttribute('aria-keyshortcuts')).toBe('Delete')
    expect(tabOf('README').getAttribute('aria-keyshortcuts')).toBeNull()
  })

  test("Close on an unpinned tab's context menu closes it, after Pin", async () => {
    render(<Harness />)
    fireEvent.contextMenu(tabOf('Log'))
    await waitFor(() => expect(menuItem('log', 'Close')).toBeDefined())
    const labels = [...boxOf('log').querySelectorAll('[data-slot="target-menu"] button')].map(
      (item) => item.textContent,
    )
    expect(labels.slice(0, 2)).toEqual(['Pin', 'Close'])
    fireEvent.click(menuItem('log', 'Close')!)
    expect(closed).toEqual(['log'])
    fireEvent.contextMenu(tabOf('README'))
    await waitFor(() => expect(menuItem('readme', 'Unpin')).toBeDefined())
    expect(menuItem('readme', 'Close')).toBeUndefined()
  })

  test('the trailing menu closes the shown tab unless it is pinned', async () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Close' }))
    expect(closed).toEqual(['plan'])
    cleanup()
    render(
      <DocumentTabs
        label="Open files"
        tabs={TABS}
        activeId="readme"
        onSelect={() => {}}
        onClose={() => {}}
        onMove={() => {}}
        onPin={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    await screen.findAllByRole('menuitemradio')
    expect(screen.queryByRole('menuitem', { name: 'Close' })).toBeNull()
  })

  test('Delete closes an unpinned tab and not a pinned one', () => {
    render(<Harness />)
    fireEvent.keyDown(tabOf('README'), { key: 'Delete' })
    expect(closed).toEqual([])
    fireEvent.keyDown(tabOf('Drawing'), { key: 'Delete' })
    expect(closed).toEqual(['draw'])
    expect(order()).toEqual(['README', 'Notes', 'Plan', 'Log'])
  })

  test('a middle click closes', () => {
    render(<Harness />)
    fireEvent.mouseDown(tabOf('Log'), { button: 1 })
    fireEvent(tabOf('Log'), new MouseEvent('auxclick', { button: 1, bubbles: true }))
    expect(closed).toEqual(['log'])
    fireEvent(tabOf('README'), new MouseEvent('auxclick', { button: 1, bubbles: true }))
    expect(closed).toEqual(['log'])
  })

  test('a pinned tab draws the pin where the close button would be', () => {
    render(<Harness />)
    expect(document.querySelectorAll('[data-document-tab="pin"]')).toHaveLength(2)
    expect(boxOf('readme').querySelector('[data-document-tab="close"]')).toBeNull()
  })

  test('Alt+ArrowRight calls onMove once with from and to', async () => {
    render(<Harness />)
    tabOf('Plan').focus()
    fireEvent.keyDown(tabOf('Plan'), { key: 'ArrowRight', altKey: true })
    expect(moves).toEqual([{ id: 'plan', from: 2, to: 3 }])
    expect(order()).toEqual(['README', 'Notes', 'Drawing', 'Plan', 'Log'])
    expect(document.querySelector('output')?.textContent).toBe('Plan moved to position 4 of 5')
    await waitFor(() => expect(document.activeElement).toBe(tabOf('Plan')))
  })

  test('a move across the pinned boundary is clamped', () => {
    render(<Harness />)
    // An unpinned tab cannot go left of the pinned ones, by key or by drop.
    fireEvent.keyDown(tabOf('Plan'), { key: 'ArrowLeft', altKey: true })
    expect(moves).toEqual([])
    dragTab('log', 'readme', 'before')
    expect(moves).toEqual([{ id: 'log', from: 4, to: 2 }])
    // A pinned tab cannot go right of the unpinned ones.
    fireEvent.keyDown(tabOf('Notes'), { key: 'ArrowRight', altKey: true })
    expect(moves).toHaveLength(1)
    dragTab('readme', 'draw', 'after')
    expect(moves.at(-1)).toEqual({ id: 'readme', from: 0, to: 1 })
  })

  test('a drop after a lower tab moves the tab to its final index', () => {
    render(<Harness />)
    dragTab('plan', 'log', 'after')
    expect(moves).toEqual([{ id: 'plan', from: 2, to: 4 }])
    dragTab('log', 'log', null)
    expect(moves).toHaveLength(1)
  })

  test('the overflow menu lists every tab and selects one', async () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    const rows = await screen.findAllByRole('menuitemradio')
    expect(rows.map((row) => row.textContent)).toEqual([
      'README',
      'Notes',
      'Plan',
      'Drawing',
      'Log',
    ])
    expect(rows[2]!.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(rows[4]!)
    expect(selected).toEqual(['log'])
    await waitFor(() => expect(tabOf('Log').getAttribute('aria-selected')).toBe('true'))
  })

  test('pin and unpin come from the context menu', async () => {
    render(<Harness />)
    expect(fireEvent.contextMenu(tabOf('Plan'))).toBe(false)
    await waitFor(() => expect(menuItem('plan', 'Pin')).toBeDefined())
    fireEvent.click(menuItem('plan', 'Pin')!)
    expect(pins).toEqual([['plan', true]])
    expect(fireEvent.contextMenu(tabOf('README'))).toBe(false)
    await waitFor(() => expect(menuItem('readme', 'Unpin')).toBeDefined())
    fireEvent.click(menuItem('readme', 'Unpin')!)
    expect(pins.at(-1)).toEqual(['readme', false])
  })

  test('Close others is offered only with the callback and another unpinned tab', async () => {
    render(<Harness />)
    fireEvent.contextMenu(tabOf('Plan'))
    await waitFor(() => expect(menuItem('plan', 'Close others')).toBeDefined())
    fireEvent.click(menuItem('plan', 'Close others')!)
    expect(others).toEqual(['plan'])
    cleanup()
    render(<Harness closeOthers={false} />)
    fireEvent.contextMenu(tabOf('Plan'))
    await waitFor(() => expect(menuItem('plan', 'Pin')).toBeDefined())
    expect(menuItem('plan', 'Close others')).toBeUndefined()
  })

  test('a tab marked removed is struck, muted and read as removed, and keeps its actions', async () => {
    const restored: string[] = []
    const gone: DocumentTab[] = [
      { id: 'a', label: 'Alpha' },
      {
        id: 'b',
        label: 'Beta',
        removed: true,
        actions: [{ id: 'restore', label: 'Restore', run: () => void restored.push('b') }],
      },
    ]
    render(
      <DocumentTabs
        label="Open files"
        tabs={gone}
        activeId="a"
        onSelect={() => {}}
        onClose={() => {}}
        onMove={() => {}}
        onPin={() => {}}
      />,
    )
    expect(tabOf('Alpha').hasAttribute('data-removed')).toBe(false)
    const beta = screen.getByRole('tab', { name: /^Beta/ })
    expect(beta.getAttribute('data-removed')).toBe('')
    expect(beta.textContent).toBe('Beta, Removed')
    expect(beta.querySelector('.line-through')?.textContent).toBe('Beta')
    expect(beta.querySelector('.sr-only')?.textContent).toBe(', Removed')
    // The host's items head the menu, before Pin.
    fireEvent.keyDown(beta, { key: 'F10', shiftKey: true })
    await waitFor(() => expect(menuItem('b', 'Restore')).toBeDefined())
    const labels = [...boxOf('b').querySelectorAll('[data-slot="target-menu"] button')].map(
      (item) => item.textContent,
    )
    expect(labels.slice(0, 2)).toEqual(['Restore', 'Pin'])
    fireEvent.click(menuItem('b', 'Restore')!)
    expect(restored).toEqual(['b'])
  })

  test('menuActions list in the trailing menu under the tabs and run', async () => {
    const reopened: string[] = []
    render(
      <DocumentTabs
        label="Open files"
        tabs={TABS.slice(2)}
        activeId="plan"
        onSelect={() => {}}
        onClose={() => {}}
        onMove={() => {}}
        onPin={() => {}}
        menuActions={[
          { id: 'reopen', label: 'Reopen closed tab', run: () => void reopened.push('x') },
          { id: 'off', label: 'Off', run: () => {}, enabled: () => false },
        ]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    const reopen = await screen.findByRole('menuitem', { name: 'Reopen closed tab' })
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(3)
    expect(screen.getByRole('separator')).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: 'Off' }).hasAttribute('data-disabled')).toBe(true)
    fireEvent.click(reopen)
    expect(reopened).toEqual(['x'])
  })

  test('with no tabs the trailing menu holds the menuActions alone', async () => {
    render(
      <DocumentTabs
        label="Open files"
        tabs={[]}
        activeId=""
        onSelect={() => {}}
        onClose={() => {}}
        onMove={() => {}}
        onPin={() => {}}
        menuActions={[{ id: 'reopen', label: 'Reopen closed tab', run: () => {} }]}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    await screen.findByRole('menuitem', { name: 'Reopen closed tab' })
    expect(screen.queryByRole('separator')).toBeNull()
  })

  test('a compact screen shows the close button on the active tab only', () => {
    widthAt(false)
    render(<Harness />)
    const buttons = closeButtons()
    expect(buttons).toHaveLength(1)
    expect(boxOf('plan').contains(buttons[0]!)).toBe(true)
    // Drag is off; the keys stay.
    expect(items.size).toBe(0)
    expect(targets.size).toBe(0)
    fireEvent.keyDown(tabOf('Plan'), { key: 'ArrowRight', altKey: true })
    expect(moves).toEqual([{ id: 'plan', from: 2, to: 3 }])
  })

  test('a wide screen registers every tab with the drag engine', () => {
    render(<Harness />)
    expect(items.size).toBe(5)
    // A horizontal strip: the target reads the left or right half of a tab.
    const data = targets.get(boxOf('plan'))!.data
    expect(data['axis']).toBe('x')
    expect(data['id']).toBe('plan')
    expect(data['scope']).toBe(items.get(boxOf('plan'))!.data['scope'] as string)
  })
})

test('the strip draws at the small text step on a hairline, and only the shown tab is medium', () => {
  render(<Harness />)
  const tabs = screen.getAllByRole('tab')
  for (const tab of tabs) expect(tab.className).toContain('text-sm')
  const shown = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')!
  const rest = tabs.find((tab) => tab !== shown)!
  for (const tab of [shown, rest]) {
    expect(tab.className).toContain('font-normal')
    expect(tab.className).toContain('data-selected:font-medium')
  }
  expect(document.querySelector('[data-slot="document-tabs"]')!.className).toContain(
    'border-b border-border',
  )
})

test('a declined close moves no focus on a later change; it moves once the tab is gone', () => {
  const view = (tabs: DocumentTab[]): ReactElement => (
    <DocumentTabs
      label="Open files"
      tabs={tabs}
      activeId="plan"
      onSelect={() => {}}
      onClose={() => {}}
      onMove={() => {}}
      onPin={() => {}}
    />
  )
  const { rerender } = render(view(TABS))
  act(() => tabOf('Plan').focus())
  fireEvent.keyDown(tabOf('Plan'), { key: 'Delete' })
  rerender(view([...TABS]))
  expect(document.activeElement).toBe(tabOf('Plan'))
  rerender(view(TABS.filter((tab) => tab.id !== 'plan')))
  expect(document.activeElement).toBe(tabOf('Drawing'))
})

test('a slow close leaves focus on the tab the reader moved to', () => {
  const view = (tabs: DocumentTab[]): ReactElement => (
    <DocumentTabs
      label="Open files"
      tabs={tabs}
      activeId="plan"
      onSelect={() => {}}
      onClose={() => {}}
      onMove={() => {}}
      onPin={() => {}}
    />
  )
  const { rerender } = render(view(TABS))
  act(() => tabOf('Plan').focus())
  fireEvent.keyDown(tabOf('Plan'), { key: 'Delete' })
  const elsewhere = tabOf('Log')
  act(() => elsewhere.focus())
  rerender(view(TABS.filter((tab) => tab.id !== 'plan')))
  expect(document.activeElement).toBe(elsewhere)
})
