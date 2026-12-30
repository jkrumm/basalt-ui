/**
 * A rail list's drop: rows with `drop` are targets of the block's port, and a drag that ends on one
 * calls `onDrop` with its row id, in the open list and in the collapsed rail's popover.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { settle } from '../../../tests/support/settle'
import type { DragData, DragLike } from '../../core/ports'
import type { RailListGroup } from '../contract'
import type { RailBlockRow } from '../core/projector'
import { RailBlockView } from './blocks'
import { RailList } from './rail-list'
import type { ListBlock } from './rail-list'

afterEach(cleanup)

const href = '#x' as const
const Icon = () => null

type Target = Parameters<DragLike['target']>[0]
type Watch = Parameters<DragLike['watch']>[0]

function fakePort() {
  const targets = new Set<Target>()
  const watches = new Set<Watch>()
  const port: DragLike = {
    item: () => () => undefined,
    target: (o) => {
      targets.add(o)
      return () => targets.delete(o)
    },
    watch: (o) => {
      watches.add(o)
      return () => watches.delete(o)
    },
  }
  /** A finished drag on a target, as the engine reports it to every watch. */
  const drop = (source: DragData, target: Target | null): void => {
    for (const watch of watches) {
      watch.onDrop({ source, target: target?.data ?? null, edge: 'before' })
    }
  }
  return { port, targets, drop }
}

const groups: RailListGroup[] = [
  {
    id: 'g',
    rows: [
      { id: 'takes', title: 'Takes', href, drop: { scope: 'files' } },
      { id: 'plain', title: 'Plain', href },
    ],
  },
]

function blockWith(port: DragLike, dropped: [DragData, string][]): ListBlock {
  return {
    kind: 'list',
    id: 'l',
    label: 'Folders',
    icon: Icon,
    groups,
    drop: { port, onDrop: (source, rowId) => dropped.push([source, rowId]) },
  }
}

const source = { scope: 'files', id: 'a' }

describe('rail list drop', () => {
  test("a drop on a row calls onDrop with the source and the row's id", () => {
    const { port, targets, drop } = fakePort()
    const dropped: [DragData, string][] = []
    render(<RailList block={blockWith(port, dropped)} />)
    expect(targets.size).toBe(1)
    const [target] = targets
    expect(target!.data).toMatchObject({ scope: 'files', block: 'l', row: 'takes' })
    drop(source, target!)
    drop(source, null)
    expect(dropped).toEqual([[source, 'takes']])
  })

  test('a row highlights while a drag is over it', () => {
    const { port, targets } = fakePort()
    render(<RailList block={blockWith(port, [])} />)
    const [target] = targets
    act(() => target!.onHover?.('after'))
    expect(document.querySelectorAll('[data-drop-over]')).toHaveLength(1)
    act(() => target!.onHover?.(null))
    expect(document.querySelector('[data-drop-over]')).toBeNull()
  })

  test("the collapsed rail's popover list takes a drop, once", async () => {
    const { port, targets, drop } = fakePort()
    const dropped: [DragData, string][] = []
    const block = blockWith(port, dropped)
    const row: RailBlockRow = {
      id: 'l',
      rail: 'icon',
      placement: 'nav',
      foldKey: 'sidebar-block:l',
      block,
    }
    render(<RailBlockView row={row} />)
    fireEvent.click(screen.getByRole('button', { name: 'Folders' }))
    await settle({ until: () => expect(targets.size).toBe(2) })
    const popover = [...targets].at(-1)!
    drop(source, popover)
    expect(dropped).toEqual([[source, 'takes']])
  })
})
