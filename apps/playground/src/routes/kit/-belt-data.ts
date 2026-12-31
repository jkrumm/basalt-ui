/**
 * The belt page's records: invented changes on their way, at the sizes a belt has to hold (none, one,
 * fourteen and sixty at work) with one of them stuck. Names are records, shown as they are; every other
 * word is a message the page translates through the `say` it passes.
 */
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import type { BeltEnd, BeltItem, BeltStation } from 'basalt-ui/ui/belt'

const STATIONS = [
  ['building', msg`Building`],
  ['checking', msg`Checking`],
  ['reviewing', msg`Reviewing`],
  ['landing', msg`Landing`],
  ['live', msg`Going live`],
  ['proving', msg`Proving`],
] as const

const NAMES = [
  'Mail filter',
  'Drafts tab',
  'Sync on wake',
  'Invoice export',
  'Search ranking',
  'Passkey prompt',
  'Quiet hours',
] as const

const item = (n: number): BeltItem => ({
  id: `change-${n}`,
  label: `${NAMES[n % NAMES.length]} ${n + 1}`,
})

/** Turns a message into the words of the reader's language. */
export type Say = (message: MessageDescriptor) => string

/** `counts` items at each station in turn; `stuck` names the item drawn amber. */
function way(
  say: Say,
  counts: readonly number[],
  { stuck, limit }: { stuck?: number; limit?: string } = {},
): BeltStation[] {
  let n = 0
  return STATIONS.map(([id, label], at) => ({
    id,
    label: say(label),
    outlined: id === limit,
    items: Array.from({ length: counts[at] ?? 0 }, () => {
      const next = item(n)
      n += 1
      return n - 1 === stuck ? { ...next, state: 'stuck' as const } : next
    }),
  }))
}

const waiting = (ready: number, blocked: number): BeltItem[] =>
  Array.from({ length: ready + blocked }, (_, n) => ({
    ...item(60 + n),
    state: n < ready ? ('ready' as const) : ('blocked' as const),
  }))

type Queued = { ready: number; other: number; date: number; paused: number }

const queued = (say: Say, { ready, other, date, paused }: Queued): BeltEnd => ({
  id: 'queued',
  label: say(msg`queued`),
  count: ready + other + date + paused,
  // a mark a change while they can still be told apart
  items: ready + other + date + paused > 40 ? [] : waiting(ready, other + date + paused),
  parts: [
    { id: 'ready', label: say(msg`can start`), value: ready, href: '#can-start' },
    { id: 'other', label: say(msg`another change`), value: other },
    { id: 'date', label: say(msg`a date`), value: date },
    { id: 'paused', label: say(msg`paused by you`), value: paused },
  ],
})

const shipped = (say: Say, seen: number, unseen: number): BeltEnd => ({
  id: 'shipped',
  label: say(msg`shipped in 24 hours`),
  count: seen + unseen,
  parts: [
    { id: 'seen', label: say(msg`seen by someone`), value: seen },
    { id: 'unseen', label: say(msg`not seen live`), value: unseen },
  ],
})

const BUSY = { ready: 3, other: 14, date: 10, paused: 13 }

export const belts = (say: Say) => [
  {
    id: 'busy',
    heading: say(msg`Fourteen at work, one stuck`),
    start: queued(say, BUSY),
    stations: way(say, [7, 3, 1, 1, 1, 1], { stuck: 8, limit: 'checking' }),
    end: shipped(say, 21, 38),
  },
  {
    id: 'empty',
    heading: say(msg`Nothing at work`),
    start: queued(say, { ready: 0, other: 0, date: 0, paused: 0 }),
    stations: way(say, []),
    end: shipped(say, 0, 0),
  },
  {
    id: 'one',
    heading: say(msg`One at work`),
    start: { ...queued(say, { ready: 0, other: 14, date: 11, paused: 13 }), outlined: true },
    stations: way(say, [1]),
    end: shipped(say, 4, 2),
  },
  {
    id: 'full',
    heading: say(msg`Sixty at work`),
    start: queued(say, BUSY),
    stations: way(say, [28, 14, 8, 4, 4, 2], { stuck: 30, limit: 'building' }),
    end: shipped(say, 21, 38),
  },
]

/** The machines beside the way: how much of each is in use, and where new work stops. */
export const MACHINES = [
  { name: 'mini', used: 54, limit: 80 },
  { name: 'VPS', used: 91, limit: 80 },
  { name: 'MacBook', used: 12, limit: 60 },
]

/** The changes listed under the belt, to show one hover lighting both. */
export const LISTED = [item(0), item(1), item(7)]

/** The six kinds of a mark, side by side. */
export const KINDS = (['shipped', 'working', 'ready', 'blocked', 'stuck', 'asks'] as const).map(
  (state) => ({
    id: `kind-${state}`,
    state,
  }),
)

export const BELT_WORDS = {
  kinds: msg`The six kinds`,
  example: msg`Example change`,
  way: msg`Changes on their way`,
  machines: msg`Machines`,
  list: msg`The same changes in a list`,
  table: msg`The same changes in a table`,
  change: msg`Change`,
  open: msg`Open`,
  stop: msg`Stop`,
}

export const machineSentence = (name: string, used: number, limit: number): MessageDescriptor =>
  msg`${name}: ${used} % of what it has, no new work above ${limit} %`

export const percent = (value: number): string => `${value} %`
