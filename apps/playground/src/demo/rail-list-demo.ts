/**
 * The rail's `list` block as `/kit/rail-list` shows it: a fixture of products and chats. Names and
 * lines are fixture data, so they stay in one language.
 */
import { linkOptions } from '@tanstack/react-router'
import { Archive, Boxes, Check, Mail, Pin, Users } from 'lucide-react'
import { navTarget } from 'basalt-ui/router'
import type { RailBlock, RailListGroup, RailListRow, RailListRowState } from 'basalt-ui/shell'
import {
  RAIL_LIST_END,
  RAIL_LIST_HEADING,
  RAIL_LIST_MORE,
  RAIL_LIST_PIN,
  RAIL_LIST_SHARED,
} from './untranslated'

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

/** A dense row: its state's sign while the list is loud, a short time, and its facts. */
const dense = (
  loud: boolean,
  id: string,
  title: string,
  state: RailListRowState,
  end?: string,
): RailListRow =>
  chat(id, title, {
    state: loud ? state : 'quiet',
    ...(end !== undefined && { end }),
    ...(loud && state === 'new' && { fresh: true }),
    facts: {
      title,
      line: 'Start the plan as proposed?',
      pairs: [
        { label: 'Model', value: 'Sonnet' },
        { label: 'Turns', value: 14 },
      ],
    },
  })

export function railListBlock({ rows, signs }: RailListState): RailBlock {
  const loud = signs === 'mixed'
  const groups: RailListGroup[] = [
    { id: 'talk', rows: [dense(loud, 'talk', 'Just talk', 'quiet', '11:56')] },
    {
      id: 'argo',
      head: {
        name: 'Argo',
        href: to('argo'),
        actions: ACTIONS,
        add: { label: 'New chat in Argo', onPress: () => {} },
        ...(loud && { sign: 'new' as const, work: 2 }),
      },
      rows: [
        {
          ...dense(loud, 'mail', 'Mail in daily use', 'asks', '12:58'),
          icon: Mail,
          mark: { icon: Users, label: RAIL_LIST_SHARED },
        },
        dense(loud, 'sync', 'Calendar sync', 'work'),
        dense(loud, 'tax', 'Tax documents', 'waits', '10:14'),
        dense(loud, 'health', 'Sleep data import', 'new', '09:30'),
      ],
    },
    {
      id: 'factory',
      head: {
        name: 'Factory',
        href: to('factory'),
        actions: ACTIONS,
        add: { label: 'New chat in Factory', onPress: () => {} },
        ...(loud && {
          count: { value: 2, label: 'waiting for you', onPress: () => {} },
          work: 3,
        }),
      },
      rows: [
        dense(loud, 'console', 'Console made clear', 'work'),
        dense(loud, 'rail', 'Dense rail rows', 'asks', '12:41'),
        dense(loud, 'queue', 'Queue order', 'stuck', '08:02'),
        dense(loud, 'slots', 'Test slot waits', 'work'),
        {
          ...dense(loud, 'deploy', 'Deploy lock', 'ended', 'Tue'),
          signAct: { icon: Check, label: RAIL_LIST_END, onPress: () => {} },
        },
      ],
    },
    {
      id: 'poker',
      head: { name: 'Planning Poker', href: to('poker') },
      rows: [
        dense(loud, 'retro', 'Retro export', 'waits', 'Mon'),
        dense(loud, 'invite', 'Invite links', 'new', 'Mon'),
        dense(loud, 'timer', 'Round timer', 'ended', 'Sun'),
      ],
    },
  ]
  if (rows === 'many') {
    groups.push({
      id: 'more',
      head: {
        name: 'A product whose name is longer than the rail has room for',
        href: to('long'),
        ...(loud && { sign: 'broken' as const }),
      },
      rows: [
        chat('clear', 'The Console made clear, every page of it, and the rail first', {
          say: '3 at work, 2 wait, and a line long enough to be cut at the edge of the rail',
          end: '12:58',
        }),
        ...Array.from({ length: 36 }, (_, i) =>
          chat(`chat-${i}`, `Weekly retro ${i + 1}`, {
            end: 'Sun',
            ...(i % 3 === 0 && { say: 'Quiet until Friday' }),
          }),
        ),
      ],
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
