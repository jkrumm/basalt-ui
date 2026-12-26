/** The card's menu beyond the moves: the quick row, submenus with ticks, moveInMenu and a chip's choices. */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { cardMenuChunk } from '../core/card-menu-chunk'
import { Board } from './board'
import type { ColumnRef, KanbanCardProps } from './contract'
import { KanbanCard, resetKanbanWarnings } from './kanban-card'
import { settle } from '../../tests/support/settle'

type Col = 'todo' | 'doing'
const COLUMNS: ColumnRef<Col>[] = [
  { id: 'todo', label: 'To do', count: 3 },
  { id: 'doing', label: 'Doing', count: 2 },
]

let ran: string[]
const run =
  (id: string): (() => void) =>
  () =>
    void ran.push(id)

const card = (extra: Partial<KanbanCardProps<Col>> = {}): KanbanCardProps<Col> =>
  ({
    id: 'c1',
    title: 'Pay the invoice',
    move: { column: COLUMNS[0]!, index: 1, columns: COLUMNS, onMove: () => undefined },
    ...extra,
  }) as KanbanCardProps<Col>

const openMenu = async (): Promise<void> => {
  const trigger = document.querySelector<HTMLButtonElement>('[data-slot="kanban-menu"]')!
  fireEvent.pointerEnter(trigger)
  fireEvent.click(trigger)
  await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
}
const focused = (): string =>
  document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? ''
const until = (done: () => boolean): Promise<void> =>
  settle({ until: () => expect(done()).toBe(true) })
const texts = (): string[] =>
  [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent ?? '')

beforeEach(() => {
  ran = []
  resetKanbanWarnings()
})
afterEach(cleanup)

describe('KanbanCard quick row', () => {
  const quick = [
    {
      label: 'Date',
      actions: [
        { id: 'today', label: 'Today', run: run('today') },
        { id: 'tomorrow', label: 'Tomorrow', run: run('tomorrow') },
        { id: 'week', label: 'Next week', run: run('week') },
      ],
    },
  ]

  test('the quick row is one keyboard group', async () => {
    render(
      <KanbanCard {...card({ quick, menu: [{ id: 'open', label: 'Open', run: run('open') }] })} />,
    )
    await openMenu()
    const row = document.querySelector<HTMLElement>('[data-slot="quick-row"]')!
    expect(row.closest('[role="group"]')?.textContent).toContain('Date')
    // icon-less actions draw their label; each is named by it
    const buttons = [...row.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Today',
      'Tomorrow',
      'Next week',
    ])
    buttons[0]!.focus()
    fireEvent.keyDown(buttons[0]!, { key: 'ArrowRight' })
    expect(focused()).toBe('Tomorrow')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(focused()).toBe('Next week')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(focused()).toBe('Tomorrow')
    // Down leaves the row for the first item below it, never the next button of the row
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    expect(row.contains(document.activeElement)).toBe(false)
    expect(document.activeElement?.getAttribute('role')).toBe('menuitem')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(row.contains(document.activeElement)).toBe(true)
  })

  test('a quick button runs its action and closes the menu', async () => {
    render(<KanbanCard {...card({ quick })} />)
    await openMenu()
    fireEvent.click(document.querySelector('[aria-label="Tomorrow"]')!)
    expect(ran).toEqual(['tomorrow'])
    await until(() => document.querySelector('[role="menu"]') === null)
  })

  test('a card with only a quick row opens the menu, not a plain button', async () => {
    render(<KanbanCard {...card({ move: 'static', quick })} />)
    await openMenu()
    expect(document.querySelector('[data-slot="quick-row"]')).not.toBeNull()
  })

  test('the right-click menu draws the quick row too', async () => {
    render(<KanbanCard {...card({ quick })} />)
    fireEvent.contextMenu(document.querySelector('[data-slot="kanban-card"]')!, {
      clientX: 10,
      clientY: 10,
    })
    await waitFor(() => expect(document.querySelector('[data-slot="quick-row"]')).not.toBeNull())
  })
})

describe('KanbanCard submenus', () => {
  const menu = [
    {
      id: 'priority',
      label: 'Priority',
      items: [
        { id: 'high', label: 'High', checked: false, run: run('high') },
        { id: 'low', label: 'Low', checked: true, run: run('low') },
      ],
    },
  ]

  test('a submenu opens with ArrowRight and ticks the current choice', async () => {
    render(<KanbanCard {...card({ menu })} />)
    await openMenu()
    const row = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Priority',
    )!
    // the menu takes focus a frame after it mounts; a key sent before that is lost
    await until(() => document.querySelector('[role="menu"]')!.contains(document.activeElement))
    act(() => row.focus())
    fireEvent.keyDown(row, { key: 'ArrowRight' })
    await until(() => document.querySelectorAll('[role="menuitemcheckbox"]').length === 2)
    const [high, low] = [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')]
    expect(high?.getAttribute('aria-checked')).toBe('false')
    expect(low?.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(high!)
    expect(ran).toEqual(['high'])
  })
})

describe('KanbanCard moveInMenu', () => {
  const menu = [{ id: 'date', label: 'Set date', run: run('date') }] as const

  test('moveInMenu app draws no move rows', async () => {
    const listed = card({ menu: [...menu] })
    render(<KanbanCard {...listed} />)
    await openMenu()
    expect(texts().some((t) => t.startsWith('Move to'))).toBe(true)
    cleanup()

    render(<KanbanCard {...card({ moveInMenu: 'app', menu: [...menu] })} />)
    await openMenu()
    expect(texts().some((t) => t.startsWith('Move to'))).toBe(false)
    expect(texts()).toContain('Set date')
    expect(texts()).toContain('Move up')
  })

  test("a Board's moveInMenu reaches the card through move; the card's own wins", async () => {
    const base = card({ menu: [...menu] })
    const move = {
      ...(base.move as Exclude<typeof base.move, 'static'>),
      moveInMenu: 'app' as const,
    }
    render(<KanbanCard {...base} move={move} />)
    await openMenu()
    expect(texts().some((t) => t.startsWith('Move to'))).toBe(false)
    cleanup()
    render(<KanbanCard {...base} move={move} moveInMenu="list" />)
    await openMenu()
    expect(texts().some((t) => t.startsWith('Move to'))).toBe(true)
  })
})

describe('Board moveInMenu', () => {
  const columns = [
    { id: 'todo' as const, label: 'To do' },
    { id: 'doing' as const, label: 'Doing' },
  ]
  const items = { todo: [{ id: 't0', title: 'First' }], doing: [{ id: 'd0', title: 'Second' }] }
  const board = (moveInMenu?: 'app'): ReactElement => (
    <Board
      label="Tasks"
      columns={columns}
      items={items}
      onMove={() => undefined}
      {...(moveInMenu !== undefined && { moveInMenu })}
      card={(item, move) => (
        <KanbanCard
          id={item.id}
          title={item.title}
          move={move}
          menu={[
            { id: 'date', label: 'Set date', run: run('date') },
            { id: 'tag', label: 'Add tag', run: run('tag') },
          ]}
        />
      )}
    />
  )

  test('the board hands moveInMenu app to every card', async () => {
    render(board())
    fireEvent.pointerEnter(document.querySelector('[data-slot="kanban-menu"]')!)
    fireEvent.click(document.querySelector('[data-slot="kanban-menu"]')!)
    await until(() => document.querySelector('[role="menu"]') !== null)
    expect(texts().some((t) => t.startsWith('Move to'))).toBe(true)
    cleanup()

    render(board('app'))
    fireEvent.pointerEnter(document.querySelector('[data-slot="kanban-menu"]')!)
    fireEvent.click(document.querySelector('[data-slot="kanban-menu"]')!)
    await until(() => document.querySelector('[role="menu"]') !== null)
    expect(texts()).toEqual(['Set date', 'Add tag'])
  })
})

describe('KanbanCard chip choices', () => {
  const choices = {
    label: 'Due date',
    items: [
      { id: 'today', label: 'Today', checked: true, run: run('today') },
      { id: 'tomorrow', label: 'Tomorrow', checked: false, run: run('tomorrow') },
    ],
  }

  test('a chip with choices keeps its 20 px face and takes a 24 px hit area', () => {
    render(<KanbanCard {...card({ chips: [{ label: 'api', choices }] })} />)
    const chip = document.querySelector<HTMLButtonElement>('[data-slot="kanban-chip"]')!
    expect(chip.className).toContain('h-6')
    expect(chip.className).toContain('-my-0.5')
    expect(chip.firstElementChild!.className).toContain('h-5')
    expect(chip.className).toContain('pointer-coarse:after:h-11')
  })

  test('a chip with choices shows a hover affordance that differs from its rest', () => {
    render(<KanbanCard {...card({ chips: [{ label: 'api', choices }] })} />)
    const chip = document.querySelector<HTMLButtonElement>('[data-slot="kanban-chip"]')!
    const face = chip.firstElementChild!.className
    expect(face).toContain('group-hover/chip:bg-selected')
    expect(face).toContain('group-hover/chip:shadow-raised')
    expect(face).not.toContain('hover/chip:bg-accent')
    expect(chip.className).toContain('cursor-pointer')
  })

  test('a chip opens its choices', async () => {
    render(<KanbanCard {...card({ chips: [{ label: 'Today' }, { label: 'api', choices }] })} />)
    // only the chip with choices is a button
    expect(document.querySelectorAll('[data-slot="kanban-chip"]').length).toBe(1)
    const chip = document.querySelector<HTMLButtonElement>('[data-slot="kanban-chip"]')!
    expect(chip.tagName).toBe('BUTTON')
    expect(chip.getAttribute('aria-haspopup')).toBe('menu')
    // a hover alone opens nothing
    fireEvent.pointerEnter(chip)
    // the hover only preloads the menu chunk; once it is in, a menu would have mounted
    await act(async () => {
      await cardMenuChunk.load()
    })
    await settle()
    expect(document.querySelector('[role="menu"]')).toBeNull()
    // Enter and Space press a native button, which clicks
    fireEvent.keyDown(chip, { key: 'Enter' })
    fireEvent.click(chip)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    expect(document.querySelector('[role="menu"]')?.getAttribute('aria-label')).toBe('Due date')
    expect(chip.getAttribute('aria-expanded')).toBe('true')
    const items = [...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')]
    expect(items.map((el) => el.getAttribute('aria-checked'))).toEqual(['true', 'false'])
    fireEvent.click(items[1]!)
    expect(ran).toEqual(['tomorrow'])
    await until(() => document.querySelector('[role="menu"]') === null)
  })
})
