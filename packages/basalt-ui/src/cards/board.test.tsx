import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { StrictMode, useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import type { DragData, DragEdge, DragLike } from '../core/ports'
import { VirtualList } from '../ui/virtual-list'
import { cubicBezier, MOTION_DURATION_MS, MOTION_EASE_STANDARD } from '../tokens/motion'
import { applyMove, Board } from './board'
import type { BoardProps } from './board'
import type { Move } from './contract'
import { KanbanCard, resetKanbanWarnings } from './kanban-card'
import { frame, settle } from '../../tests/support/settle'

type Col = 'todo' | 'doing' | 'done'
type Card = { id: string; title: string }

const COLUMNS: BoardProps<Col, Card>['columns'] = [
  { id: 'todo', label: 'To do', tone: 'neutral' },
  { id: 'doing', label: 'Doing', tone: 'info', total: '$1,200' },
  { id: 'done', label: 'Done', tone: 'good' },
]

const cards = (prefix: string, n: number): Card[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, title: `${prefix} card ${i}` }))

/** A `DragLike` the test drives by hand: what a native drag reports, without the browser. */
function fakeDrag() {
  type Item = Parameters<DragLike['item']>[0]
  type Target = Parameters<DragLike['target']>[0]
  type Watch = Parameters<DragLike['watch']>[0]
  const items = new Map<HTMLElement, Item>()
  const targets = new Map<HTMLElement, Target>()
  const watchers = new Set<Watch>()
  const engine: DragLike = {
    item: (o) => (items.set(o.element, o), () => void items.delete(o.element)),
    target: (o) => (targets.set(o.element, o), () => void targets.delete(o.element)),
    watch: (o) => (watchers.add(o), () => void watchers.delete(o)),
  }
  const itemOf = (id: string): HTMLElement => {
    const el = document
      .querySelector<HTMLElement>(`[data-card-id="${id}"]`)
      ?.closest<HTMLElement>('[data-slot="board-item"]')
    if (!el) throw new Error(`no item ${id}`)
    return el
  }
  const columnOf = (col: Col): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-slot="board-column"][data-column="${col}"]`)!
  let source: DragData | null = null
  let sourceItem: Item | undefined
  return {
    engine,
    items,
    targets,
    start(id: string): void {
      sourceItem = items.get(itemOf(id))
      source = sourceItem!.data
      act(() => {
        sourceItem!.onDrag?.(true)
        for (const w of watchers) w.onStart?.(source!)
      })
    },
    hover(on: { card: string } | { column: Col }, edge: DragEdge | null): void {
      const el = 'card' in on ? itemOf(on.card) : columnOf(on.column)
      act(() => targets.get(el)?.onHover?.(edge))
    },
    drop(on: { card: string; edge: DragEdge } | { column: Col } | null): void {
      const el = on === null ? null : 'card' in on ? itemOf(on.card) : columnOf(on.column)
      const target = el === null ? null : (targets.get(el)?.data ?? null)
      const edge = on !== null && 'edge' in on ? on.edge : null
      act(() => {
        sourceItem?.onDrag?.(false)
        for (const w of watchers) w.onDrop({ source: source!, target, edge })
      })
    },
    /** A drop the engine reports on a target this board has since withdrawn. */
    dropData(target: DragData): void {
      act(() => {
        for (const w of watchers) w.onDrop({ source: source!, target, edge: null })
      })
    },
    itemOf,
    columnOf,
  }
}

let moves: Move<Col>[] = []

function Harness({
  drag,
  initial,
  virtual,
  active,
}: {
  drag?: DragLike
  initial: Record<Col, Card[]>
  virtual?: boolean
  active?: Col
}): ReactElement {
  const [items, setItems] = useState(initial)
  return (
    <Board
      label="Issues"
      columns={COLUMNS}
      items={items}
      drag={drag}
      active={active}
      virtual={virtual === true ? { list: VirtualList, cardHeight: 80 } : undefined}
      onMove={(m) => {
        moves.push(m)
        setItems((prev) => applyMove(prev, m))
      }}
      card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
    />
  )
}

const order = (col: Col): string[] =>
  [...document.querySelectorAll(`[data-column="${col}"] [data-slot="kanban-card"]`)].map(
    (el) => el.getAttribute('data-card-id') ?? '',
  )

const base = (): Record<Col, Card[]> => ({ todo: cards('a', 3), doing: cards('b', 2), done: [] })

afterEach(() => {
  cleanup()
  moves = []
})

describe('Board columns', () => {
  test('draws a header per column: tone dot, name, count, total, and an empty placeholder', () => {
    const { container } = render(<Harness initial={base()} />)
    const heads = [...container.querySelectorAll('[data-slot="board-column"] header')].map(
      (h) => h.textContent,
    )
    expect(heads).toEqual(['To do3', 'Doing2$1,200', 'Done0'])
    expect(container.querySelectorAll('[data-slot="board-empty"]')).toHaveLength(1)
    expect(
      container.querySelector('[data-column="done"] [data-slot="board-empty"]')?.textContent,
    ).toBe('No cards')
    expect(container.querySelector('[data-column="doing"] h3')?.className).toContain(
      'before:bg-info',
    )
  })

  test('marks only the active column shown, for the one-column tier', () => {
    const { container } = render(<Harness initial={base()} active="doing" />)
    const shown = [...container.querySelectorAll('[data-slot="board-column"][data-shown]')]
    expect(shown.map((s) => s.getAttribute('data-column'))).toEqual(['doing'])
  })

  test('below the regular tier a switch picks the shown column, and reports it', () => {
    const picked: Col[] = []
    const { container } = render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={base()}
        onActiveChange={(c) => picked.push(c)}
        onMove={() => undefined}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    const shown = (): (string | null)[] =>
      [...container.querySelectorAll('[data-slot="board-column"][data-shown]')].map((s) =>
        s.getAttribute('data-column'),
      )
    expect(shown()).toEqual(['todo'])
    const doing = [...container.querySelectorAll<HTMLElement>('button')].find(
      (b) => b.textContent === 'Doing',
    )!
    fireEvent.click(doing)
    expect(shown()).toEqual(['doing'])
    expect(picked).toEqual(['doing'])
  })

  test('the board scrolls sideways through the scroll primitive, named by its label', () => {
    const { container } = render(<Harness initial={base()} />)
    const region = container.querySelector('[data-slot="scroll-area"]')
    expect(region?.getAttribute('aria-label')).toBe('Issues')
  })
})

describe('a read-only board', () => {
  test('needs no onMove: its cards are static, with no move in a menu and nothing to drag', () => {
    const seenMoves: string[] = []
    const { container } = render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={base()}
        move="static"
        card={(item, move) => {
          seenMoves.push(move)
          return (
            <KanbanCard
              id={item.id}
              title={item.title}
              href={`https://example.com/issues/${item.id}`}
              move={move}
            />
          )
        }}
      />,
    )
    expect(new Set(seenMoves)).toEqual(new Set(['static']))
    expect(container.querySelectorAll('[data-slot="kanban-card"]')).toHaveLength(5)
    expect(container.querySelectorAll('[data-slot="kanban-target"]')).toHaveLength(5)
    expect(container.querySelector('[data-slot="kanban-menu"]')).toBeNull()
    expect(container.querySelector('[draggable="true"]')).toBeNull()
  })
})

describe('Board drag', () => {
  test('a drop within a column calls onMove with the final index', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    d.drop({ card: 'a2', edge: 'after' })
    expect(moves).toEqual([{ id: 'a0', from: 'todo', to: 'todo', index: 2 }])
    expect(order('todo')).toEqual(['a1', 'a2', 'a0'])
  })

  test('a drop before the card below is no move', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    d.drop({ card: 'a1', edge: 'before' })
    expect(moves).toEqual([])
  })

  test('a drop between columns lands at the slot, and on a column it appends', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a1')
    d.drop({ card: 'b0', edge: 'after' })
    expect(moves.at(-1)).toEqual({ id: 'a1', from: 'todo', to: 'doing', index: 1 })
    expect(order('doing')).toEqual(['b0', 'a1', 'b1'])
    d.start('b1')
    d.drop({ column: 'done' })
    expect(moves.at(-1)).toEqual({ id: 'b1', from: 'doing', to: 'done', index: 0 })
    expect(order('done')).toEqual(['b1'])
  })

  test('a drop on nothing moves nothing', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a1')
    d.drop(null)
    expect(moves).toEqual([])
  })

  test('the source card is marked dragging, the hovered column takes its drop state', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    const card = document.querySelector('[data-card-id="a0"]')!
    expect(card.hasAttribute('data-dragging')).toBe(true)
    d.hover({ column: 'doing' }, 'before')
    d.hover({ card: 'b1' }, 'after')
    expect(d.columnOf('doing').hasAttribute('data-over')).toBe(true)
    expect(d.itemOf('b1').getAttribute('data-edge')).toBe('after')
    d.hover({ column: 'doing' }, null)
    d.hover({ card: 'b1' }, null)
    d.drop(null)
    expect(d.columnOf('doing').hasAttribute('data-over')).toBe(false)
    expect(document.querySelector('[data-card-id="a0"]')!.hasAttribute('data-dragging')).toBe(false)
  })

  test('a drag and the menu produce the same Move', async () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    d.drop({ column: 'doing' })
    const dropped = moves.pop()
    cleanup()
    render(<Harness initial={base()} />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const to = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Move to Doing',
    )!
    fireEvent.click(to)
    expect(moves).toEqual([dropped!])
  })

  test('a disabled column registers no target and its cards stay draggable', () => {
    const d = fakeDrag()
    render(
      <Board
        label="Issues"
        columns={[COLUMNS[0]!, { ...COLUMNS[1]!, disabled: true }]}
        items={{ todo: cards('a', 1), doing: cards('b', 1) } as Record<Col, Card[]>}
        drag={d.engine}
        onMove={(m) => moves.push(m)}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    expect(d.targets.has(d.columnOf('doing'))).toBe(false)
    expect(d.items.has(d.itemOf('b0'))).toBe(true)
  })
})

describe('Board sorted', () => {
  const sortedBy = (m: Record<Col, Card[]>): Record<Col, Card[]> => ({
    todo: m.todo.toSorted((a, b) => a.id.localeCompare(b.id)),
    doing: m.doing.toSorted((a, b) => a.id.localeCompare(b.id)),
    done: m.done.toSorted((a, b) => a.id.localeCompare(b.id)),
  })

  function Sorted({ drag }: { drag: DragLike }): ReactElement {
    const [items, setItems] = useState(base())
    return (
      <Board
        label="Issues"
        columns={COLUMNS}
        items={items}
        drag={drag}
        sorted
        onMove={(m) => {
          moves.push(m)
          setItems((prev) => sortedBy(applyMove(prev, m)))
        }}
        card={(item, move) => <KanbanCard {...item} move={move} />}
      />
    )
  }

  test("a card's menu lists column moves only", async () => {
    render(<Sorted drag={fakeDrag().engine} />)
    const menu = document.querySelector<HTMLElement>(
      '[data-card-id="a1"] [data-slot="kanban-menu"]',
    )!
    fireEvent.click(menu)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const rows = [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent)
    expect(rows).toEqual(['Move to Doing', 'Move to Done'])
  })

  test('no card is a slot, a drop in its own column does nothing, another column takes it', () => {
    const d = fakeDrag()
    render(<Sorted drag={d.engine} />)
    expect(d.targets.has(d.itemOf('a1'))).toBe(false)
    d.start('a0')
    // Its own column offers no drop, so it never lights.
    expect(d.targets.has(d.columnOf('todo'))).toBe(false)
    expect(d.targets.has(d.columnOf('doing'))).toBe(true)
    d.drop({ column: 'todo' })
    expect(moves).toEqual([])
    d.start('a0')
    d.drop({ column: 'doing' })
    expect(moves).toEqual([{ id: 'a0', from: 'todo', to: 'doing', index: 2 }])
    // The app's order puts it first; no position is said, and its menu takes focus there.
    expect(order('doing')).toEqual(['a0', 'b0', 'b1'])
    expect(document.querySelector('output')!.textContent).toBe('a card 0 moved to Doing')
    expect(document.activeElement).toBe(
      document.querySelector('[data-card-id="a0"] [data-slot="kanban-menu"]'),
    )
  })
})

describe('Board announcement and focus', () => {
  test('a move is said politely and focus returns to the moved card', async () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a2')
    d.drop({ card: 'b0', edge: 'before' })
    const live = document.querySelector('[data-slot="board"] output')!
    expect(live.textContent).toBe('a card 2 moved to Doing, position 1 of 3')
    const menu = document.querySelector(
      '[data-column="doing"] [data-card-id="a2"] [data-slot="kanban-menu"]',
    )
    await waitFor(() => expect(document.activeElement).toBe(menu))
  })
})

describe('Board move motion', () => {
  type Play = { target: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions }
  let played: Play[] = []
  const COLUMN = { todo: 0, doing: 300, done: 600 } as const

  beforeEach(() => {
    played = []
    // A grid by cell: a card's box follows its column and its place in it.
    spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const item = this.dataset['slot'] === 'board-item' ? this : null
      const column = item?.closest<HTMLElement>('[data-slot="board-column"]')?.dataset['column']
      const x = column === undefined ? 0 : COLUMN[column as Col]
      const y = item === null ? 0 : Number(item.dataset['index']) * 90
      return DOMRect.fromRect({ x, y, width: 200, height: 80 })
    })
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value(this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
        played.push({ target: this, frames, options })
        return {}
      },
    })
  })

  afterEach(() => {
    delete (HTMLElement.prototype as { animate?: unknown }).animate
    // The box and style spies sit on shared prototypes: no later test may see them.
    mock.restore()
  })

  const slideOf = (id: string): Play[] =>
    played.filter(({ target }) => target.dataset['item'] === id)

  test('a dropped card is at its place at once, and the cards it shifts slide on the base step', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    d.drop({ column: 'doing' })
    // The pointer carried it there: it does not travel again.
    expect(slideOf('a0')).toEqual([])
    expect(slideOf('a1')).toHaveLength(1)
    const [slide] = slideOf('a1')
    expect(slide!.frames[0]).toMatchObject({ translate: '0px 90px' })
    expect(slide!.frames[1]).toMatchObject({ translate: '0 0' })
    expect(slide!.options).toMatchObject({
      duration: MOTION_DURATION_MS.base,
      easing: cubicBezier(MOTION_EASE_STANDARD),
    })
  })

  test('a card moved by its menu slides from where it stood', async () => {
    render(<Harness initial={base()} />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const to = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Move to Doing',
    )!
    fireEvent.click(to)
    // From the first slot of To do to the third of Doing: 300 px left and 180 px up to get back.
    expect(slideOf('a0').map(({ frames }) => frames[0]?.['translate'])).toEqual(['-300px -180px'])
  })

  test('a drop the app has not answered shows the card where it was let go', () => {
    const d = fakeDrag()
    render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={base()}
        drag={d.engine}
        onMove={() => undefined}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    d.start('a0')
    d.drop({ column: 'doing' })
    expect(order('doing')).toEqual(['b0', 'b1', 'a0'])
    expect(order('todo')).toEqual(['a1', 'a2'])
  })

  test('a sorted column, whose place the app picks, holds the dropped card unseen', () => {
    const d = fakeDrag()
    render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={base()}
        drag={d.engine}
        sorted
        onMove={() => undefined}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    d.start('a0')
    d.drop({ column: 'doing' })
    expect(order('todo')).toEqual(['a0', 'a1', 'a2'])
    expect(document.querySelector('[data-item="a0"]')!.className).toContain('opacity-0')
  })

  test('a drop that moves nothing slides nothing', () => {
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    d.drop({ card: 'a1', edge: 'before' })
    expect(played).toEqual([])
  })

  test('under reduced motion the card jumps', () => {
    // tokens.css sets every motion variable to 0ms there, and so does data-motion="reduced".
    const real = window.getComputedStyle.bind(window)
    spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = real(element, pseudo)
      const read = style.getPropertyValue.bind(style)
      style.getPropertyValue = (name: string) => (name === '--basalt-dur-base' ? '0ms' : read(name))
      return style
    })
    const d = fakeDrag()
    render(<Harness drag={d.engine} initial={base()} />)
    d.start('a0')
    d.drop({ column: 'doing' })
    expect(order('doing')).toEqual(['b0', 'b1', 'a0'])
    expect(played).toEqual([])
  })
})

describe('Board focus after a late move', () => {
  test('a parent that applies the move later still gets focus on the moved card', async () => {
    const gate = Promise.withResolvers<void>()
    function Late(): ReactElement {
      const [items, setItems] = useState(base())
      return (
        <Board
          label="Issues"
          columns={COLUMNS}
          items={items}
          onMove={(m) => void gate.promise.then(() => setItems((prev) => applyMove(prev, m)))}
          card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
        />
      )
    }
    render(<Late />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const down = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Move down',
    )!
    fireEvent.click(down)
    // The parent answers only once the menu has closed.
    await settle({
      until: () => expect(document.querySelector('[role="menu"]') === null).toBe(true),
    })
    await act(async () => {
      gate.resolve()
    })
    await waitFor(() =>
      expect(
        document.activeElement?.closest('[data-slot="board-item"]')?.getAttribute('data-index'),
      ).toBe('1'),
    )
    expect(document.activeElement?.closest('[data-card-id]')?.getAttribute('data-card-id')).toBe(
      'a0',
    )
  })
})

describe('Board rows', () => {
  type Lane = Card & { lane: string }
  const ROWS = [
    { id: 'r1', label: 'Basalt' },
    { id: 'r2', label: 'Argo' },
  ]
  const lane = (prefix: string, row: string, n: number): Lane[] =>
    cards(prefix, n).map((c) => ({ ...c, lane: row }))
  const initial = (): Record<Col, Lane[]> => ({
    todo: [...lane('a', 'r1', 2), ...lane('x', 'r2', 1)],
    doing: lane('b', 'r2', 1),
    done: lane('c', 'r1', 1),
  })

  type RowProps = {
    folded?: readonly string[] | undefined
    defaultFolded?: readonly string[] | undefined
    onFoldedChange?: ((folded: readonly string[]) => void) | undefined
    onRowMove?:
      | ((move: { id: string; fromRow: string; toRow: string; column?: Col }) => void)
      | undefined
    columns?: typeof COLUMNS
    sorted?: boolean
    reveal?: string | undefined
  }

  function Rows({ drag, ...rowProps }: { drag?: DragLike } & RowProps): ReactElement {
    return (
      <Board
        label="Issues"
        columns={COLUMNS}
        items={initial()}
        rows={ROWS}
        rowOf={(c) => c.lane}
        {...rowProps}
        drag={drag}
        onMove={(m) => moves.push(m)}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />
    )
  }
  const cell = (row: string, col: Col): HTMLElement | null =>
    document.querySelector(`[data-slot="board-column"][data-row="${row}"][data-column="${col}"]`)
  const rowHead = (index: number): HTMLElement =>
    document.querySelectorAll<HTMLElement>('[data-slot="board-row-head"]')[index]!

  test('a static, uncounted, unaddable row sits beside editable rows', () => {
    const d = fakeDrag()
    const rowMoves: object[] = []
    const items = initial()
    items.todo.push(...lane('m', 'mail', 2))
    render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={items}
        rows={[
          ...ROWS,
          { id: 'mail', label: 'Mail', static: true, addable: false, counted: false },
        ]}
        rowOf={(c: Lane) => c.lane}
        drag={d.engine}
        onMove={(m) => moves.push(m)}
        onRowMove={(m) => rowMoves.push(m)}
        onCreate={() => undefined}
        card={(item, move) => (
          <KanbanCard
            id={item.id}
            title={item.title}
            move={move}
            menu={[{ id: 'open', label: 'Open mail', run: () => undefined }]}
          />
        )}
      />,
    )
    const heads = [...document.querySelectorAll('[data-slot="board-column-head"]')]
    expect(heads.map((h) => h.textContent)).toEqual(['To do3', 'Doing1$1,200', 'Done1'])
    expect(rowHead(2).textContent).toBe('Mail2')
    expect(cell('mail', 'todo')!.querySelector('[data-board-add]')).toBeNull()
    expect(cell('r1', 'todo')!.querySelector('[data-board-add]')).not.toBeNull()
    expect(d.items.has(d.itemOf('m0'))).toBe(false)
    expect(d.items.has(d.itemOf('a0'))).toBe(true)
    d.start('a0')
    expect(d.targets.has(cell('mail', 'todo')!)).toBe(false)
    expect(d.targets.has(d.itemOf('m0'))).toBe(false)
    expect([...d.targets.values()].some((t) => t.data['rowHead'] === 'mail')).toBe(false)
    // A target the engine still holds from before the row turned static moves nothing.
    d.dropData({ ...d.targets.get(cell('r2', 'todo')!)!.data, row: 'mail' })
    expect(rowMoves).toEqual([])
  })

  test('a static row offers no move in a card menu, and no row moves into it', async () => {
    const rows = [...ROWS, { id: 'mail', label: 'Mail', static: true }]
    render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={{ ...initial(), done: lane('m', 'mail', 1) }}
        rows={rows}
        rowOf={(c: Lane) => c.lane}
        onMove={(m) => moves.push(m)}
        onRowMove={() => undefined}
        card={(item, move) => (
          <KanbanCard
            id={item.id}
            title={item.title}
            move={move}
            menu={[
              { id: 'archive', label: 'Archive', run: () => undefined },
              { id: 'flag', label: 'Flag', run: () => undefined },
            ]}
          />
        )}
      />,
    )
    const entries = async (id: string): Promise<string[]> => {
      fireEvent.click(document.querySelector(`[data-card-id="${id}"] [data-slot="kanban-menu"]`)!)
      await waitFor(() => expect(document.querySelector('[role="menuitem"]')).not.toBeNull())
      return [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent ?? '')
    }
    expect(await entries('m0')).toEqual(['Archive', 'Flag'])
    cleanup()
    render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={initial()}
        rows={rows}
        rowOf={(c: Lane) => c.lane}
        onMove={(m) => moves.push(m)}
        onRowMove={() => undefined}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    const listed = await entries('a0')
    expect(listed).toContain('Move to Argo')
    expect(listed).not.toContain('Move to Mail')
  })

  test("moveInMenu='app' asks no menu of a static row's card", () => {
    resetKanbanWarnings()
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    render(
      <Board
        label="Issues"
        columns={COLUMNS}
        items={{ todo: lane('m', 'mail', 1), doing: [], done: [] }}
        rows={[{ id: 'mail', label: 'Mail', static: true }]}
        rowOf={(c: Lane) => c.lane}
        moveInMenu="app"
        onMove={(m) => moves.push(m)}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  test('draws one header strip over a header and a cell per column in each row', () => {
    render(<Rows />)
    const heads = [...document.querySelectorAll('[data-slot="board-column-head"]')]
    expect(heads.map((h) => h.textContent)).toEqual(['To do3', 'Doing1$1,200', 'Done1'])
    expect(document.querySelectorAll('[data-slot="board-row-head"]')).toHaveLength(2)
    expect(rowHead(0).getAttribute('aria-expanded')).toBe('true')
    expect(rowHead(0).textContent).toBe('Basalt3')
    expect(cell('r1', 'doing')!.getAttribute('aria-label')).toBe('Basalt · Doing')
    expect(cell('r1', 'doing')!.textContent).toBe('')
    expect(document.querySelector('[data-slot="board-empty"]')).toBeNull()
  })

  test('a drop in another column of the row moves the card, with the index in the cell', () => {
    const d = fakeDrag()
    render(<Rows drag={d.engine} />)
    d.start('a1')
    const target = d.targets.get(cell('r1', 'done')!)!.data
    expect(target).toMatchObject({ column: 'done', row: 'r1' })
    d.drop({ card: 'c0', edge: 'after' })
    expect(moves).toEqual([{ id: 'a1', from: 'todo', to: 'done', index: 1 }])
    d.start('x0')
    d.drop({ card: 'b0', edge: 'before' })
    expect(moves.at(-1)).toEqual({ id: 'x0', from: 'todo', to: 'doing', index: 0 })
    expect(moves).toHaveLength(2)
  })

  test('a cell of another row takes no drop and no highlight', () => {
    const d = fakeDrag()
    render(<Rows drag={d.engine} />)
    // A fast pointer reaches the other row before the drag is known: that highlight is cleared.
    const other = cell('r2', 'doing')!
    const early = d.targets.get(other)!
    act(() => early.onHover?.('before'))
    expect(other.hasAttribute('data-over')).toBe(true)
    d.start('a0')
    expect(other.hasAttribute('data-over')).toBe(false)
    expect(d.targets.has(other)).toBe(false)
    expect(d.targets.has(d.itemOf('b0'))).toBe(false)
    expect(d.targets.has(cell('r1', 'doing')!)).toBe(true)
    d.dropData(early.data)
    expect(moves).toEqual([])
    expect(d.targets.has(cell('r2', 'doing')!)).toBe(true)
  })

  test("a drop in another row's cell moves row and column at once", async () => {
    const d = fakeDrag()
    const rowMoves: object[] = []
    function Moving(): ReactElement {
      const [items, setItems] = useState(initial())
      return (
        <Board
          label="Issues"
          columns={COLUMNS}
          items={items}
          rows={ROWS}
          rowOf={(c) => c.lane}
          drag={d.engine}
          onMove={(m) => moves.push(m)}
          onRowMove={(m) => {
            rowMoves.push(m)
            const card = items.todo.find((c) => c.id === m.id)!
            setItems({
              ...items,
              todo: items.todo.filter((c) => c !== card),
              done: [...items.done, { ...card, lane: m.toRow }],
            })
          }}
          card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
        />
      )
    }
    render(<Moving />)
    d.start('a0')
    // The cell takes the drop, its cards do not: no slot is named in another row.
    expect(d.targets.has(d.itemOf('b0'))).toBe(false)
    const other = d.targets.get(cell('r2', 'done')!)!
    act(() => other.onHover?.('after'))
    expect(cell('r2', 'done')!.hasAttribute('data-over')).toBe(true)
    d.dropData(other.data)
    expect(rowMoves).toEqual([{ id: 'a0', fromRow: 'r1', toRow: 'r2', column: 'done' }])
    expect(moves).toEqual([])
    expect(document.querySelector('output')?.textContent).toBe('a card 0 moved to Argo · Done')
    await waitFor(() =>
      expect(document.activeElement?.closest('[data-card-id]')?.getAttribute('data-card-id')).toBe(
        'a0',
      ),
    )
    expect(cell('r2', 'done')!.contains(document.activeElement)).toBe(true)
  })

  test("another row's disabled column takes no drop, a sorted board's own column does", () => {
    const d = fakeDrag()
    const rowMoves: object[] = []
    const columns = COLUMNS.map((c) => (c.id === 'done' ? { ...c, disabled: true } : c))
    render(<Rows drag={d.engine} columns={columns} sorted onRowMove={(m) => rowMoves.push(m)} />)
    d.start('a0')
    expect(d.targets.has(cell('r2', 'done')!)).toBe(false)
    expect(d.targets.has(cell('r1', 'todo')!)).toBe(false)
    d.dropData({ ...d.targets.get(cell('r2', 'todo')!)!.data, column: 'done' })
    expect(rowMoves).toEqual([])
    d.dropData(d.targets.get(cell('r2', 'todo')!)!.data)
    expect(rowMoves).toEqual([{ id: 'a0', fromRow: 'r1', toRow: 'r2', column: 'todo' }])
    expect(moves).toEqual([])
  })

  test('a folded row hides its cells and takes no drop', () => {
    const d = fakeDrag()
    render(<Rows drag={d.engine} />)
    const hidden = cell('r1', 'done')!
    fireEvent.click(rowHead(0))
    expect(rowHead(0).getAttribute('aria-expanded')).toBe('false')
    expect(cell('r1', 'done')).toBeNull()
    expect(d.targets.has(hidden)).toBe(false)
    expect([...d.targets.values()].some((t) => t.data['row'] === 'r1')).toBe(false)
    expect(cell('r2', 'done')).not.toBeNull()
    fireEvent.click(rowHead(0))
    expect(cell('r1', 'done')).not.toBeNull()
  })

  test('defaultFolded starts a row folded, and its header opens it', () => {
    render(<Rows defaultFolded={['r2']} />)
    expect(rowHead(1).getAttribute('aria-expanded')).toBe('false')
    expect(cell('r2', 'todo')).toBeNull()
    expect(cell('r1', 'todo')).not.toBeNull()
    fireEvent.click(rowHead(1))
    expect(rowHead(1).getAttribute('aria-expanded')).toBe('true')
    expect(cell('r2', 'todo')).not.toBeNull()
  })

  test('reveal asks a held folded row to open once per reveal, however long it stays folded', async () => {
    const seen: (readonly string[])[] = []
    const rows = (reveal: string | undefined): ReactElement => (
      <StrictMode>
        <Rows folded={['r1', 'r2']} onFoldedChange={(f) => seen.push(f)} reveal={reveal} />
      </StrictMode>
    )
    const frames = (): Promise<void> =>
      act(async () => {
        for (let i = 0; i < 5; i++) await frame()
      })
    const { rerender } = render(rows('a0'))
    await frames()
    expect(seen).toEqual([['r2']])
    // `initial()` is a new `items` on every render, which starts the wait again.
    rerender(rows('a0'))
    await frames()
    expect(seen).toEqual([['r2']])
    rerender(rows(undefined))
    rerender(rows('a0'))
    await frames()
    expect(seen).toEqual([['r2'], ['r2']])
  })

  test('onFoldedChange reports the folded ids in row order after a header click', () => {
    const seen: (readonly string[])[] = []
    render(<Rows onFoldedChange={(f) => seen.push(f)} />)
    fireEvent.click(rowHead(1))
    fireEvent.click(rowHead(0))
    fireEvent.click(rowHead(1))
    expect(seen).toEqual([['r2'], ['r1', 'r2'], ['r1']])
  })

  test('a controlled folded holds the rows until the app changes it', () => {
    const seen: (readonly string[])[] = []
    const { rerender } = render(<Rows folded={['r1']} onFoldedChange={(f) => seen.push(f)} />)
    expect(rowHead(0).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(rowHead(0))
    expect(seen).toEqual([[]])
    expect(rowHead(0).getAttribute('aria-expanded')).toBe('false')
    rerender(<Rows folded={[]} onFoldedChange={(f) => seen.push(f)} />)
    expect(rowHead(0).getAttribute('aria-expanded')).toBe('true')
  })

  test('without onRowMove a row header takes no drop and the menu lists no row', () => {
    const d = fakeDrag()
    render(<Rows drag={d.engine} />)
    expect([...d.targets.values()].some((t) => t.data['rowHead'] !== undefined)).toBe(false)
  })

  test('a row header, open or folded, takes a card from another row', () => {
    const d = fakeDrag()
    const rowMoves: { id: string; fromRow: string; toRow: string }[] = []
    render(<Rows drag={d.engine} defaultFolded={['r2']} onRowMove={(m) => rowMoves.push(m)} />)
    d.start('a0')
    const folded = d.targets.get(rowHead(1))!
    expect(folded.data).toMatchObject({ rowHead: 'r2' })
    act(() => folded.onHover?.('before'))
    expect(rowHead(1).hasAttribute('data-over')).toBe(true)
    d.dropData(folded.data)
    expect(rowMoves).toEqual([{ id: 'a0', fromRow: 'r1', toRow: 'r2' }])
    expect(moves).toEqual([])
    // Its own row's header is no move.
    d.start('a1')
    d.dropData(d.targets.get(rowHead(0))!.data)
    expect(rowMoves).toHaveLength(1)
  })

  test('an open row header takes a card from the row under it', () => {
    const d = fakeDrag()
    const rowMoves: { id: string; fromRow: string; toRow: string }[] = []
    render(<Rows drag={d.engine} onRowMove={(m) => rowMoves.push(m)} />)
    d.start('x0')
    d.dropData(d.targets.get(rowHead(0))!.data)
    expect(rowMoves).toEqual([{ id: 'x0', fromRow: 'r2', toRow: 'r1' }])
  })

  test("a card's menu lists the other rows when onRowMove is set, and Move to a row calls it", async () => {
    const rowMoves: { id: string; fromRow: string; toRow: string }[] = []
    render(<Rows onRowMove={(m) => rowMoves.push(m)} />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const entries = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(entries.map((el) => el.textContent)).toEqual([
      'Move down',
      'Move to Doing',
      'Move to Done',
      'Move to Argo',
    ])
    fireEvent.click(entries.find((el) => el.textContent === 'Move to Argo')!)
    expect(rowMoves).toEqual([{ id: 'a0', fromRow: 'r1', toRow: 'r2' }])
    expect(moves).toEqual([])
  })

  test('after a row move by the menu, focus goes to the card in its new row', async () => {
    function Moving(): ReactElement {
      const [items, setItems] = useState(initial())
      return (
        <Board
          label="Issues"
          columns={COLUMNS}
          items={items}
          rows={ROWS}
          rowOf={(c) => c.lane}
          onRowMove={(m) =>
            setItems((now) => ({
              ...now,
              todo: now.todo.map((c) => (c.id === m.id ? { ...c, lane: m.toRow } : c)),
            }))
          }
          onMove={() => undefined}
          card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
        />
      )
    }
    render(<Moving />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const entry = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Move to Argo',
    )!
    fireEvent.click(entry)
    await waitFor(() =>
      expect(
        document.activeElement?.closest('[data-slot="board-column"]')?.getAttribute('data-row'),
      ).toBe('r2'),
    )
    expect(document.activeElement?.closest('[data-card-id]')?.getAttribute('data-card-id')).toBe(
      'a0',
    )
  })

  test('a row move into a folded row leaves focus on that row header', async () => {
    render(<Rows onRowMove={() => undefined} defaultFolded={['r2']} />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const entry = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Move to Argo',
    )!
    fireEvent.click(entry)
    await waitFor(() => expect(document.activeElement).toBe(rowHead(1)))
  })

  test("a card's menu lists the other columns and no row", async () => {
    render(<Rows />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const entries = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    expect(entries.map((el) => el.textContent)).toEqual([
      'Move down',
      'Move to Doing',
      'Move to Done',
    ])
    fireEvent.click(entries.at(-1)!)
    expect(moves).toEqual([{ id: 'a0', from: 'todo', to: 'done', index: 1 }])
    expect(document.querySelector('[data-slot="board"] output')!.textContent).toBe(
      'a card 0 moved to Done, position 2 of 2',
    )
  })
})

describe('Board matrix', () => {
  type Quad = 'now' | 'plan' | 'hand' | 'drop'
  const QUADS = [
    { id: 'now', label: 'Do now' },
    { id: 'plan', label: 'Plan' },
    { id: 'hand', label: 'Hand off' },
    { id: 'drop', label: 'Let go' },
  ] as const

  function Matrix({
    drag,
    onMove,
  }: {
    drag?: DragLike
    onMove?: (move: Move<Quad>) => void
  }): ReactElement {
    return (
      <Board
        label="Priorities"
        layout="matrix"
        axes={{ across: ['Urgent', 'Not urgent'], down: ['Important', 'Not important'] }}
        columns={QUADS}
        items={{ now: cards('a', 2), plan: [], hand: cards('c', 1), drop: [] }}
        drag={drag}
        onMove={onMove ?? (() => undefined)}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />
    )
  }
  const sections = (): (string | null)[] =>
    [...document.querySelectorAll('section[data-slot="board-column"]')].map((s) =>
      s.getAttribute('data-column'),
    )

  test('draws four cells in column order under four axis labels, with no sideways scroller', () => {
    render(<Matrix />)
    expect(sections()).toEqual(['now', 'plan', 'hand', 'drop'])
    expect(
      [...document.querySelectorAll('[data-slot="board-axis"]')].map((a) => a.textContent),
    ).toEqual(['Urgent', 'Not urgent', 'Important', 'Not important'])
    expect(document.querySelector('[data-slot="board"] section')!.getAttribute('aria-label')).toBe(
      'Priorities',
    )
    const scrollers = [...document.querySelectorAll('[data-slot="scroll-area"]')]
    expect(scrollers).toHaveLength(2)
    expect(scrollers.every((s) => s.closest('[data-slot="board-column"]') !== null)).toBe(true)
  })

  test('a drop on the third cell calls onMove with that column', () => {
    const d = fakeDrag()
    const sent: Move<Quad>[] = []
    render(<Matrix drag={d.engine} onMove={(m) => sent.push(m)} />)
    d.start('a0')
    const third = document.querySelector<HTMLElement>('section[data-column="hand"]')!
    const target = d.targets.get(third)!
    act(() => target.onHover?.('after'))
    expect(third.hasAttribute('data-over')).toBe(true)
    d.dropData(target.data)
    expect(sent).toEqual([{ id: 'a0', from: 'now', to: 'hand', index: 1 }])
  })

  test("a card's menu moves it to another cell and says so", async () => {
    const sent: Move<Quad>[] = []
    render(<Matrix onMove={(m) => sent.push(m)} />)
    const trigger = document.querySelector<HTMLButtonElement>(
      '[data-card-id="a0"] [data-slot="kanban-menu"]',
    )!
    fireEvent.pointerEnter(trigger)
    fireEvent.click(trigger)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    const to = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
      (el) => el.textContent === 'Move to Let go',
    )!
    fireEvent.click(to)
    expect(sent).toEqual([{ id: 'a0', from: 'now', to: 'drop', index: 0 }])
    expect(document.querySelector('[data-slot="board"] output')!.textContent).toBe(
      'a card 0 moved to Let go, position 1 of 1',
    )
  })
})

describe('Board virtual', () => {
  // happy-dom measures every box as 0, which virtual-core reads as "nothing visible".
  // virtual-core reads offsetHeight up to 3.19.5 and clientHeight from 3.19.6 on.
  const sizeProps = ['offsetHeight', 'clientHeight'] as const
  const originals = sizeProps.map(
    (p) => [p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p)] as const,
  )
  beforeEach(() => {
    for (const p of sizeProps) {
      Object.defineProperty(HTMLElement.prototype, p, {
        configurable: true,
        get(this: HTMLElement) {
          return this.dataset['slot'] === 'virtual-list' ? 640 : 0
        },
      })
    }
  })
  afterEach(() => {
    for (const [p, original] of originals) {
      if (original) Object.defineProperty(HTMLElement.prototype, p, original)
      else Reflect.deleteProperty(HTMLElement.prototype, p)
    }
  })

  test('a column of 500 cards stays windowed while a card is dragged, and keeps the source mounted', () => {
    const d = fakeDrag()
    const initial = { todo: cards('a', 500), doing: cards('b', 2), done: [] }
    render(<Harness drag={d.engine} initial={initial} virtual />)
    const mounted = (): number => order('todo').length
    expect(mounted()).toBeGreaterThan(0)
    expect(mounted()).toBeLessThan(40)
    d.start('a3')
    const scroller = d.columnOf('todo').querySelector<HTMLElement>('[data-slot="virtual-list"]')!
    act(() => {
      scroller.scrollTop = 450 * 90
      fireEvent.scroll(scroller)
    })
    expect(mounted()).toBeLessThan(40)
    expect(order('todo')).toContain('a3')
    d.drop({ column: 'doing' })
    expect(moves).toEqual([{ id: 'a3', from: 'todo', to: 'doing', index: 2 }])
  })

  test('a virtual column is a named keyboard stop, so a static board of non-link cards can be scrolled from the keyboard', () => {
    const d = fakeDrag()
    render(
      <Harness drag={d.engine} initial={{ todo: cards('a', 3), doing: [], done: [] }} virtual />,
    )
    const scroller = d.columnOf('todo').querySelector<HTMLElement>('[data-slot="virtual-list"]')!
    expect(scroller.getAttribute('role')).toBe('region')
    expect(scroller.getAttribute('aria-label')).toBe('To do')
    expect(scroller.tabIndex).toBe(0)
  })

  const titleField = (): HTMLInputElement | null =>
    document.querySelector<HTMLInputElement>('[data-slot="kanban-title-field"]')

  function Renaming({
    reveal,
    onRename,
    virtual = true,
  }: {
    reveal?: string | undefined
    onRename?: (id: string, title: string) => void
    virtual?: boolean
  }): ReactElement {
    return (
      <Board
        label="Issues"
        columns={COLUMNS}
        items={{ todo: cards('a', 3), doing: cards('b', 200), done: [] }}
        virtual={virtual ? { list: VirtualList, cardHeight: 80 } : undefined}
        reveal={reveal}
        move="static"
        card={(item, move) => (
          <KanbanCard
            id={item.id}
            title={item.title}
            move={move}
            onRename={(title) => onRename?.(item.id, title)}
          />
        )}
      />
    )
  }

  const startRename = (id: string): HTMLInputElement => {
    fireEvent.keyDown(document.querySelector(`[data-card-id="${id}"]`)!, { key: 'F2' })
    return titleField()!
  }

  test('a card being renamed stays mounted however far its column scrolls', () => {
    render(<Renaming />)
    const input = startRename('b1')
    const scroller = input.closest<HTMLElement>('[data-slot="virtual-list"]')!
    fireEvent.input(input, { target: { value: 'half typed' } })
    act(() => {
      scroller.scrollTop = 150 * 90
      fireEvent.scroll(scroller)
    })
    expect(titleField()?.value).toBe('half typed')
  })

  test('reveal mounts a card far outside the window and scrolls to it once', async () => {
    const scrolled: string[] = []
    const spy = spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (
      this: HTMLElement,
    ) {
      scrolled.push(this.dataset['cardId'] ?? '')
    })
    const { rerender } = render(<Renaming />)
    expect(order('doing')).not.toContain('b193')
    rerender(<Renaming reveal="b193" />)
    await waitFor(() => expect(scrolled).toEqual(['b193']))
    rerender(<Renaming reveal="b193" />)
    await settle()
    expect(scrolled).toEqual(['b193'])
    spy.mockRestore()
  })
})

describe('KanbanCard rename', () => {
  const field = (): HTMLInputElement | null =>
    document.querySelector<HTMLInputElement>('[data-slot="kanban-title-field"]')
  const open = (names: string[]): HTMLInputElement => {
    render(
      <KanbanCard id="a" title="Old" move="static" onRename={(title) => void names.push(title)} />,
    )
    fireEvent.keyDown(document.querySelector('[data-card-id="a"]')!, { key: 'F2' })
    return field()!
  }

  test('Enter commits the trimmed title and returns focus to the menu button', () => {
    const names: string[] = []
    const input = open(names)
    expect(document.activeElement).toBe(input)
    fireEvent.input(input, { target: { value: '  New  ' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(names).toEqual(['New'])
    expect(field()).toBeNull()
    expect(document.activeElement?.getAttribute('data-slot')).toBe('kanban-menu')
  })

  test('the Enter that confirms an IME candidate does not commit; leaving the field does', () => {
    const names: string[] = []
    const input = open(names)
    fireEvent.input(input, { target: { value: 'にほん' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    expect(names).toEqual([])
    fireEvent.blur(input)
    expect(names).toEqual(['にほん'])
  })

  test('Escape, an empty title and an unchanged one call nothing', () => {
    for (const [value, key] of [
      ['New', 'Escape'],
      ['   ', 'Enter'],
      ['Old', 'Enter'],
    ] as const) {
      const names: string[] = []
      const input = open(names)
      fireEvent.input(input, { target: { value } })
      fireEvent.keyDown(input, { key })
      expect(names).toEqual([])
      expect(field()).toBeNull()
      cleanup()
    }
  })

  test('unmounting the card saves the edited open field once', async () => {
    const names: string[] = []
    const changes: boolean[] = []
    const { unmount } = render(
      <KanbanCard
        id="a"
        title="Old"
        move="static"
        renaming
        onRenamingChange={(on) => void changes.push(on)}
        onRename={(title) => void names.push(title)}
      />,
    )
    await waitFor(() => expect(field()).not.toBeNull())
    fireEvent.input(field()!, { target: { value: 'Draft' } })
    unmount()
    await settle()
    expect(names).toEqual(['Draft'])
    expect(changes).toEqual([false])
  })

  test("StrictMode's effect replay leaves the field open; a cancelled one saves nothing", async () => {
    const names: string[] = []
    const { unmount } = render(
      <StrictMode>
        <KanbanCard id="a" title="Old" move="static" onRename={(title) => void names.push(title)} />
      </StrictMode>,
    )
    fireEvent.keyDown(document.querySelector('[data-card-id="a"]')!, { key: 'F2' })
    await settle()
    expect(field()).not.toBeNull()
    fireEvent.input(field()!, { target: { value: 'Draft' } })
    fireEvent.keyDown(field()!, { key: 'Escape' })
    unmount()
    await settle()
    expect(names).toEqual([])
  })

  test("the menu's Rename opens the field once the menu is gone", async () => {
    const names: string[] = []
    render(
      <KanbanCard id="a" title="Old" move="static" onRename={(title) => void names.push(title)} />,
    )
    fireEvent.click(document.querySelector('[data-slot="kanban-menu"]')!)
    const item = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('[role="menuitem"]')
      expect(found).not.toBeNull()
      return found!
    })
    fireEvent.click(item)
    await waitFor(() => expect(field()).not.toBeNull())
    await settle()
    expect(document.activeElement).toBe(field())
    expect(names).toEqual([])
  })
})

describe('KanbanCard renaming', () => {
  const field = (id: string): HTMLInputElement | null =>
    document.querySelector<HTMLInputElement>(
      `[data-card-id="${id}"] [data-slot="kanban-title-field"]`,
    )
  const names: string[] = []
  const changes: boolean[] = []
  function App({ at }: { at: string | null }) {
    const [renaming, setRenaming] = useState(at)
    return (
      <>
        {['a', 'b'].map((id) => (
          <button key={id} type="button" onClick={() => setRenaming(id)}>
            Rename {id}
          </button>
        ))}
        {['a', 'b'].map((id) => (
          <KanbanCard
            key={id}
            id={id}
            title={`Old ${id}`}
            move="static"
            renaming={renaming === id}
            onRenamingChange={(on) => {
              changes.push(on)
              setRenaming(on ? id : null)
            }}
            onRename={(title) => void names.push(title)}
          />
        ))}
      </>
    )
  }
  const press = (id: string): void => {
    const button = [...document.querySelectorAll('button')].find(
      (el) => el.textContent === `Rename ${id}`,
    )
    fireEvent.click(button!)
  }
  const open = async (id: string): Promise<HTMLInputElement> => {
    press(id)
    await waitFor(() => expect(field(id)).not.toBeNull())
    return field(id)!
  }
  const start = (at: string | null = null): void => {
    names.length = 0
    changes.length = 0
    render(<App at={at} />)
  }

  test('the app opens the field; Enter commits, reports closed and it opens again', async () => {
    start()
    const input = await open('a')
    expect(document.activeElement).toBe(input)
    fireEvent.input(input, { target: { value: 'New' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(names).toEqual([])
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(names).toEqual(['New'])
    expect(changes).toEqual([false])
    expect(field('a')).toBeNull()
    await open('a')
  })

  test('Escape cancels and blur commits, each reporting closed', async () => {
    start()
    const first = await open('a')
    fireEvent.input(first, { target: { value: 'New' } })
    fireEvent.keyDown(first, { key: 'Escape' })
    const second = await open('a')
    fireEvent.input(second, { target: { value: 'Kept' } })
    fireEvent.blur(second)
    expect(names).toEqual(['Kept'])
    expect(changes).toEqual([false, false])
  })

  test('naming another card saves the first and leaves the second open', async () => {
    start('a')
    await waitFor(() => expect(field('a')).not.toBeNull())
    fireEvent.input(field('a')!, { target: { value: 'Moved on' } })
    press('b')
    await waitFor(() => expect(field('b')).not.toBeNull())
    await settle()
    expect(field('a')).toBeNull()
    expect(names).toEqual(['Moved on'])
    expect(changes).toEqual([])
  })

  test('F2 reports the field open', () => {
    start()
    fireEvent.keyDown(document.querySelector('[data-card-id="a"]')!, { key: 'F2' })
    expect(field('a')).not.toBeNull()
    fireEvent.keyDown(field('a')!, { key: 'F2' })
    expect(changes).toEqual([true])
  })
})

describe('Board add', () => {
  const COLS: BoardProps<Col, Card>['columns'] = [
    { id: 'todo', label: 'To do' },
    { id: 'doing', label: 'Doing' },
    { id: 'done', label: 'Done', disabled: true },
  ]
  type At = { column: Col; row?: string }
  const plus = (name: string): HTMLButtonElement | null =>
    document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)

  function Add({
    onAdd,
    addLabel,
    rows,
  }: {
    onAdd?: (at: At) => void
    addLabel?: (at: At) => string
    rows?: boolean
  }): ReactElement {
    const shared = {
      label: 'Issues',
      columns: COLS,
      items: { todo: cards('a', 1), doing: [], done: [] },
      onMove: () => undefined,
      onAdd,
      addLabel,
      card: (item: Card, move: Parameters<typeof KanbanCard<Col>>[0]['move']) => (
        <KanbanCard id={item.id} title={item.title} move={move} />
      ),
    }
    return rows === true ? (
      <Board {...shared} rows={[{ id: 'r1', label: 'Basalt' }]} rowOf={() => 'r1'} />
    ) : (
      <Board {...shared} />
    )
  }

  test('a column head offers add', () => {
    const adds: At[] = []
    render(<Add onAdd={(at) => adds.push(at)} />)
    const head = plus('Add to Doing')!
    expect(head.closest('header')).not.toBeNull()
    fireEvent.click(head)
    fireEvent.click(plus('Add to To do')!)
    expect(adds).toEqual([{ column: 'doing' }, { column: 'todo' }])
  })

  test('a disabled column has no plus, and no column has one without onAdd', () => {
    const { unmount } = render(<Add onAdd={() => undefined} />)
    expect(document.querySelectorAll('[data-board-add]')).toHaveLength(2)
    expect(plus('Add to Done')).toBeNull()
    unmount()
    render(<Add />)
    expect(document.querySelector('[data-board-add]')).toBeNull()
  })

  test('addLabel names the plus', () => {
    render(<Add onAdd={() => undefined} addLabel={(at) => `New card in ${at.column}`} />)
    expect(plus('New card in doing')).not.toBeNull()
  })

  test('the plus is a native button the keyboard reaches, and a coarse pointer gets the 44 px floor', () => {
    const adds: At[] = []
    render(<Add onAdd={(at) => adds.push(at)} />)
    const button = plus('Add to To do')!
    expect(button.tagName).toBe('BUTTON')
    expect(button.tabIndex).toBe(0)
    act(() => button.focus())
    expect(document.activeElement).toBe(button)
    expect(button.className).toContain('pointer-coarse:')
  })

  test('a swimlane cell has its own plus with its row, and the strip over the rows has none', () => {
    const adds: At[] = []
    render(<Add rows onAdd={(at) => adds.push(at)} />)
    expect(document.querySelectorAll('[data-slot="board-column-head"] button')).toHaveLength(0)
    const cell = plus('Add to Basalt · Doing')!
    expect(cell.closest('[data-slot="board-column"]')?.getAttribute('data-row')).toBe('r1')
    expect(plus('Add to Basalt · Done')).toBeNull()
    fireEvent.click(cell)
    expect(adds).toEqual([{ column: 'doing', row: 'r1' }])
  })

  test('a cell hides its plus until hover or focus, a column head keeps it, and Tab still reaches it', () => {
    render(<Add rows onAdd={() => undefined} />)
    const cellPlus = plus('Add to Basalt · Doing')!
    for (const cls of [
      'opacity-0',
      'group-hover/cell:opacity-100',
      'group-focus-within/cell:opacity-100',
      'focus-visible:opacity-100',
      'pointer-coarse:opacity-100',
    ])
      expect(cellPlus.className).toContain(cls)
    expect(cellPlus.closest('[data-slot="board-column"]')?.className).toContain('group/cell')
    expect(cellPlus.tabIndex).toBe(0)
    act(() => cellPlus.focus())
    expect(document.activeElement).toBe(cellPlus)
    cleanup()
    render(<Add onAdd={() => undefined} />)
    expect(plus('Add to Doing')!.className).not.toContain('opacity-0')
  })

  test('a matrix cell offers add', () => {
    const adds: { column: string; row?: string }[] = []
    render(
      <Board
        label="Priorities"
        layout="matrix"
        axes={{ across: ['Urgent', 'Not urgent'], down: ['Important', 'Not important'] }}
        columns={
          [
            { id: 'now', label: 'Do now' },
            { id: 'plan', label: 'Plan' },
            { id: 'hand', label: 'Hand off' },
            { id: 'drop', label: 'Let go', disabled: true },
          ] as const
        }
        items={{ now: cards('a', 1), plan: [], hand: [], drop: [] }}
        onMove={() => undefined}
        onAdd={(at) => adds.push(at)}
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />,
    )
    expect(document.querySelectorAll('[data-board-add]')).toHaveLength(3)
    fireEvent.click(plus('Add to Plan')!)
    expect(adds).toEqual([{ column: 'plan' }])
  })
})

describe('Board create in a virtual column', () => {
  // happy-dom lays nothing out: the list gets 640 px of box, its cards' length and a `scrollTo`
  // that scrolls, which is what virtual-core needs to reveal a row.
  const list = (element: HTMLElement): boolean => element.dataset['slot'] === 'virtual-list'
  const geometry = {
    offsetHeight: {
      get(this: HTMLElement) {
        return list(this) ? 640 : 0
      },
    },
    clientHeight: {
      get(this: HTMLElement) {
        return list(this) ? 640 : 0
      },
    },
    scrollHeight: {
      get(this: HTMLElement) {
        return list(this) ? 100_000 : 0
      },
    },
    scrollTo: {
      writable: true,
      value(this: HTMLElement, to: ScrollToOptions) {
        this.scrollTop = to.top ?? 0
        // As a browser does, after the caller returns: virtual-core flushes on the event.
        queueMicrotask(() => act(() => void this.dispatchEvent(new Event('scroll'))))
      },
    },
  }
  const originals = Object.keys(geometry).map(
    (p) => [p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p)] as const,
  )
  beforeEach(() => {
    for (const [p, descriptor] of Object.entries(geometry)) {
      Object.defineProperty(HTMLElement.prototype, p, { configurable: true, ...descriptor })
    }
  })
  afterEach(() => {
    for (const [p, original] of originals) {
      if (original) Object.defineProperty(HTMLElement.prototype, p, original)
      else Reflect.deleteProperty(HTMLElement.prototype, p)
    }
  })

  let push: (col: Col, card: Card) => Promise<void> = async () => undefined
  let pushBoth: (todo: Card, doing: Card) => Promise<void> = async () => undefined
  function Virtual({ sync }: { sync?: boolean }): ReactElement {
    const [items, setItems] = useState<Record<Col, Card[]>>({
      todo: cards('a', 100),
      doing: cards('b', 100),
      done: [],
    })
    useEffect(() => {
      push = (col, card) =>
        act(async () => setItems((now) => ({ ...now, [col]: [...now[col], card] })))
      pushBoth = (todo, doing) =>
        act(async () =>
          setItems((now) => ({
            ...now,
            todo: [...now.todo, todo],
            doing: [...now.doing, doing],
          })),
        )
    }, [])
    return (
      <Board
        label="Issues"
        columns={COLUMNS}
        items={items}
        virtual={{ list: VirtualList, cardHeight: 80 }}
        onCreate={({ column, title }) => {
          if (sync !== true) return
          setItems((now) => ({ ...now, [column]: [...now[column], { id: title, title }] }))
        }}
        move="static"
        card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
      />
    )
  }

  const scroller = (): HTMLElement =>
    document.querySelector<HTMLElement>('[data-column="todo"] [data-slot="virtual-list"]')!
  const create = async (title: string, column = 'To do'): Promise<void> => {
    const name = `[aria-label="Add to ${column}"]`
    fireEvent.click(document.querySelector(`button${name}`)!)
    const input = document.querySelector<HTMLInputElement>(`input${name}`)!
    fireEvent.input(input, { target: { value: title } })
    await act(async () => void fireEvent.keyDown(input, { key: 'Enter' }))
  }
  const scrollBack = (): void => {
    act(() => {
      scroller().scrollTop = 0
      fireEvent.scroll(scroller())
    })
  }

  test('the list scrolls to the card a create adds', async () => {
    render(<Virtual sync />)
    expect(order('todo')).not.toContain('a99')
    await create('new one')
    expect(order('todo')).toContain('new one')
    // Row 100 of 90 px rows ends at 9090 px; the list shows 640 of them.
    expect(scroller().scrollTop).toBeGreaterThanOrEqual(9090 - 640)
  })

  test('a card that arrives later is scrolled to once, and a card after it moves nothing', async () => {
    render(<Virtual />)
    await create('late')
    expect(scroller().scrollTop).toBe(0)
    await push('todo', { id: 'late', title: 'late' })
    expect(order('todo')).toContain('late')
    scrollBack()
    await push('todo', { id: 'other', title: 'other' })
    expect(scroller().scrollTop).toBe(0)
  })

  test('a create in another column keeps the first one waiting', async () => {
    render(<Virtual />)
    await create('first')
    await create('second', 'Doing')
    await push('todo', { id: 't', title: 'first' })
    expect(order('todo')).toContain('t')
  })

  test('a card from elsewhere does not use up the reveal of the typed title', async () => {
    render(<Virtual />)
    await create('mine')
    await push('todo', { id: 'live', title: 'live' })
    scrollBack()
    await push('todo', { id: 'm', title: 'mine' })
    expect(order('todo')).toContain('m')
  })

  test('two columns that get their cards in one update both scroll', async () => {
    render(<Virtual />)
    await create('one')
    await create('two', 'Doing')
    await pushBoth({ id: 'o', title: 'one' }, { id: 't', title: 'two' })
    expect(order('todo')).toContain('o')
    expect(order('doing')).toContain('t')
  })

  test('a create claims one card under another title, no more', async () => {
    render(<Virtual />)
    await create('mine')
    await push('todo', { id: 'live', title: 'live' })
    scrollBack()
    await push('todo', { id: 'other', title: 'other' })
    expect(scroller().scrollTop).toBe(0)
  })

  test('a card with a parsed title is scrolled to', async () => {
    render(<Virtual />)
    await create('parsed #urgent')
    await push('todo', { id: 'p', title: 'parsed' })
    expect(order('todo')).toContain('p')
  })

  test('a list the reader never added to does not follow new cards', async () => {
    render(<Virtual />)
    await push('todo', { id: 'live', title: 'live' })
    expect(scroller().scrollTop).toBe(0)
  })
})

describe('Board create', () => {
  type At = { column: Col; row?: string; title: string }
  const plus = (name: string): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!
  const field = (name: string): HTMLInputElement | null =>
    document.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)
  const type = (input: HTMLInputElement, value: string): void => {
    fireEvent.input(input, { target: { value } })
  }
  const count = (col: Col): string | null | undefined =>
    document.querySelector(`[data-column="${col}"] [data-slot="board-count"]`)?.textContent

  function Create({
    onCreate,
    onAdd,
    rows,
  }: {
    onCreate?: (at: At) => void | Promise<void>
    onAdd?: () => void
    rows?: boolean
  }): ReactElement {
    const [items, setItems] = useState(base())
    const shared = {
      label: 'Issues',
      columns: COLUMNS,
      items,
      onAdd,
      createPlaceholder: 'Card title',
      onCreate: (at: At) => {
        setItems((now) => ({
          ...now,
          [at.column]: [...now[at.column], { id: at.title, title: at.title }],
        }))
        return onCreate?.(at)
      },
      onMove: () => undefined,
      card: (item: Card, move: Parameters<typeof KanbanCard<Col>>[0]['move']) => (
        <KanbanCard id={item.id} title={item.title} move={move} />
      ),
    }
    return rows === true ? (
      <Board {...shared} rows={[{ id: 'r1', label: 'Basalt' }]} rowOf={() => 'r1'} />
    ) : (
      <Board {...shared} />
    )
  }

  test('a plus opens an inline field', () => {
    let added = 0
    render(<Create onAdd={() => added++} />)
    expect(field('Add to Done')).toBeNull()
    fireEvent.click(plus('Add to Done'))
    const input = field('Add to Done')!
    expect(document.activeElement).toBe(input)
    expect(input.placeholder).toBe('Card title')
    expect(input.closest('[data-column="done"]')).not.toBeNull()
    // With both, the plus opens the field alone.
    expect(added).toBe(0)
  })

  test('Enter creates and keeps the field open', () => {
    const created: At[] = []
    render(<Create onCreate={(at) => void created.push(at)} />)
    fireEvent.click(plus('Add to Done'))
    const input = field('Add to Done')!
    fireEvent.keyDown(input, { key: 'Enter' })
    type(input, '   ')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(created).toEqual([])
    type(input, '  Ship it  ')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(created).toEqual([{ column: 'done', title: 'Ship it' }])
    expect(field('Add to Done')).toBe(input)
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(count('done')).toBe('1')
  })

  test('an IME Enter does not create', () => {
    const created: At[] = []
    render(<Create onCreate={(at) => void created.push(at)} />)
    fireEvent.click(plus('Add to To do'))
    const input = field('Add to To do')!
    type(input, 'にほん')
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })
    expect(created).toEqual([])
    expect(input.value).toBe('にほん')
  })

  test('Escape clears a typed title, then closes and hands focus to the plus', () => {
    render(<Create />)
    fireEvent.click(plus('Add to Doing'))
    const input = field('Add to Doing')!
    type(input, 'Draft')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(input.value).toBe('')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(field('Add to Doing')).toBeNull()
    expect(document.activeElement).toBe(plus('Add to Doing'))
  })

  test('leaving an empty field closes it, a typed one stays', () => {
    render(<Create />)
    fireEvent.click(plus('Add to Doing'))
    act(() => field('Add to Doing')!.blur())
    expect(field('Add to Doing')).toBeNull()
    fireEvent.click(plus('Add to Doing'))
    type(field('Add to Doing')!, 'Draft')
    act(() => field('Add to Doing')!.blur())
    expect(field('Add to Doing')!.value).toBe('Draft')
  })

  test('a rejected create reopens the field with the title and its message', async () => {
    render(<Create onCreate={() => Promise.reject(new Error('Offline'))} />)
    fireEvent.click(plus('Add to Done'))
    const input = field('Add to Done')!
    type(input, 'Ship it')
    fireEvent.keyDown(input, { key: 'Enter' })
    act(() => input.blur())
    await waitFor(() =>
      expect(document.querySelector('[role="alert"]')?.textContent).toBe('Offline'),
    )
    expect(field('Add to Done')!.value).toBe('Ship it')
  })

  test('a title that failed while the next was typed is named and comes back on demand', async () => {
    let fail: (cause: Error) => void = () => undefined
    render(<Create onCreate={() => new Promise((_, reject) => (fail = reject))} />)
    fireEvent.click(plus('Add to Done'))
    const input = field('Add to Done')!
    type(input, 'Ship it')
    fireEvent.keyDown(input, { key: 'Enter' })
    type(input, 'Next')
    act(() => fail(new Error('Offline')))
    await waitFor(() =>
      expect(document.querySelector('[role="alert"]')?.textContent).toBe('Ship it: Offline'),
    )
    expect(input.value).toBe('Next')
    // Sending the next one keeps the failed one said.
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(document.querySelector('[role="alert"]')?.textContent).toBe('Ship it: Offline')
    type(input, 'Ship it')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(document.querySelector('[role="alert"]')).toBeNull()
  })

  test('an onCreate that throws keeps the title', async () => {
    render(
      <Create
        onCreate={() => {
          throw new Error('Refused')
        }}
      />,
    )
    fireEvent.click(plus('Add to Done'))
    const input = field('Add to Done')!
    type(input, 'Ship it')
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(input.value).toBe('Ship it'))
    expect(document.querySelector('[role="alert"]')?.textContent).toBe('Refused')
  })

  test('a swimlane cell swaps its plus for the field and carries its row', () => {
    const created: At[] = []
    render(<Create rows onCreate={(at) => void created.push(at)} />)
    const name = 'Add to Basalt · To do'
    fireEvent.click(plus(name))
    expect(plus(name)).toBeNull()
    type(field(name)!, 'Lane card')
    fireEvent.keyDown(field(name)!, { key: 'Enter' })
    expect(created).toEqual([{ column: 'todo', row: 'r1', title: 'Lane card' }])
    fireEvent.keyDown(field(name)!, { key: 'Escape' })
    expect(document.activeElement).toBe(plus(name))
  })

  test('a create in a full matrix cell scrolls the new card into its cell', () => {
    type Quad = 'now' | 'plan' | 'hand' | 'drop'
    const quads = [
      { id: 'now', label: 'Do now' },
      { id: 'plan', label: 'Plan' },
      { id: 'hand', label: 'Hand off' },
      { id: 'drop', label: 'Let go' },
    ] as const
    function Full(): ReactElement {
      const [items, setItems] = useState<Record<Quad, Card[]>>({
        now: cards('a', 6),
        plan: [],
        hand: [],
        drop: [],
      })
      return (
        <Board
          label="Priorities"
          layout="matrix"
          axes={{ across: ['Urgent', 'Not urgent'], down: ['Important', 'Not important'] }}
          columns={quads}
          items={items}
          onMove={() => undefined}
          onCreate={(at) =>
            setItems((now) => ({
              ...now,
              [at.column]: [...now[at.column], { id: at.title, title: at.title }],
            }))
          }
          card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
        />
      )
    }
    const scrolled: Element[] = []
    const spy = spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      scrolled.push(this)
    })
    try {
      render(<Full />)
      fireEvent.click(plus('Add to Do now')!)
      const input = field('Add to Do now')!
      type(input, 'Pin it')
      fireEvent.keyDown(input, { key: 'Enter' })
      const card = document.querySelector<HTMLElement>('[data-card-id="Pin it"]')!
      expect(card.closest('[data-column="now"]')).not.toBeNull()
      expect(scrolled).toHaveLength(1)
      expect(scrolled[0]).toBe(card)
    } finally {
      spy.mockRestore()
    }
  })

  test('two creates in one matrix cell each scroll their own card into view', () => {
    type Quad = 'now' | 'plan' | 'hand' | 'drop'
    const quads = [
      { id: 'now', label: 'Do now' },
      { id: 'plan', label: 'Plan' },
      { id: 'hand', label: 'Hand off' },
      { id: 'drop', label: 'Let go' },
    ] as const
    const queued: { column: Quad; title: string }[] = []
    const handle: { apply: () => void; feed: (title: string) => void } = {
      apply: () => undefined,
      feed: () => undefined,
    }
    function Late(): ReactElement {
      const [items, setItems] = useState<Record<Quad, Card[]>>({
        now: cards('a', 6),
        plan: [],
        hand: [],
        drop: [],
      })
      useEffect(() => {
        handle.feed = (title) =>
          setItems((now) => ({ ...now, now: [...now.now, { id: title, title }] }))
        handle.apply = () =>
          setItems((now) =>
            queued.splice(0).reduce<Record<Quad, Card[]>>(
              (acc, at) => ({
                ...acc,
                [at.column]: [...acc[at.column], { id: at.title, title: at.title }],
              }),
              now,
            ),
          )
      })
      return (
        <Board
          label="Priorities"
          layout="matrix"
          axes={{ across: ['Urgent', 'Not urgent'], down: ['Important', 'Not important'] }}
          columns={quads}
          items={items}
          onMove={() => undefined}
          onCreate={(at) => void queued.push(at)}
          card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
        />
      )
    }
    const scrolled: Element[] = []
    const spy = spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      scrolled.push(this)
    })
    try {
      render(<Late />)
      fireEvent.click(plus('Add to Do now')!)
      const input = field('Add to Do now')!
      type(input, 'Pin it')
      fireEvent.keyDown(input, { key: 'Enter' })
      type(input, 'Next one')
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(queued).toHaveLength(2)
      act(() => handle.apply())
      expect(scrolled.map((el) => el.getAttribute('data-card-id'))).toEqual(['Pin it', 'Next one'])
    } finally {
      spy.mockRestore()
    }
  })

  test('a card that lands first does not cost a create its own scroll', () => {
    type Quad = 'now' | 'plan' | 'hand' | 'drop'
    const quads = [
      { id: 'now', label: 'Do now' },
      { id: 'plan', label: 'Plan' },
      { id: 'hand', label: 'Hand off' },
      { id: 'drop', label: 'Let go' },
    ] as const
    const queued: { column: Quad; title: string }[] = []
    const handle: { apply: () => void; feed: (title: string) => void } = {
      apply: () => undefined,
      feed: () => undefined,
    }
    function Late(): ReactElement {
      const [items, setItems] = useState<Record<Quad, Card[]>>({
        now: cards('a', 6),
        plan: [],
        hand: [],
        drop: [],
      })
      useEffect(() => {
        handle.feed = (title) =>
          setItems((now) => ({ ...now, now: [...now.now, { id: title, title }] }))
        handle.apply = () =>
          setItems((now) =>
            queued.splice(0).reduce<Record<Quad, Card[]>>(
              (acc, at) => ({
                ...acc,
                [at.column]: [...acc[at.column], { id: at.title, title: at.title }],
              }),
              now,
            ),
          )
      })
      return (
        <Board
          label="Priorities"
          layout="matrix"
          axes={{ across: ['Urgent', 'Not urgent'], down: ['Important', 'Not important'] }}
          columns={quads}
          items={items}
          onMove={() => undefined}
          onCreate={(at) => void queued.push(at)}
          card={(item, move) => <KanbanCard id={item.id} title={item.title} move={move} />}
        />
      )
    }
    const scrolled: string[] = []
    const spy = spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      scrolled.push(this.getAttribute('data-card-id') ?? '')
    })
    try {
      render(<Late />)
      fireEvent.click(plus('Add to Do now')!)
      const input = field('Add to Do now')!
      type(input, 'Pin it')
      fireEvent.keyDown(input, { key: 'Enter' })
      act(() => handle.feed('Feed card'))
      expect(scrolled).toEqual(['Feed card'])
      act(() => handle.apply())
      expect(scrolled).toEqual(['Feed card', 'Pin it'])
    } finally {
      spy.mockRestore()
    }
  })
})

describe('applyMove', () => {
  test('moves within and between columns and leaves the input untouched', () => {
    const start = base()
    const within = applyMove(start, { id: 'a0', from: 'todo', to: 'todo', index: 2 })
    expect(within.todo.map((c) => c.id)).toEqual(['a1', 'a2', 'a0'])
    const across = applyMove(start, { id: 'a1', from: 'todo', to: 'done', index: 0 })
    expect(across.todo.map((c) => c.id)).toEqual(['a0', 'a2'])
    expect(across.done.map((c) => c.id)).toEqual(['a1'])
    expect(start.todo.map((c) => c.id)).toEqual(['a0', 'a1', 'a2'])
  })

  test('an unknown card is no change', () => {
    const next = applyMove(base(), { id: 'zz', from: 'todo', to: 'done', index: 0 })
    expect(next).toEqual(base())
  })
})

describe('the drag library', () => {
  test('only ui/sortable-list imports @atlaskit/pragmatic-drag-and-drop', () => {
    const src = join(import.meta.dirname, '..')
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const path = join(dir, f)
        return statSync(path).isDirectory() ? walk(path) : [path]
      })
    const offenders = walk(src)
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) =>
        /(?:from |import\()'@atlaskit\/pragmatic-drag-and-drop/.test(readFileSync(f, 'utf8')),
      )
      .map((f) => relative(src, f))
    expect(offenders).toEqual(['ui/sortable-list.tsx'])
  })
})

describe('column menu', () => {
  test('draws one button per column that has actions, named for the column, and runs the action', () => {
    const run = mock(() => {})
    render(
      <Board<Col, Card>
        label="Issues"
        move="static"
        columns={[
          { id: 'todo', label: 'To do', menu: [{ id: 'sort', label: 'Sort by estimate', run }] },
          { id: 'doing', label: 'Doing', menu: [] },
          {
            id: 'done',
            label: 'Done',
            disabled: true,
            menu: [{ id: 'clear', label: 'Clear', run }],
          },
        ]}
        items={{ todo: cards('t', 1), doing: [], done: [] }}
        card={(item, move) => <KanbanCard {...item} move={move} />}
      />,
    )
    const buttons = document.querySelectorAll('[data-menu-host] [data-slot="stat-menu"]')
    // A disabled column takes no card and keeps its menu.
    expect([...buttons].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Actions for To do',
      'Actions for Done',
    ])
    const item = [...document.querySelectorAll('[popover] button')].find(
      (b) => b.textContent === 'Sort by estimate',
    )!
    // happy-dom has no popover API, which the menu's click closes through.
    Object.assign(item.closest('[popover]')!, { hidePopover: () => {} })
    fireEvent.click(item)
    expect(run).toHaveBeenCalledTimes(1)
  })
})
