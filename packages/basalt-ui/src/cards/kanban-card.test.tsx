import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { ColumnRef, KanbanCardProps, Move } from './contract'
import { cardMenuChunk as menuChunk } from '../core/card-menu-chunk'
import { KanbanCard, resetKanbanWarnings } from './kanban-card'
import { settle } from '../../tests/support/settle'

type Col = 'todo' | 'doing' | 'done'

const COLUMNS: ColumnRef<Col>[] = [
  { id: 'todo', label: 'To do', count: 3 },
  { id: 'doing', label: 'Doing', count: 2 },
  { id: 'done', label: 'Done', count: 5 },
]
const realLoad = menuChunk.load

let moves: Move<Col>[]
const onMove = (m: Move<Col>): void => void moves.push(m)

/** The card whose menu keeps the move rows: the `moveInMenu: 'app'` branch needs a menu. */
type Plain = Extract<KanbanCardProps<Col>, { moveInMenu?: 'list' }>

const movable = (index: number, columns: ColumnRef<Col>[] = COLUMNS): Plain => ({
  id: 'c1',
  title: 'Fix the cache key',
  move: { column: columns[0]!, index, columns, onMove },
})

const draw = (props: KanbanCardProps<Col>): ReturnType<typeof render> =>
  render(<KanbanCard {...props} />)

/** Polls a plain boolean: a failing `waitFor` on DOM state stalls under happy-dom. */
const until = (done: () => boolean): Promise<void> =>
  settle({ until: () => expect(done()).toBe(true) })

const open = async (): Promise<string[]> => {
  const trigger = document.querySelector<HTMLButtonElement>('[data-slot="kanban-menu"]')!
  fireEvent.pointerEnter(trigger)
  fireEvent.click(trigger)
  await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
  return [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent ?? '')
}

beforeEach(() => {
  moves = []
  resetKanbanWarnings()
  menuChunk.load = realLoad
})
afterEach(cleanup)

describe('KanbanCard anatomy', () => {
  test('prints title, age, meta, chips, reason and the verdict', () => {
    const { container } = draw({
      ...movable(0),
      age: '2 h',
      href: 'https://example.com/issues/c1',
      meta: ['EP-412', 'Ada'],
      chips: [{ label: 'api' }, { label: 'p1' }],
      reason: { text: 'Waiting on CI' },
      status: { tone: 'warn', label: 'Blocked' },
    })
    const text = (slot: string): string[] =>
      [...container.querySelectorAll(`[data-slot="${slot}"]`)].map((el) => el.textContent ?? '')
    expect(text('kanban-title')).toEqual(['Fix the cache key'])
    expect(text('kanban-age')).toEqual(['2 h'])
    expect(text('kanban-meta')).toEqual(['EP-412', 'Ada'])
    expect(text('kanban-chips')).toEqual(['apip1'])
    expect(container.textContent).toContain('Waiting on CI')
    expect(text('stat-status')).toEqual(['Blocked'])
    expect(container.querySelector('[data-slot="kanban-target"]')?.getAttribute('href')).toBe(
      'https://example.com/issues/c1',
    )
    expect(container.querySelector('[data-card-id="c1"]')).not.toBeNull()
  })

  test('a long title clamps at three lines and its full name is the accessible name', () => {
    const title = 'A very long issue title that would wrap onto a second line on a phone card'
    const { container } = draw({ ...movable(0), title, href: 'https://example.com/issues/c1' })
    const name = container.querySelector<HTMLElement>('[data-slot="kanban-title"]')!
    expect(name.className).toContain('line-clamp-3')
    expect(name.className).toContain('break-words')
    expect(name.className).not.toContain('truncate')
    expect(name.textContent).toBe(title)
    expect(container.querySelector('[data-slot="kanban-target"]')?.getAttribute('aria-label')).toBe(
      title,
    )
  })

  test('two tab stops: the link and the menu', () => {
    const { container } = draw({ ...movable(1), href: 'https://example.com/issues/c1', age: '2 h' })
    const stops = container.querySelectorAll('a[href], button')
    expect([...stops].map((el) => el.getAttribute('data-slot'))).toEqual([
      'kanban-target',
      'kanban-menu',
    ])
  })

  test('without href there is no link, the menu stays', () => {
    const { container } = draw(movable(1))
    expect(container.querySelector('a')).toBeNull()
    expect(container.querySelectorAll('button')).toHaveLength(1)
  })

  test('data-dragging follows move.dragging', () => {
    const base = movable(0)
    const move = { ...(base.move as Exclude<typeof base.move, 'static'>), dragging: true }
    const { container } = draw({ ...base, move })
    expect(
      container.querySelector('[data-slot="kanban-card"]')?.hasAttribute('data-dragging'),
    ).toBe(true)
  })
})

describe('KanbanCard menu', () => {
  test('Enter opens Move up, Move down and one item per other column', async () => {
    draw(movable(1))
    expect(await open()).toEqual(['Move up', 'Move down', 'Move to Doing', 'Move to Done'])
  })

  test('the first card has no Move up, the last no Move down', async () => {
    draw(movable(0))
    expect(await open()).toEqual(['Move down', 'Move to Doing', 'Move to Done'])
    cleanup()
    draw(movable(2))
    expect(await open()).toEqual(['Move up', 'Move to Doing', 'Move to Done'])
  })

  test('every item sends one Move: in-column by one, another column appended at its count', async () => {
    draw(movable(1))
    for (const label of ['Move up', 'Move down', 'Move to Doing', 'Move to Done']) {
      // an item closes the menu: each one opens it again
      await open()
      const items = [...document.querySelectorAll('[role="menuitem"]')]
      fireEvent.click(items.find((el) => el.textContent === label)!)
    }
    expect(moves).toEqual([
      { id: 'c1', from: 'todo', to: 'todo', index: 0 },
      { id: 'c1', from: 'todo', to: 'todo', index: 2 },
      { id: 'c1', from: 'todo', to: 'doing', index: 2 },
      { id: 'c1', from: 'todo', to: 'done', index: 5 },
    ])
  })

  test('a disabled column is not offered', async () => {
    const columns = COLUMNS.map((c) => (c.id === 'done' ? { ...c, disabled: true } : c))
    draw(movable(0, columns))
    expect(await open()).toEqual(['Move down', 'Move to Doing'])
  })

  test('the consumer menu follows the moves', async () => {
    const base = movable(0)
    draw({
      ...base,
      menu: [{ id: 'open', label: 'Open in new tab', href: 'https://example.com/issues/c1' }],
    })
    expect(await open()).toEqual(['Move down', 'Move to Doing', 'Move to Done', 'Open in new tab'])
  })

  test('one action is a plain button and never loads the menu chunk', () => {
    let loads = 0
    menuChunk.load = () => (loads++, realLoad())
    const columns: ColumnRef<Col>[] = [COLUMNS[0]!, COLUMNS[1]!]
    const { container } = draw(movable(0, [{ ...columns[0]!, count: 1 }, columns[1]!]))
    const button = container.querySelector<HTMLButtonElement>('[data-slot="kanban-menu"]')!
    expect(button.getAttribute('aria-haspopup')).toBeNull()
    expect(button.getAttribute('aria-label')).toBe('Move to Doing: Fix the cache key')
    fireEvent.pointerEnter(button)
    fireEvent.click(button)
    expect(moves).toEqual([{ id: 'c1', from: 'todo', to: 'doing', index: 2 }])
    expect(loads).toBe(0)
  })

  test("'static' with no menu has no menu button; one link action is a plain link", () => {
    const { container } = draw({ id: 'c1', title: 'Read only', move: 'static' })
    expect(container.querySelector('[data-slot="kanban-menu"]')).toBeNull()
    cleanup()
    const linked = draw({
      id: 'c1',
      title: 'Read only',
      move: 'static',
      menu: [{ id: 'open', label: 'Open', href: 'https://example.com/x' }],
    })
    const link = linked.container.querySelector('a[data-slot="kanban-menu"]')
    expect(link?.getAttribute('href')).toBe('https://example.com/x')
  })
})

describe('S6: the menu chunk is lazy', () => {
  /** Holds the chunk back until the returned function releases it. */
  const delayed = (): (() => void) => {
    const gate = Promise.withResolvers<void>()
    menuChunk.load = () => gate.promise.then(realLoad)
    return gate.resolve
  }

  test('a pointer open with the chunk late keeps focus on the button, then opens', async () => {
    const release = delayed()
    const { container } = draw(movable(1))
    const trigger = container.querySelector<HTMLButtonElement>('[data-slot="kanban-menu"]')!
    trigger.focus()
    fireEvent.pointerEnter(trigger)
    fireEvent.pointerDown(trigger)
    fireEvent.click(trigger)
    expect(document.activeElement === trigger).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.querySelector('[role="menu"]')).toBeNull()
    release()
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    await waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('menuitem'))
  })

  test('an Enter open with the chunk late keeps the keyboard, then arrows and Escape work', async () => {
    const release = delayed()
    const { container } = draw(movable(1))
    const trigger = container.querySelector<HTMLButtonElement>('[data-slot="kanban-menu"]')!
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.click(trigger) // what the browser does for Enter on a button
    expect(document.activeElement === trigger).toBe(true)
    release()
    await waitFor(() => expect(document.activeElement?.getAttribute('role')).toBe('menuitem'))
    expect(document.activeElement?.textContent).toBe('Move up')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Move down'))
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    await until(() => document.querySelector('[role="menu"]') === null)
    await until(() => document.activeElement === trigger)
  })

  test('the card module reaches ui/menu through import() only', () => {
    const src = join(import.meta.dir)
    const staticImports = (file: string): string[] =>
      [...readFileSync(file, 'utf8').matchAll(/^import (?!type)[^'"]*?from '(\.[^']+)'/gm)].map(
        (m) => m[1]!,
      )
    const seen = new Set<string>()
    const walk = (file: string): void => {
      if (seen.has(file)) return
      seen.add(file)
      for (const spec of staticImports(file)) {
        const base = resolve(dirname(file), spec)
        for (const ext of ['.tsx', '.ts']) {
          try {
            readFileSync(base + ext)
            walk(base + ext)
            break
          } catch {
            // not this extension
          }
        }
      }
    }
    walk(join(src, 'kanban-card.tsx'))
    const files = [...seen].map((f) => f.slice(f.indexOf('/src/')))
    const popups = [
      '/ui/menu.tsx',
      '/object-menu-popup.tsx',
      '/card-menu-popup.tsx',
      '/quick-rows.tsx',
    ]
    expect(files.some((f) => popups.some((p) => f.endsWith(p)))).toBe(false)
    const loader = readFileSync(join(src, '../core/card-menu-chunk.ts'), 'utf8')
    expect(loader).toContain("import('./card-menu-popup')")
  })
})

describe('dev assertion', () => {
  let warn: ReturnType<typeof spyOn<Console, 'warn'>>
  beforeEach(() => {
    warn = spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => warn.mockRestore())

  test("move 'static' inside a draggable wrapper warns once", () => {
    const card = <KanbanCard id="c1" title="Dragged" move="static" />
    render(<div draggable="true">{card}</div>)
    render(<div draggable="true">{card}</div>)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain("move is 'static'")
  })

  test('a movable card in a draggable wrapper, and a static card elsewhere, are quiet', () => {
    render(
      <div draggable="true">
        <KanbanCard {...movable(0)} />
      </div>,
    )
    render(<KanbanCard id="c2" title="Plain" move="static" />)
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('KanbanCard primary action', () => {
  const ran: string[] = []
  const complete = { id: 'done', label: 'Complete', run: () => void ran.push('done') }
  beforeEach(() => void (ran.length = 0))

  test('a primary action runs in one click', () => {
    const { getByRole } = draw({ ...movable(0), primary: complete })
    fireEvent.click(getByRole('button', { name: 'Complete: Fix the cache key' }))
    expect(ran).toEqual(['done'])
    expect(document.querySelector('[role="menu"]')).toBeNull()
  })

  test('it is a native button in the tab order, in a cluster shown on hover, focus and a coarse pointer', () => {
    const { container } = draw({ ...movable(0), primary: complete })
    const button = container.querySelector<HTMLButtonElement>('[data-slot="kanban-primary"]')!
    expect(button.tagName).toBe('BUTTON')
    expect(button.tabIndex).toBe(0)
    act(() => button.focus())
    expect(document.activeElement).toBe(button)
    expect(button.className).toContain('pointer-coarse:size-11')
    const cluster = button.closest('[data-slot="kanban-actions"]')!
    for (const cls of [
      'opacity-0',
      'group-hover/kanban:opacity-100',
      'group-focus-within/kanban:opacity-100',
      'pointer-coarse:opacity-100',
      // Hidden at rest, so they take no click meant for the title link or the age.
      'pointer-events-none',
      'group-hover/kanban:pointer-events-auto',
      'group-focus-within/kanban:pointer-events-auto',
      'pointer-coarse:pointer-events-auto',
    ])
      expect(cluster.className).toContain(cls)
  })

  test('the cluster shares the age slot after the title and paints over its end, so showing it moves nothing', () => {
    const { container } = draw({ ...movable(0), primary: complete, age: '2 h' })
    const title = container.querySelector('[data-slot="kanban-title"]')!
    const cluster = container.querySelector('[data-slot="kanban-actions"]')!
    const age = container.querySelector('[data-slot="kanban-age"]')!
    // The title starts the row and the one trailing slot follows it; the cluster is positioned in the slot on a fine pointer.
    expect(title.previousElementSibling).toBeNull()
    expect(title.nextElementSibling).toBe(cluster.parentElement)
    expect(cluster.parentElement).toBe(age.parentElement)
    expect(cluster.parentElement?.getAttribute('data-slot')).toBe('kanban-trail')
    expect(cluster.className).toContain('absolute')
    expect(cluster.className).toContain('pointer-coarse:static')
    expect(cluster.querySelectorAll('button')).toHaveLength(2)
  })

  test('the title keeps room for the actions on its first line, two buttons wide with a primary', () => {
    const both = draw({ ...movable(0), primary: complete }).container
    const reserve = both.querySelector('[data-slot="kanban-title"] > span[aria-hidden]')!
    expect(reserve.className).toContain('float-end')
    expect(reserve.className).toContain('w-15')
    expect(reserve.className).toContain('pointer-coarse:hidden')
    const menu = draw(movable(0)).container
    expect(
      menu.querySelector('[data-slot="kanban-title"] > span[aria-hidden]')!.className,
    ).toContain('w-7')
    const none = draw({ id: 'c2', title: 'Read only', move: 'static' }).container
    expect(none.querySelector('[data-slot="kanban-title"] > span[aria-hidden]')).toBeNull()
  })

  test('a card with actions and no age still has the trailing slot', () => {
    const { container } = draw({ ...movable(0), primary: complete })
    const title = container.querySelector('[data-slot="kanban-title"]')!
    expect(title.nextElementSibling?.getAttribute('data-slot')).toBe('kanban-trail')
  })

  test('a card with actions and no age takes back the row gap at rest', () => {
    const { container } = draw({ ...movable(0), primary: complete })
    const trail = container.querySelector('[data-slot="kanban-trail"]')!
    expect(trail.className).toContain('-ms-2')
    expect(trail.className).toContain('pointer-coarse:ms-0')
    const aged = draw({ ...movable(0), primary: complete, age: '2 h' }).container
    expect(aged.querySelector('[data-slot="kanban-trail"]')!.className).not.toContain('-ms-2')
  })

  test('it is not repeated in the menu, which keeps the other entries', async () => {
    draw({
      ...movable(0),
      primary: complete,
      menu: [complete, { id: 'archive', label: 'Archive', run: () => undefined }],
    })
    const items = await open()
    expect(items).toContain('Archive')
    expect(items).not.toContain('Complete')
  })

  test('a disabled primary action does not run', () => {
    const { getByRole } = draw({
      ...movable(0),
      primary: { ...complete, enabled: () => false },
    })
    fireEvent.click(getByRole('button', { name: 'Complete: Fix the cache key' }))
    expect(ran).toEqual([])
  })

  test('a card without one draws none', () => {
    const { container } = draw(movable(0))
    expect(container.querySelector('[data-slot="kanban-primary"]')).toBeNull()
  })
})

describe('KanbanCard done', () => {
  const complete = { id: 'done', label: 'Complete', run: () => undefined }

  test('a done card strikes its title and fills its primary action', () => {
    const { container } = draw({ ...movable(0), primary: complete, done: true })
    const card = container.querySelector('[data-slot="kanban-card"]')!
    const title = container.querySelector('[data-slot="kanban-title"]')!
    const primary = container.querySelector('[data-slot="kanban-primary"]')!
    expect(card.hasAttribute('data-done')).toBe(true)
    expect(title.className).toContain('group-data-done/kanban:line-through')
    expect(primary.className).toContain('bg-brand-fill')
    expect(primary.className).toContain('text-on-brand')
    expect(primary.getAttribute('aria-pressed')).toBe('true')
  })

  test('the change eases on the motion scale and collapses under reduced motion', () => {
    const { container } = draw({ ...movable(0), primary: complete, done: true })
    for (const el of [
      container.querySelector('[data-slot="kanban-title"]')!,
      container.querySelector('[data-slot="kanban-primary"]')!,
    ]) {
      expect(el.className).toContain('duration-fast')
      expect(el.className).toContain('ease-standard')
      expect(el.className).toContain('motion-reduce:transition-none')
    }
  })

  test('without done the card keeps its plain face', () => {
    const { container } = draw({ ...movable(0), primary: complete })
    const card = container.querySelector('[data-slot="kanban-card"]')!
    const primary = container.querySelector('[data-slot="kanban-primary"]')!
    expect(card.hasAttribute('data-done')).toBe(false)
    expect(primary.className).not.toContain('bg-brand-fill')
    expect(primary.hasAttribute('aria-pressed')).toBe(false)
  })

  test('a link primary action fills too, with no pressed state', () => {
    const { container } = draw({
      ...movable(0),
      primary: { id: 'open', label: 'Open', href: '/x' as never },
      done: true,
    })
    const primary = container.querySelector('[data-slot="kanban-primary"]')!
    expect(primary.className).toContain('bg-brand-fill')
    expect(primary.hasAttribute('aria-pressed')).toBe(false)
  })
})

describe('KanbanCard title tooltip', () => {
  const title = 'Support for all kind of export formats in the reporting module'
  const tip = (): Element | null => document.querySelector('[data-slot="tooltip-content"]')

  /** The title as a browser lays it out: `clamped` is a clamp that cuts it. */
  function hoverTitle(clamped: boolean): void {
    const el = document.querySelector<HTMLElement>('[data-slot="kanban-title"]')!
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: clamped ? 60 : 20 })
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: 20 })
    fireEvent.pointerEnter(document.querySelector('[data-slot="kanban-card"]')!)
    fireEvent.pointerOver(el, { pointerType: 'mouse' })
  }

  test('a clipped title reads in full on hover', async () => {
    draw({ ...movable(0), title })
    hoverTitle(true)
    await until(() => tip() !== null)
    expect(tip()?.textContent).toContain(title)
  })

  test('a title that fits has no tooltip', async () => {
    draw({ ...movable(0), title })
    jest.useFakeTimers()
    try {
      hoverTitle(false)
      // past the tooltip's open delay, on the fake clock
      act(() => {
        jest.advanceTimersByTime(750)
      })
      expect(tip()).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })

  test('a clipped title reads in full when the keyboard brings focus to the card', async () => {
    const { container } = draw({ ...movable(0), title, href: 'https://example.com/issues/c1' })
    const el = container.querySelector<HTMLElement>('[data-slot="kanban-title"]')!
    Object.defineProperty(el, 'scrollHeight', { configurable: true, value: 60 })
    Object.defineProperty(el, 'clientHeight', { configurable: true, value: 20 })
    const link = container.querySelector<HTMLElement>('[data-slot="kanban-target"]')!
    Object.defineProperty(link, 'matches', {
      configurable: true,
      value: (selector: string) => selector === ':focus-visible',
    })
    fireEvent.keyDown(document.body, { key: 'Tab' })
    act(() => link.focus())
    await until(() => tip() !== null)
    expect(tip()?.textContent).toContain(title)
  })
})

describe.each([
  ['disabled', { enabled: () => false }],
  ['loading', { loading: () => true }],
])('KanbanCard, a %s action', (kind, state) => {
  let runs = 0
  const base = { id: 'go', label: 'Go', ...state }
  const actions: [string, NonNullable<KanbanCardProps<Col>['primary']>][] = [
    ['link', { ...base, href: 'https://example.com/x' }],
    ['handler', { ...base, run: () => void runs++ }],
  ]
  const places = [
    ['primary action', 'kanban-primary'],
    ['lone menu action', 'kanban-menu'],
  ] as const

  describe.each(places)('as the %s', (place, slot) => {
    test.each(actions)('%s: a disabled button, no anchor', (__, action) => {
      runs = 0
      const card: KanbanCardProps<Col> =
        place === 'primary action'
          ? { id: 'c1', title: 'Fix the cache key', move: 'static', primary: action }
          : { id: 'c1', title: 'Fix the cache key', move: 'static', menu: [action] }
      const { container } = draw(card)
      const control = container.querySelector<HTMLButtonElement>(`[data-slot="${slot}"]`)
      expect(control?.tagName).toBe('BUTTON')
      expect(control?.disabled).toBe(true)
      expect(control?.className).toContain('disabled:opacity-50')
      expect(control?.getAttribute('aria-busy')).toBe(kind === 'loading' ? 'true' : null)
      fireEvent.click(control!)
      expect(runs).toBe(0)
      expect(container.querySelector('a')).toBeNull()
    })
  })
})
