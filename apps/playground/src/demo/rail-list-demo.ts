/**
 * The rail's `list` block as `/kit/rail-list` shows it: a fixture of products and chats. Names and
 * lines are fixture data, so they stay in one language.
 */
import { linkOptions } from '@tanstack/react-router'
import { Archive, Boxes, Pin } from 'lucide-react'
import { navTarget } from 'basalt-ui/router'
import type { RailBlock, RailListGroup, RailListRow } from 'basalt-ui/shell'
import { RAIL_LIST_END, RAIL_LIST_HEADING, RAIL_LIST_MORE, RAIL_LIST_PIN } from './untranslated'

/** How full the list is and what its signs say. */
export type RailListState = { rows: 'few' | 'many'; signs: 'mixed' | 'quiet' }

// The page sets it and the root reads it: the list stands in the shell's rail, not on the page.
let current: RailListState = { rows: 'few', signs: 'mixed' }
const listeners = new Set<() => void>()

export const railListState = {
  get: (): RailListState => current,
  set(next: Partial<RailListState>): void {
    current = { ...current, ...next }
    for (const listener of listeners) listener()
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

/** Each row has its own address, so only the followed one is current. */
const to = (row: string) => navTarget(linkOptions({ to: '/kit/rail-list', search: { row } }))

const ACTIONS = [
  { id: 'pin', label: RAIL_LIST_PIN, icon: Pin, run: () => {} },
  { id: 'archive', label: RAIL_LIST_END, icon: Archive, run: () => {} },
]

const chat = (id: string, title: string, rest: Partial<RailListRow>): RailListRow => ({
  id,
  title,
  href: to(id),
  actions: ACTIONS,
  ...rest,
})

export function railListBlock({ rows, signs }: RailListState): RailBlock {
  const loud = signs === 'mixed'
  const groups: RailListGroup[] = [
    { id: 'talk', rows: [chat('talk', 'Just talk', { say: 'Quiet', end: '11:56' })] },
    {
      id: 'argo',
      head: {
        name: 'Argo',
        href: to('argo'),
        actions: ACTIONS,
        ...(loud && { sign: 'new' as const, work: 2 }),
      },
      rows: [
        chat('mail', 'Mail in daily use', {
          say: 'Start the plan as proposed?',
          ...(loud ? { end: 'Asks you', asks: true, fresh: true } : { end: '12:58' }),
        }),
      ],
    },
    {
      id: 'factory',
      head: {
        name: 'Factory',
        href: to('factory'),
        actions: ACTIONS,
        ...(loud && { work: 3 }),
      },
      rows: [
        chat('clear', 'The Console made clear, every page of it, and the rail first', {
          say: '3 at work, 2 wait, and a line long enough to be cut at the edge of the rail',
          end: '12:58',
        }),
      ],
    },
    {
      id: 'broken',
      head: {
        name: 'A product whose name is longer than the rail has room for',
        href: to('long'),
        actions: ACTIONS,
        ...(loud && { sign: 'broken' as const }),
      },
    },
  ]
  if (rows === 'many') {
    groups.push({
      id: 'more',
      head: { name: 'Planning Poker', href: to('poker') },
      rows: Array.from({ length: 37 }, (_, i) =>
        chat(`chat-${i}`, `Weekly retro ${i + 1}`, {
          end: 'Sun',
          ...(i % 3 === 0 && { say: 'Quiet until Friday' }),
        }),
      ),
    })
  }
  return {
    kind: 'list',
    id: 'demo-list',
    label: RAIL_LIST_HEADING,
    icon: Boxes,
    more: { label: RAIL_LIST_MORE, href: navTarget(linkOptions({ to: '/all' })) },
    groups,
  }
}
