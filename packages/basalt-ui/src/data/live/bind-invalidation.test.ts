/**
 * bindInvalidation: the console policy and debounce suites ported onto the generic binding
 * (software-factory apps/console test/policy.test.ts, test/debounce.test.ts), plus L1 to L3 of
 * live-realtime.md section 5. A fake scheduler and `fakeChannel` throughout; the two cases that
 * need a real channel (an unparseable frame, a beat) run `createChannel` on an in-memory transport.
 */
import { QueryObserver, focusManager, queryOptions } from '@tanstack/react-query'
import type { MutationOptions, QueryClient, QueryKey } from '@tanstack/react-query'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { createChannel } from '../../core/channel'
import type { Scheduler } from '../../core/channel'
import type { Transport, Wire } from '../../core/channel-transport'
import { fakeChannel } from '../../testing/fake-channel'
import { optimistic } from '../optimistic'
import { createQueryClient } from '../query-client'
import { bindInvalidation } from './bind-invalidation'
import { connectionStoreOf } from './connection'
import type { Affects } from './bind-invalidation'
import { liveQuery } from './live-query'
import { settle } from '../../../tests/support/settle'

// ---- the console policy, as its adopter would write `map` --------------------------------------

type Change = {
  kind: string
  ref: string | null
  issue?: number | null
  detail?: Record<string, unknown>
}
type Key = readonly unknown[]

const KNOWN_KINDS = new Set(['issue', 'session', 'decision', 'artifact', 'errand', 'signal'])
const LISTED_KINDS = new Set(['issue', 'decision', 'artifact', 'errand', 'signal'])
const isKnown = (kind: string) => KNOWN_KINDS.has(kind)
const ISSUE_ID = /^(?:issue_)?([1-9][0-9]*)$/
const issueNumber = (id: string | null | undefined): number | null => {
  const match = id ? ISSUE_ID.exec(id) : null
  return match?.[1] ? Number(match[1]) : null
}
const changeIssue = (c: Change) => c.issue ?? issueNumber(c.ref)
const named = (c: Change, field: string) => {
  const value = c.detail?.[field]
  return typeof value === 'string' ? value : null
}
function detailAffects(c: Change, kind: 'decision' | 'artifact', id: string): boolean {
  if (!isKnown(c.kind)) return true
  if (c.kind === kind) {
    const target = named(c, kind)
    return target === null || target === id
  }
  return c.kind === 'issue'
}
const lists = (c: Change) => LISTED_KINDS.has(c.kind) || !isKnown(c.kind)
const BY_ROOT: Record<string, (c: Change, key: Key) => boolean> = {
  needs: lists,
  flow: lists,
  'issue-cards': (c) => c.kind === 'issue' || !isKnown(c.kind),
  chain: lists,
  errands: (c) => c.kind === 'errand' || !isKnown(c.kind),
  issue: (c, key) => {
    const n = changeIssue(c)
    return n === null || n === issueNumber(String(key[1]))
  },
  decision: (c, key) => detailAffects(c, 'decision', String(key[1])),
  artifact: (c, key) => detailAffects(c, 'artifact', String(key[1])),
}
const affected =
  (c: Change): ((key: QueryKey) => boolean) =>
  (key) =>
    (BY_ROOT[String(key[0])] ?? (() => true))(c, key)

const ROOTS = [
  'needs',
  'flow',
  'issue-cards',
  'chain',
  'errands',
  'issue',
  'decision',
  'artifact',
  'kpis',
  'friction',
  'finding-classes',
  'fix-commits',
] as const
const AGGREGATES = ['kpis', 'friction', 'finding-classes', 'fix-commits'] as const
type Root = (typeof ROOTS)[number]

const KEYS = {
  needs: ['needs'],
  flow: ['flow'],
  cards: ['issue-cards'],
  chain: ['chain'],
  errands: ['errands'],
  kpis: ['kpis', 7],
  friction: ['friction', 7],
  classes: ['finding-classes'],
  fixes: ['fix-commits'],
  issue12: ['issue', '12'],
  issue13: ['issue', 'issue_13'],
  decisionA: ['decision', 'dec_a'],
  decisionB: ['decision', 'dec_b'],
  artifactA: ['artifact', 'art_a', 'latest'],
  artifactB: ['artifact', 'art_b', 3],
} as const satisfies Record<string, QueryKey>
const NAMES = Object.keys(KEYS) as (keyof typeof KEYS)[]

// ---- harness -----------------------------------------------------------------------------------

function fakeScheduler() {
  let now = 0
  let next = 0
  const timers = new Map<number, { at: number; run: () => void }>()
  const scheduler: Scheduler = {
    set(run, ms) {
      timers.set(++next, { at: now + ms, run })
      return next
    },
    clear: (h) => void timers.delete(h as number),
    now: () => now,
  }
  const advance = (ms: number) => {
    const target = now + ms
    for (;;) {
      const due = [...timers].filter(([, t]) => t.at <= target).sort((a, b) => a[1].at - b[1].at)[0]
      if (!due) break
      timers.delete(due[0])
      now = due[1].at
      due[1].run()
    }
    now = target
  }
  return { scheduler, advance, pending: () => timers.size }
}

async function world(
  keys: Record<string, QueryKey> = KEYS,
  extra: { class?: 'pushed' | 'standard'; only?: string[] } = {},
) {
  const client = createQueryClient()
  for (const [name, queryKey] of Object.entries(keys)) {
    if (extra.only && !extra.only.includes(name)) continue
    const options =
      extra.class === 'standard'
        ? liveQuery(queryOptions({ queryKey, queryFn: () => name }), 'standard')
        : liveQuery(queryOptions({ queryKey, queryFn: () => name }), {
            class: 'pushed',
            fallback: 15_000,
            safety: 60_000,
          })
    await client.fetchQuery(options)
  }
  const invalidated = (): string[] =>
    Object.entries(keys)
      .filter(([, key]) => client.getQueryState(key)?.isInvalidated)
      .map(([name]) => name)
  const clean = () => {
    for (const [name, key] of Object.entries(keys)) client.setQueryData(key, name)
  }
  return { client, invalidated, clean }
}

let stops: (() => void)[] = []
afterEach(() => {
  for (const stop of stops) stop()
  stops = []
  focusManager.setFocused(undefined)
})

async function bound(
  over: Partial<Parameters<typeof bindInvalidation<Change | null, Root>>[2]> = {},
) {
  const w = await world()
  const clock = fakeScheduler()
  const channel = fakeChannel<Change | null>()
  const live = bindInvalidation<Change | null, Root>(w.client, channel, {
    roots: ROOTS,
    aggregates: AGGREGATES,
    map: (c) => (c === null ? 'all' : affected(c)),
    scheduler: clock.scheduler,
    ...over,
  })
  stops.push(live.start())
  w.clean() // the boot join of the first greeting is not under test here
  const hits = (frame: Change | null) => {
    w.clean()
    channel.emit(frame)
    clock.advance(10_000)
    return w.invalidated()
  }
  return { ...w, clock, channel, live, hits }
}

// ---- ported policy suite -----------------------------------------------------------------------

describe('policy: which pushed queries a frame alters', () => {
  test('an Issue event alters the lists, the aggregates and its own page, not another Issue', async () => {
    const { hits } = await bound()
    const names = hits({ kind: 'issue', ref: 'issue_12' })
    for (const n of ['needs', 'flow', 'chain', 'kpis', 'issue12', 'cards'] as const)
      expect(names).toContain(n)
    for (const n of ['issue13', 'errands'] as const) expect(names).not.toContain(n)
  })

  test('the Issue titles are refetched by an Issue change, not by a hook event', async () => {
    const { hits } = await bound()
    expect(hits({ kind: 'issue', ref: 'issue_12' })).toContain('cards')
    expect(hits({ kind: 'session', ref: 'issue_12' })).not.toContain('cards')
  })

  test('a session event leaves needs, flow and chain alone', async () => {
    const { hits } = await bound()
    const names = hits({ kind: 'session', ref: 'issue_13' })
    expect(names).toEqual(expect.arrayContaining(['issue13', 'kpis', 'friction']))
    for (const n of ['needs', 'flow', 'chain', 'issue12', 'artifactA'] as const)
      expect(names).not.toContain(n)
  })

  test('a Decision answered alters needs and that Decision, not another', async () => {
    const { hits } = await bound()
    const names = hits({ kind: 'decision', ref: 'issue_12', detail: { decision: 'dec_a' } })
    expect(names).toContain('needs')
    expect(names).toContain('decisionA')
    expect(names).not.toContain('decisionB')
    expect(names).not.toContain('artifactA')
  })

  test('an artifact change names its artifact; one that names none alters every artifact', async () => {
    const { hits } = await bound()
    const one = hits({ kind: 'artifact', ref: 'issue_12', detail: { artifact: 'art_b' } })
    expect(one).toEqual(expect.arrayContaining(['artifactB', 'needs', 'issue12']))
    expect(one).not.toContain('artifactA')
    expect(hits({ kind: 'artifact', ref: null })).toEqual(
      expect.arrayContaining(['artifactA', 'artifactB']),
    )
  })

  test('an Errand alters the Errands and needs', async () => {
    const { hits } = await bound()
    expect(hits({ kind: 'errand', ref: null, detail: { errand: 'e1' } })).toEqual(
      expect.arrayContaining(['errands', 'needs', 'issue12', 'issue13']),
    )
  })

  test('a frame of an unknown kind alters every pushed query', async () => {
    const { hits } = await bound()
    expect(hits({ kind: 'banana', ref: null }).sort()).toEqual([...NAMES].sort())
  })

  test('a query that is not pushed is never invalidated, whatever the frame', async () => {
    const w = await world({ ...KEYS, since: ['since'] }, { only: ['since'], class: 'standard' })
    const clock = fakeScheduler()
    const channel = fakeChannel<Change | null>()
    for (const [name, queryKey] of Object.entries(KEYS)) {
      await w.client.fetchQuery(
        liveQuery(queryOptions({ queryKey, queryFn: () => name }), {
          class: 'pushed',
          fallback: 1,
          safety: 2,
        }),
      )
    }
    stops.push(
      bindInvalidation<Change | null, Root>(w.client, channel, {
        roots: ROOTS,
        map: () => 'all',
        scheduler: clock.scheduler,
      }).start(),
    )
    w.client.setQueryData(['since'], 'since')
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(10_000)
    expect(w.client.getQueryState(['since'])?.isInvalidated).toBe(false)
    expect(w.client.getQueryState(['needs'])?.isInvalidated).toBe(true)
  })

  test('the aggregates are the slow tier', async () => {
    const { clock, channel, invalidated, clean } = await bound()
    clean()
    channel.emit({ kind: 'issue', ref: 'issue_12' })
    clock.advance(250)
    expect(invalidated()).toContain('needs')
    expect(invalidated()).not.toContain('kpis')
    clock.advance(1_750)
    expect(invalidated()).toContain('kpis')
  })

  test('a root name, a list of roots and "none" map as written', async () => {
    const w = await bound({
      map: (c) => (c?.kind === 'a' ? 'needs' : c?.kind === 'b' ? ['flow', 'chain'] : 'none'),
    })
    expect(w.hits({ kind: 'a', ref: null })).toEqual(['needs'])
    expect(w.hits({ kind: 'b', ref: null }).sort()).toEqual(['chain', 'flow'])
    expect(w.hits({ kind: 'c', ref: null })).toEqual([])
  })
})

// ---- ported debounce suite, on the tiers -------------------------------------------------------

describe('debounce: the list tier is 250 ms with a 1 s ceiling', () => {
  const stream = async () => {
    const b = await bound({ aggregates: [] })
    const flushes = spyOn(b.client, 'invalidateQueries')
    flushes.mockClear()
    return { ...b, flushes }
  }

  test('a burst of changes invalidates once, after the last one', async () => {
    const { clock, channel, flushes } = await stream()
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(200)
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(200)
    expect(flushes).toHaveBeenCalledTimes(0)
    clock.advance(50)
    expect(flushes).toHaveBeenCalledTimes(1)
    clock.advance(1_000)
    expect(flushes).toHaveBeenCalledTimes(1)
  })

  test('a later change starts a new run; stopping drops the pending one', async () => {
    const { clock, channel, flushes } = await stream()
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(250)
    channel.emit({ kind: 'issue', ref: null })
    stops.pop()?.()
    clock.advance(1_000)
    expect(flushes).toHaveBeenCalledTimes(1)
  })

  test('L1: a steady stream still refetches every ceiling (1 s) and cannot starve it', async () => {
    const { clock, channel, flushes } = await stream()
    for (let i = 0; i < 9; i++) {
      channel.emit({ kind: 'issue', ref: null })
      clock.advance(100)
    }
    expect(flushes).toHaveBeenCalledTimes(0)
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(100)
    expect(flushes).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 10; i++) {
      channel.emit({ kind: 'issue', ref: null })
      clock.advance(100)
    }
    expect(flushes).toHaveBeenCalledTimes(2)
  })

  test('a burst that pauses runs once, on the trailing edge, and the ceiling does not fire again', async () => {
    const { clock, channel, flushes } = await stream()
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(100)
    channel.emit({ kind: 'issue', ref: null })
    clock.advance(250)
    expect(flushes).toHaveBeenCalledTimes(1)
    clock.advance(5_000)
    expect(flushes).toHaveBeenCalledTimes(1)
  })

  test('the aggregate tier waits 2 s and has a 10 s ceiling', async () => {
    const b = await bound()
    const flushes = spyOn(b.client, 'invalidateQueries')
    flushes.mockClear()
    for (let i = 0; i < 100; i++) {
      b.channel.emit({ kind: 'issue', ref: null })
      b.clock.advance(100)
    }
    // 10 s of a steady stream: ten list flushes and the aggregate ceiling, none starved
    expect(flushes.mock.calls.length).toBeGreaterThanOrEqual(11)
    expect(b.invalidated()).toContain('kpis')
  })
})

// ---- L2: unparseable frames, beats -------------------------------------------------------------

function pipe() {
  const queue: Wire[] = []
  let wake: (() => void) | undefined
  const transport: Transport = async function* ({ signal }) {
    for (;;) {
      while (queue.length === 0) {
        await new Promise<void>((r) => {
          wake = r
          signal.addEventListener('abort', () => r(), { once: true })
        })
        if (signal.aborted) return
      }
      yield queue.shift()!
    }
  }
  return {
    transport,
    push(event: string, data: string, id?: string) {
      queue.push(
        id === undefined ? { kind: 'frame', event, data } : { kind: 'frame', event, data, id },
      )
      wake?.()
    },
  }
}

describe('L2: unparseable frames and beats', () => {
  const schema = {
    '~standard': {
      validate: (v: unknown) => {
        const data = (v as { data?: unknown }).data
        return typeof data === 'object' && data !== null && 'kind' in data
          ? { value: data as Change }
          : { issues: [{ message: 'not a change' }] }
      },
    },
  }

  async function wired() {
    const clock = fakeScheduler()
    const wire = pipe()
    const channel = createChannel<Change>({
      transport: wire.transport,
      greeting: 'hello',
      beats: ['heartbeat'],
      schema,
      scheduler: clock.scheduler,
    })
    const w = await world()
    const map = spyOn({ map: (c: Change): Affects<Root> => affected(c) }, 'map')
    stops.push(
      bindInvalidation<Change, Root>(w.client, channel, {
        roots: ROOTS,
        aggregates: AGGREGATES,
        greeting: 'hello',
        map,
        scheduler: clock.scheduler,
      }).start(),
    )
    wire.push('hello', '{}')
    await settle()
    w.clean()
    return { ...w, clock, wire, map }
  }

  test('an unparseable frame invalidates all pushed queries, never nothing', async () => {
    const { wire, clock, invalidated, map } = await wired()
    wire.push('issue', 'not json')
    await settle()
    clock.advance(10_000)
    expect(invalidated().sort()).toEqual([...NAMES].sort())
    expect(map).not.toHaveBeenCalled()
  })

  test('a beat event never reaches map and invalidates nothing', async () => {
    const { wire, clock, invalidated, map } = await wired()
    wire.push('heartbeat', '{"kind":"issue"}')
    await settle()
    clock.advance(10_000)
    expect(map).not.toHaveBeenCalled()
    expect(invalidated()).toEqual([])
  })

  test('the greeting frame is a connection signal, not a change', async () => {
    const { map } = await wired()
    expect(map).not.toHaveBeenCalled()
  })

  test('a frame map throws on invalidates all pushed queries', async () => {
    const w = await bound({
      map: () => {
        throw new Error('boom')
      },
    })
    const err = spyOn(console, 'error').mockImplementation(() => {})
    expect(w.hits({ kind: 'issue', ref: null }).sort()).toEqual([...NAMES].sort())
    err.mockRestore()
  })
})

// ---- L2b: unreadable frames are limited --------------------------------------------------------

describe('L2b: frames that cannot be read refetch everything once a minute at most', () => {
  /** A bound world whose `map` throws on a `null` frame. */
  async function limited() {
    const w = await bound({
      aggregates: [],
      map: (c) => {
        if (c === null) throw new Error('boom')
        return 'all'
      },
    })
    const spy = spyOn(w.client, 'invalidateQueries')
    spy.mockClear()
    return { ...w, spy }
  }

  /** A frame every 5 s for three minutes, then two quiet minutes. */
  async function storm(send: () => unknown, clock: ReturnType<typeof fakeScheduler>) {
    for (let i = 0; i < 36; i++) {
      await send()
      clock.advance(5_000)
    }
    clock.advance(120_000)
  }

  async function unparseable(unreadableEveryMs?: number) {
    const clock = fakeScheduler()
    const wire = pipe()
    const channel = createChannel<Change>({
      transport: wire.transport,
      schema: { '~standard': { validate: () => ({ issues: [{ message: 'no' }] }) } },
      // The channel's own watchdog runs on its own clock, which never advances.
      scheduler: fakeScheduler().scheduler,
    })
    const w = await world()
    const spy = spyOn(w.client, 'invalidateQueries')
    stops.push(
      bindInvalidation<Change, Root>(w.client, channel, {
        roots: ROOTS,
        map: () => 'none',
        scheduler: clock.scheduler,
        ...(unreadableEveryMs === undefined ? {} : { unreadableEveryMs }),
      }).start(),
    )
    const send = async () => {
      wire.push('issue', 'not json')
      await settle()
    }
    return { ...w, clock, spy, send }
  }

  test('an unparseable frame every 5 s: at once, then once a minute, the last one followed', async () => {
    const w = await unparseable()
    await w.send()
    w.clock.advance(250)
    w.clock.advance(120_000)
    w.spy.mockClear()
    w.clean()
    await w.send()
    w.clock.advance(250)
    expect(w.invalidated().sort()).toEqual([...NAMES].sort()) // the first, at once
    w.clock.advance(4_750)
    for (let i = 1; i < 36; i++) {
      await w.send()
      w.clock.advance(i === 35 ? 250 : 5_000)
    }
    expect(w.spy.mock.calls.length).toBe(3)
    w.clean()
    w.clock.advance(10_000)
    expect(w.spy.mock.calls.length).toBe(4)
    expect(w.invalidated().sort()).toEqual([...NAMES].sort())
  })

  test('unreadableEveryMs 0 invalidates at every frame', async () => {
    const w = await unparseable(0)
    await w.send() // the first frame also turns the stream live, which joins the boot requests
    w.clock.advance(10_000)
    w.spy.mockClear()
    await storm(w.send, w.clock)
    expect(w.spy.mock.calls.length).toBe(36)
  })

  test('a throwing map is limited the same way', async () => {
    const err = spyOn(console, 'error').mockImplementation(() => {})
    const w = await limited()
    await storm(() => w.channel.emit(null), w.clock)
    expect(w.spy.mock.calls.length).toBe(4)
    err.mockRestore()
  })

  test("a gap and an 'all' from map are not limited", async () => {
    const err = spyOn(console, 'error').mockImplementation(() => {})
    const w = await limited()
    w.channel.emit(null)
    w.clock.advance(1_000)
    w.spy.mockClear()
    w.channel.reset('gap')
    w.clock.advance(1_000)
    expect(w.spy.mock.calls.length).toBe(1)
    w.channel.emit({ kind: 'issue', ref: null })
    w.clock.advance(1_000)
    expect(w.spy.mock.calls.length).toBe(2)
    err.mockRestore()
  })

  test('after stop no timer runs', async () => {
    const err = spyOn(console, 'error').mockImplementation(() => {})
    const w = await limited()
    w.channel.emit(null)
    w.channel.emit(null)
    for (const stop of stops.splice(0)) stop()
    expect(w.clock.pending()).toBe(0)
    err.mockRestore()
  })
})

// ---- L3: greeting and gaps ---------------------------------------------------------------------

describe('L3: the first greeting joins boot, a later one is a gap', () => {
  test('the first live joins in-flight boot fetches (cancelRefetch false)', async () => {
    const w = await world()
    const channel = fakeChannel<Change | null>()
    const spy = spyOn(w.client, 'invalidateQueries')
    stops.push(
      bindInvalidation<Change | null, Root>(w.client, channel, {
        roots: ROOTS,
        map: () => 'all',
        scheduler: fakeScheduler().scheduler,
      }).start(),
    )
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0]?.[1]).toEqual({ cancelRefetch: false })
  })

  test('a second greeting applies onGap, default all', async () => {
    const { channel, clock, invalidated, clean } = await bound()
    clean()
    channel.drop()
    channel.setStatus('live')
    clock.advance(10_000)
    expect(invalidated().sort()).toEqual([...NAMES].sort())
  })

  test('onGap can be a predicate that spares a root', async () => {
    const { channel, clock, invalidated, clean } = await bound({
      onGap: (key) => key[0] !== 'needs',
    })
    clean()
    channel.drop()
    channel.setStatus('live')
    clock.advance(10_000)
    expect(invalidated()).not.toContain('needs')
    expect(invalidated()).toContain('flow')
  })

  test('a 410 or a cursorless reconnect (a reset) applies onGap too', async () => {
    const { channel, clock, invalidated, clean } = await bound({ onGap: 'flow' })
    clean()
    channel.reset('expired')
    clock.advance(10_000)
    expect(invalidated()).toEqual(['flow'])
    clean()
    channel.reset('gap')
    clock.advance(10_000)
    expect(invalidated()).toEqual(['flow'])
  })

  test('a reset and the greeting that follows coalesce into one flush', async () => {
    const b = await bound({ aggregates: [] })
    const spy = spyOn(b.client, 'invalidateQueries')
    spy.mockClear()
    b.channel.drop()
    b.channel.reset('expired')
    b.channel.setStatus('live')
    b.clock.advance(10_000)
    expect(spy).toHaveBeenCalledTimes(1)
  })
})

// ---- lifecycle and dev errors ------------------------------------------------------------------

describe('start, stop and roots', () => {
  test('start() twice leaves one subscription; the returned stop removes it', async () => {
    const w = await world()
    const channel = fakeChannel<Change | null>()
    let subscriptions = 0
    let open = 0
    const subscribe = channel.subscribe.bind(channel)
    channel.subscribe = (on) => {
      subscriptions++
      open++
      const off = subscribe(on)
      return () => {
        open--
        off()
      }
    }
    const live = bindInvalidation<Change | null, Root>(w.client, channel, {
      roots: ROOTS,
      map: () => 'all',
      scheduler: fakeScheduler().scheduler,
    })
    const stop = live.start()
    expect(live.start()).toBe(stop)
    expect(subscriptions).toBe(1)
    expect(open).toBe(1)
    stop()
    expect(open).toBe(0)
    const again = live.start()
    expect(subscriptions).toBe(2)
    again()
  })

  test('nothing is pending after stop', async () => {
    const w = await world()
    const clock = fakeScheduler()
    const channel = fakeChannel<Change | null>()
    const stop = bindInvalidation<Change | null, Root>(w.client, channel, {
      roots: ROOTS,
      aggregates: AGGREGATES,
      map: () => 'all',
      scheduler: clock.scheduler,
    }).start()
    channel.emit({ kind: 'issue', ref: null })
    stop()
    expect(clock.pending()).toBe(0)
  })

  test('one channel per QueryClient', async () => {
    const w = await world()
    const options = {
      roots: ROOTS,
      map: () => 'all' as const,
      scheduler: fakeScheduler().scheduler,
    }
    stops.push(bindInvalidation<Change | null, Root>(w.client, fakeChannel(), options).start())
    expect(() =>
      bindInvalidation<Change | null, Root>(w.client, fakeChannel(), options).start(),
    ).toThrow(/already has a bound channel/)
  })

  test('a pushed query outside roots is a dev error', async () => {
    const w = await world({ stray: ['stray'] })
    const bind = (client: QueryClient) =>
      bindInvalidation<Change | null, Root>(client, fakeChannel(), {
        roots: ROOTS,
        map: () => 'all',
        scheduler: fakeScheduler().scheduler,
      })
    expect(() => bind(w.client).start()).toThrow(/outside `roots`/)

    const late = await world({})
    stops.push(bind(late.client).start())
    const err = spyOn(console, 'error').mockImplementation(() => {})
    await late.client.fetchQuery(
      liveQuery(queryOptions({ queryKey: ['stray'], queryFn: () => 1 }), {
        class: 'pushed',
        fallback: 1,
        safety: 2,
      }),
    )
    expect(err).toHaveBeenCalledTimes(1)
    err.mockRestore()
  })

  test('a live stream moves pushed queries to their safety poll; stop releases it', async () => {
    const w = await world()
    const channel = fakeChannel<Change | null>()
    const stop = bindInvalidation<Change | null, Root>(w.client, channel, {
      roots: ROOTS,
      map: () => 'all',
      scheduler: fakeScheduler().scheduler,
    }).start()
    const live = await import('./live-query-runtime')
    const query = w.client.getQueryCache().find({ queryKey: ['needs'] })!
    expect(live.isStreamLive(query)).toBe(true)
    stop()
    expect(live.isStreamLive(query)).toBe(false)
  })

  test('a pushed query with safety false issues no timed request while the stream is live', async () => {
    const client = createQueryClient()
    const options = liveQuery(queryOptions({ queryKey: ['needs'], queryFn: () => 'needs' }), {
      class: 'pushed',
      fallback: 15_000,
      safety: false,
    })
    await client.fetchQuery(options)
    const channel = fakeChannel<Change | null>()
    stops.push(
      bindInvalidation<Change | null, Root>(client, channel, {
        roots: ROOTS,
        map: () => 'all',
        scheduler: fakeScheduler().scheduler,
      }).start(),
    )
    const query = client.getQueryCache().find({ queryKey: ['needs'] })!
    const { refetchInterval, staleTime } = options as unknown as {
      refetchInterval: (query: unknown) => number | false
      staleTime: (query: unknown) => number
    }
    expect(staleTime(query)).toBe(15_000)
    expect(refetchInterval(query)).toBe(false)
    channel.setStatus('unauthorized')
    expect(refetchInterval(query)).toBe(15_000)
  })

  test('a pushed query whose cadence returns false is never timed and still invalidated', async () => {
    const client = createQueryClient()
    const options = liveQuery(queryOptions({ queryKey: ['needs'], queryFn: () => 'needs' }), {
      class: 'pushed',
      fallback: () => false,
      safety: () => false,
    })
    await client.fetchQuery(options)
    const clock = fakeScheduler()
    const channel = fakeChannel<Change | null>()
    stops.push(
      bindInvalidation<Change | null, Root>(client, channel, {
        roots: ROOTS,
        map: () => 'all',
        scheduler: clock.scheduler,
      }).start(),
    )
    const query = client.getQueryCache().find({ queryKey: ['needs'] })!
    const { refetchInterval, staleTime } = options as unknown as {
      refetchInterval: (query: unknown) => number | false
      staleTime: (query: unknown) => number
    }
    expect(staleTime(query)).toBe(30_000)
    expect(refetchInterval(query)).toBe(false)
    channel.setStatus('retrying')
    expect(refetchInterval(query)).toBe(false)
    client.setQueryData(['needs'], 'needs')
    channel.emit(null)
    clock.advance(10_000)
    expect(client.getQueryState(['needs'])?.isInvalidated).toBe(true)
  })

  test('start feeds the channel to useConnection; stop returns the stream to none', async () => {
    const w = await world()
    const channel = fakeChannel<Change | null>()
    const store = connectionStoreOf(w.client)
    expect(store.getSnapshot().stream).toBe('none')
    const stop = bindInvalidation<Change | null, Root>(w.client, channel, {
      roots: ROOTS,
      map: () => 'all',
      scheduler: fakeScheduler().scheduler,
    }).start()
    expect(store.getSnapshot().stream).toBe('live')
    expect(store.getSnapshot().state).toBe('live')
    channel.setStatus('unauthorized')
    expect(store.getSnapshot().stream).toBe('unauthorized')
    stop()
    expect(store.getSnapshot().stream).toBe('none')
    expect(store.getSnapshot().state).toBe('polling')
  })

  test('patch runs for a valid frame before map', async () => {
    const order: string[] = []
    const w = await bound({
      patch: () => void order.push('patch'),
      map: () => {
        order.push('map')
        return 'none'
      },
    })
    w.hits({ kind: 'job', ref: null })
    expect(order).toEqual(['patch', 'map'])
  })
})

// ---- a slow fetch and a pending write ----------------------------------------------------------

describe('a flush and a fetch that is still running', () => {
  /** One observed pushed query on a fake clock: each fetch answers `ms` later with what the server held when it started. */
  async function slow(ms = 700) {
    const client = createQueryClient()
    const clock = fakeScheduler()
    const channel = fakeChannel<Change | null>()
    let server = 0
    let fetches = 0
    const options = liveQuery(
      queryOptions({
        queryKey: ['needs'],
        queryFn: () => {
          fetches++
          const value = server
          return new Promise<number>((resolve) => clock.scheduler.set(() => resolve(value), ms))
        },
      }),
      { class: 'pushed', fallback: () => false, safety: false },
    )
    client.setQueryData(['needs'], 0)
    stops.push(
      bindInvalidation<Change | null, Root>(client, channel, {
        roots: ROOTS,
        map: () => 'all',
        scheduler: clock.scheduler,
      }).start(),
    )
    await settle()
    stops.push(new QueryObserver(client, options).subscribe(() => {}))
    const run = async (time: number) => {
      for (let t = 0; t < time; t += 50) {
        clock.advance(50)
        await settle()
      }
    }
    await run(ms)
    fetches = 0
    const change = () => {
      server++
      channel.emit({ kind: 'issue', ref: null })
    }
    const data = () => client.getQueryData<number>(['needs'])
    return { client, change, data, run, fetches: () => fetches }
  }

  test('frames faster than the fetch still deliver data', async () => {
    const { change, data, run } = await slow()
    for (let i = 0; i < 10; i++) {
      change()
      await run(300)
    }
    expect(data()).toBeGreaterThanOrEqual(5)
  })

  test('a change during the last fetch is fetched after it', async () => {
    const { change, data, run, fetches } = await slow()
    change()
    await run(300)
    change()
    await run(3_000)
    expect(data()).toBe(2)
    expect(fetches()).toBe(2)
  })

  test('optimistic() cancels the awaited fetch: no refetch until the mutation settles', async () => {
    const { client, change, data, run, fetches } = await slow()
    change()
    await run(300)
    change()
    await run(300) // the second flush now waits on the running fetch
    const gate = Promise.withResolvers<void>()
    const done = mutate(client, () => gate.promise, 42)
    await run(3_000)
    expect(fetches()).toBe(1)
    expect(data()).toBe(42)
    expect(client.getQueryState(['needs'])?.isInvalidated).toBe(false)
    gate.resolve()
    await run(1_000)
    await done
    expect(fetches()).toBe(2)
    expect(data()).toBe(2)
  })

  test("an app's own cancel of the awaited fetch leaves it stale and unfetched", async () => {
    const { client, change, run, fetches } = await slow()
    change()
    await run(300)
    change()
    await run(300)
    await client.cancelQueries({ queryKey: ['needs'] })
    await run(2_000)
    expect(fetches()).toBe(1)
    expect(client.getQueryState(['needs'])?.isInvalidated).toBe(true)
  })

  test('a frame during a pending optimistic mutation does not undo its write', async () => {
    const { client, change, data, run, fetches } = await slow()
    const gate = Promise.withResolvers<void>()
    const done = mutate(client, () => gate.promise, 42)
    await settle()
    change()
    await run(2_000)
    expect(fetches()).toBe(0)
    expect(data()).toBe(42)
    expect(client.getQueryState(['needs'])?.isInvalidated).toBe(false)
    gate.resolve()
    await run(1_000)
    await done
    expect(data()).toBe(1)
  })

  test('a frame that flushes while the settle refetch runs is fetched again after it', async () => {
    const { client, change, data, run, fetches } = await slow()
    const gate = Promise.withResolvers<void>()
    const done = mutate(client, () => gate.promise, 42)
    await settle()
    gate.resolve()
    await run(50) // the settle's refetch is in flight; it reads the server as it stood
    change()
    await run(3_000) // the flush lands before that refetch answers
    await done
    expect(fetches()).toBe(2)
    expect(data()).toBe(1)
    expect(client.getQueryState(['needs'])?.isInvalidated).toBe(false)
  })

  test('a frame for another record still refetches while a mutation is pending', async () => {
    const { client, change, run, fetches } = await slow()
    await client.fetchQuery(
      liveQuery(queryOptions({ queryKey: ['needs', 2], queryFn: () => 0 }), 'standard'),
    )
    const gate = Promise.withResolvers<void>()
    const done = mutate(client, () => gate.promise, 42, ['needs', 2])
    await settle()
    change()
    await run(1_000)
    expect(fetches()).toBe(1)
    gate.resolve()
    await done
  })
})

// ---- a hidden tab ------------------------------------------------------------------------------

describe('a hidden tab', () => {
  /** Two observed pushed queries, one per tier, on a fake clock; each fetch takes `ms`. */
  async function tab(ms = 100) {
    const client = createQueryClient()
    client.mount()
    const clock = fakeScheduler()
    const channel = fakeChannel<Change | null>()
    const fetches = { needs: 0, kpis: 0 }
    let server = 0
    stops.push(
      bindInvalidation<Change | null, Root>(client, channel, {
        roots: ROOTS,
        aggregates: AGGREGATES,
        patch: (c) => {
          if (c?.kind === 'patch') client.setQueryData(['needs'], -1)
        },
        map: (c) => (c?.kind === 'patch' ? 'none' : 'all'),
        scheduler: clock.scheduler,
      }).start(),
      () => client.unmount(),
    )
    for (const root of ['needs', 'kpis'] as const) {
      const options = liveQuery(
        queryOptions({
          queryKey: [root],
          queryFn: () => {
            fetches[root]++
            const value = server
            return new Promise<number>((resolve) => clock.scheduler.set(() => resolve(value), ms))
          },
        }),
        { class: 'pushed', fallback: () => false, safety: false },
      )
      stops.push(new QueryObserver(client, options).subscribe(() => {}))
    }
    const run = async (time: number) => {
      for (let t = 0; t < time; t += 50) {
        clock.advance(50)
        await settle()
      }
    }
    await run(ms)
    const reset = () => Object.assign(fetches, { needs: 0, kpis: 0 })
    reset()
    const change = (kind = 'issue') => {
      server++
      channel.emit({ kind, ref: null })
    }
    const marked = (root: string) => client.getQueryState([root])?.isInvalidated
    const data = () => client.getQueryData<number>(['needs'])
    return { client, channel, fetches, reset, change, run, marked, data }
  }

  test('frames start no fetch; showing the tab starts one per mounted pushed query', async () => {
    const { change, run, fetches, marked, data } = await tab()
    focusManager.setFocused(false)
    for (let i = 0; i < 3; i++) {
      change()
      await run(3_000)
    }
    expect(fetches).toEqual({ needs: 0, kpis: 0 })
    expect([marked('needs'), marked('kpis')]).toEqual([true, true])
    focusManager.setFocused(true)
    await run(5_000)
    expect(fetches).toEqual({ needs: 1, kpis: 1 })
    expect(data()).toBe(3)
    expect([marked('needs'), marked('kpis')]).toEqual([false, false])
  })

  test('a fetch that was running at the first frame is not repeated until the tab shows', async () => {
    const { client, change, run, fetches, reset, marked, data } = await tab(4_000)
    void client.invalidateQueries()
    focusManager.setFocused(false)
    for (let i = 0; i < 3; i++) change()
    await run(3_000) // both tiers flush while the fetches run
    expect(fetches).toEqual({ needs: 1, kpis: 1 })
    await run(6_000)
    expect(fetches).toEqual({ needs: 1, kpis: 1 })
    expect([marked('needs'), marked('kpis')]).toEqual([true, true])
    reset()
    focusManager.setFocused(true)
    await run(10_000)
    expect(fetches).toEqual({ needs: 1, kpis: 1 })
    expect(data()).toBe(3)
  })

  test('a flush still pending when the tab shows does fetch', async () => {
    const { change, run, fetches } = await tab()
    focusManager.setFocused(false)
    change()
    await run(100)
    focusManager.setFocused(true)
    expect(fetches).toEqual({ needs: 0, kpis: 0 })
    await run(3_000)
    expect(fetches).toEqual({ needs: 1, kpis: 1 })
  })

  test('a gap marks every pushed query, and one a patch then writes is still read once', async () => {
    const { channel, change, run, fetches, marked, data } = await tab()
    focusManager.setFocused(false)
    channel.drop()
    channel.setStatus('live')
    await run(3_000)
    expect([marked('needs'), marked('kpis')]).toEqual([true, true])
    change('patch')
    expect(data()).toBe(-1) // the patch still runs for a hidden tab
    expect(marked('needs')).toBe(true)
    await run(3_000)
    expect(fetches).toEqual({ needs: 0, kpis: 0 })
    focusManager.setFocused(true)
    await run(3_000)
    expect(fetches).toEqual({ needs: 1, kpis: 1 })
    expect(data()).toBe(1)
    change('patch') // read since: a patch alone marks nothing
    expect(marked('needs')).toBe(false)
  })

  test('a patch does not mark an entry a pending optimistic mutation holds', async () => {
    const { client, change, run, fetches, marked, data } = await tab()
    focusManager.setFocused(false)
    change()
    await run(500)
    const gate = Promise.withResolvers<void>()
    const done = mutate(client, () => gate.promise, 42)
    await settle()
    change('patch')
    expect(marked('needs')).toBe(false)
    focusManager.setFocused(true)
    await run(500)
    expect(fetches.needs).toBe(0)
    gate.resolve()
    await run(500)
    await done
    expect(fetches.needs).toBe(1)
    expect(data()).toBe(2)
  })
})

function mutate(
  client: QueryClient,
  mutationFn: () => Promise<void>,
  next: number,
  queryKey: QueryKey = ['needs'],
) {
  const options = {
    mutationFn,
    ...optimistic<number, number>({
      key: ['write', ...queryKey],
      targets: [{ queryKey, apply: (_prev, value) => value }],
    }),
  } as MutationOptions<void, Error, number>
  return client.getMutationCache().build(client, options).execute(next)
}
