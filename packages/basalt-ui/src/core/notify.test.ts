import { afterEach, beforeEach, describe, expect, jest, spyOn, test } from 'bun:test'
import { settle } from '../../tests/support/settle'
import { NOTIFY_DEDUP_MS, NOTIFY_QUEUE_CAP, connectNotifyHost, notify, resetNotify } from './notify'
import type { NotifyEntry } from './notify'

function host(): { entries: NotifyEntry[]; closed: string[]; off: () => void } {
  const entries: NotifyEntry[] = []
  const closed: string[] = []
  const off = connectNotifyHost({ add: (e) => entries.push(e), close: (id) => closed.push(id) })
  return { entries, closed, off }
}

beforeEach(resetNotify)
afterEach(() => {
  resetNotify()
  jest.useRealTimers()
})

describe('intent to priority', () => {
  test('error is persistent and urgent; the others close after 5 s', () => {
    const h = host()
    notify('error', { message: 'a' })
    notify('success', { message: 'b' })
    notify('info', { message: 'c' })
    notify('warning', { message: 'd' })
    expect(h.entries.map((e) => [e.kind, e.timeout, e.priority])).toEqual([
      ['error', 0, 'high'],
      ['success', 5000, 'low'],
      ['info', 5000, 'low'],
      ['warning', 5000, 'low'],
    ])
  })

  test('an explicit autoClose is floored at 5000, kept above it, and false is persistent', () => {
    const h = host()
    notify('info', { message: 'a', autoClose: 2000 })
    notify('info', { message: 'b', autoClose: 9000 })
    notify('info', { message: 'c', autoClose: false })
    notify('error', { message: 'd', autoClose: 1000 })
    expect(h.entries.map((e) => e.timeout)).toEqual([5000, 9000, 0, 5000])
  })
})

describe('dedup', () => {
  test('an identical payload within 1,500 ms shows one toast and returns its id', () => {
    jest.useFakeTimers()
    const h = host()
    const first = notify('error', { message: 'Upload failed' })
    jest.setSystemTime(Date.now() + NOTIFY_DEDUP_MS - 1)
    expect(notify('error', { message: 'Upload failed' })).toBe(first)
    expect(h.entries).toHaveLength(1)
    jest.setSystemTime(Date.now() + 2)
    expect(notify('error', { message: 'Upload failed' })).not.toBe(first)
    expect(h.entries).toHaveLength(2)
  })

  test('two undoable notifications with the same text each keep their own revert', () => {
    const h = host()
    const calls: string[] = []
    const a = notify('success', {
      message: 'Deleted',
      undo: { revert: () => void calls.push('a') },
    })
    const b = notify('success', {
      message: 'Deleted',
      undo: { revert: () => void calls.push('b') },
    })
    expect(b).not.toBe(a)
    expect(h.entries).toHaveLength(2)
    notify.undo(b)
    expect(calls).toEqual(['b'])
  })

  test('details reach the entry, blanks are dropped, and a different list is no duplicate', () => {
    const h = host()
    notify('error', { message: 'a', details: ['tv.off: ok', '', 'soundbar.off: failed'] })
    notify('error', { message: 'a', details: ['tv.off: ok'] })
    notify('error', { message: 'b', details: ['  '] })
    expect(h.entries.map((e) => e.details)).toEqual([
      ['tv.off: ok', 'soundbar.off: failed'],
      ['tv.off: ok'],
      undefined,
    ])
    expect(h.entries[1]?.timeout).toBe(0)
  })

  test('a different kind or message is not a duplicate', () => {
    const h = host()
    notify('error', { message: 'a' })
    notify('info', { message: 'a' })
    notify('error', { message: 'b' })
    expect(h.entries).toHaveLength(3)
  })
})

describe('queue (S5)', () => {
  test('notifications sent before the host mounts are delivered in order after it', () => {
    notify('success', { message: 'one' })
    notify('error', { message: 'two' })
    const h = host()
    expect(h.entries.map((e) => e.message)).toEqual(['one', 'two'])
    notify('info', { message: 'three' })
    expect(h.entries.map((e) => e.message)).toEqual(['one', 'two', 'three'])
  })

  test('the queue never exceeds 50 and drops the oldest', () => {
    for (let i = 0; i < NOTIFY_QUEUE_CAP + 10; i += 1) notify('info', { message: `m${i}` })
    const h = host()
    expect(h.entries).toHaveLength(NOTIFY_QUEUE_CAP)
    expect(h.entries[0]?.message).toBe('m10')
    expect(h.entries.at(-1)?.message).toBe(`m${NOTIFY_QUEUE_CAP + 9}`)
  })

  test('a disconnected host queues again', () => {
    const h = host()
    h.off()
    notify('info', { message: 'late' })
    expect(h.entries).toHaveLength(0)
    expect(host().entries.map((e) => e.message)).toEqual(['late'])
  })
})

describe('action', () => {
  test('the entry carries the label and a run that fires once', () => {
    const h = host()
    let runs = 0
    notify('info', { message: 'Set', action: { label: 'Always', run: () => void (runs += 1) } })
    const action = h.entries[0]?.action
    expect(action?.label).toBe('Always')
    action?.run()
    action?.run()
    expect(runs).toBe(1)
  })

  test('a payload without an action has no action field, and the undo path is untouched', () => {
    const h = host()
    notify('info', { message: 'Plain' })
    expect(h.entries[0]).not.toHaveProperty('action')
  })

  test('two actionable notifications with the same text each keep their own run', () => {
    const h = host()
    const calls: string[] = []
    notify('info', { message: 'Set', action: { label: 'Always', run: () => void calls.push('a') } })
    notify('info', { message: 'Set', action: { label: 'Always', run: () => void calls.push('b') } })
    expect(h.entries).toHaveLength(2)
    h.entries[1]?.action?.run()
    expect(calls).toEqual(['b'])
  })
})

describe('action dedup', () => {
  test('an actionable payload and an identical plain one within the window show two toasts', () => {
    const h = host()
    notify('error', { message: 'Set', action: { label: 'Always', run: () => {} } })
    notify('error', { message: 'Set' })
    expect(h.entries).toHaveLength(2)
    expect(h.entries[1]).not.toHaveProperty('action')
  })
})

describe('undo', () => {
  test('revert runs exactly once across the toast action and notify.undo', () => {
    const h = host()
    let runs = 0
    const id = notify('success', { message: 'Deleted', undo: { revert: () => void (runs += 1) } })
    const entry = h.entries[0]
    expect(entry?.undo?.windowMs).toBe(8000)
    entry?.undo?.revert()
    expect(notify.undo(id)).toBe(false)
    entry?.undo?.revert()
    expect(runs).toBe(1)
  })

  test('notify.undo reverts once and closes the toast', () => {
    const h = host()
    let runs = 0
    const id = notify('success', { message: 'Moved', undo: { revert: () => void (runs += 1) } })
    expect(notify.undo(id)).toBe(true)
    expect(notify.undo(id)).toBe(false)
    expect(runs).toBe(1)
    expect(h.closed).toEqual([id])
  })

  test('notify.undo on a notification still queued reverts it and never shows it', () => {
    let runs = 0
    const id = notify('info', { message: 'x', undo: { revert: () => void (runs += 1) } })
    expect(notify.undo(id)).toBe(true)
    expect(runs).toBe(1)
    expect(host().entries).toHaveLength(0)
  })

  test('a notification without undo has nothing to revert', () => {
    const id = notify('info', { message: 'x' })
    expect(notify.undo(id)).toBe(false)
  })
})

describe('onShow', () => {
  test('runs as each notification of the kind is delivered, queued ones included', () => {
    const seen: string[] = []
    notify.onShow('error', (p) => seen.push(p.message))
    notify('error', { message: 'early' })
    expect(seen).toEqual([])
    host()
    notify('error', { message: 'late' })
    notify('info', { message: 'other' })
    expect(seen).toEqual(['early', 'late'])
  })
})

describe('key', () => {
  test('a re-emit with the same key keeps the id and closes nothing', () => {
    const h = host()
    const first = notify('error', { message: 'Sync failed', key: 'sync' })
    const second = notify('error', { message: 'Sync failed: offline', key: 'sync' })
    expect(second).toBe(first)
    expect(h.closed).toEqual([])
    expect(h.entries.map((e) => e.message)).toEqual(['Sync failed', 'Sync failed: offline'])
  })

  test('the earlier text shows again after an update inside the dedup window', () => {
    const h = host()
    notify('info', { message: 'a', key: 'k' })
    notify('info', { message: 'b', key: 'k' })
    notify('info', { message: 'a', key: 'k' })
    expect(h.entries.map((e) => e.message)).toEqual(['a', 'b', 'a'])
  })

  test('an update without undo drops the earlier revert', () => {
    let runs = 0
    host()
    const id = notify('info', {
      message: 'Sending',
      key: 'send',
      undo: { revert: () => void (runs += 1) },
    })
    notify('success', { message: 'Sent', key: 'send' })
    expect(notify.undo(id)).toBe(false)
    expect(runs).toBe(0)
  })

  test('a revert that reports under the same key is shown after the close', () => {
    const log: string[] = []
    connectNotifyHost({
      add: (e) => log.push(e.message),
      close: () => log.push('close'),
    })
    const id = notify('info', {
      message: 'Sending',
      key: 'send',
      undo: { revert: () => void notify('info', { message: 'Cancelled', key: 'send' }) },
    })
    notify.undo(id)
    expect(log).toEqual(['Sending', 'close', 'Cancelled'])
  })

  test('different keys, or no key, stack', () => {
    const h = host()
    notify('error', { message: 'a', key: 'one' })
    notify('error', { message: 'b', key: 'two' })
    notify('error', { message: 'c' })
    expect(h.closed).toEqual([])
    expect(h.entries).toHaveLength(3)
  })

  test('a keyed re-emit before the host mounts replaces the queued one', () => {
    notify('error', { message: 'old', key: 'sync' })
    notify('error', { message: 'new', key: 'sync' })
    expect(host().entries.map((e) => e.message)).toEqual(['new'])
  })

  test('onShow sees the key, so an inbox keeps one entry per key', () => {
    const seen: (string | undefined)[] = []
    notify.onShow('error', (p) => seen.push(p.key))
    host()
    notify('error', { message: 'a', key: 'sync' })
    notify('error', { message: 'b', key: 'sync' })
    expect(seen).toEqual(['sync', 'sync'])
  })

  test('dismiss closes the shown toast and reports whether one held the key', () => {
    const h = host()
    const id = notify('error', { message: 'Sync failed', key: 'sync' })
    expect(notify.dismiss('sync')).toBe(true)
    expect(h.closed).toEqual([id])
    expect(notify.dismiss('sync')).toBe(false)
    expect(notify.dismiss('never')).toBe(false)
  })

  test('dismiss on a queued notification means it is never shown', () => {
    notify('error', { message: 'x', key: 'sync' })
    expect(notify.dismiss('sync')).toBe(true)
    expect(host().entries).toHaveLength(0)
  })

  test('the same text re-emitted right after a dismiss shows again', () => {
    const h = host()
    notify('error', { message: 'Sync failed', key: 'sync' })
    notify.dismiss('sync')
    notify('error', { message: 'Sync failed', key: 'sync' })
    expect(h.entries).toHaveLength(2)
  })
})

describe('no host', () => {
  test('warns in dev once a notification has waited 3 s with no host', () => {
    jest.useFakeTimers()
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    notify('info', { message: 'x' })
    jest.advanceTimersByTime(2999)
    expect(warn).not.toHaveBeenCalled()
    jest.advanceTimersByTime(2)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  test('does not warn when a host mounts in time', () => {
    jest.useFakeTimers()
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    notify('info', { message: 'x' })
    host()
    jest.advanceTimersByTime(10_000)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('a hook or an undo that would strand something', () => {
  test('a throwing onShow loses no queued toast, and its error is still thrown', () => {
    const later: (() => void)[] = []
    const real = globalThis.queueMicrotask
    notify.onShow('error', () => {
      throw new Error('hook')
    })
    notify('error', { message: 'one' })
    notify('error', { message: 'two' })
    globalThis.queueMicrotask = (fn) => void later.push(fn)
    let shown: unknown[] = []
    try {
      shown = host().entries.map((e) => e.message)
    } finally {
      globalThis.queueMicrotask = real
    }
    expect(shown).toEqual(['one', 'two'])
    expect(later).toHaveLength(2)
    expect(() => later[0]?.()).toThrow('hook')
  })

  test('undo of a queued notification lets go of its payload', async () => {
    const refs = Array.from({ length: 20 }, (_, i) => {
      const payload = { message: `m${i}`, undo: { revert: () => undefined } }
      notify.undo(notify('success', payload))
      return new WeakRef(payload)
    })
    await settle()
    Bun.gc(true)
    expect(refs.filter((ref) => ref.deref() !== undefined).length).toBeLessThan(5)
  })
})
