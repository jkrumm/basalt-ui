import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { settle } from '../../tests/support/settle'
import { createChannel } from './channel'
import type { Transport, Wire } from './channel-transport'

/** 100 frames, then a connection that stays open; nothing here keeps a frame after handing it out. */
function hundredFrames() {
  const refs: WeakRef<object>[] = []
  const listeners = { first: 0, now: 0 }
  const transport: Transport = ({ signal }) => {
    const add = signal.addEventListener.bind(signal)
    const remove = signal.removeEventListener.bind(signal)
    const live = new Set<unknown>()
    signal.addEventListener = ((type: string, fn: EventListener, o?: AddEventListenerOptions) => {
      if (type === 'abort') live.add(fn)
      listeners.now = live.size
      add(type, fn, o)
    }) as AbortSignal['addEventListener']
    signal.removeEventListener = ((type: string, fn: EventListener) => {
      if (type === 'abort') live.delete(fn)
      listeners.now = live.size
      remove(type, fn)
    }) as AbortSignal['removeEventListener']
    let count = 0
    return {
      [Symbol.asyncIterator]: () => ({
        next(): Promise<IteratorResult<Wire>> {
          if (count === 1) listeners.first = listeners.now
          if (count++ >= 100) return new Promise(() => {})
          const value: Wire = { kind: 'frame', event: 'm', data: `"${'x'.repeat(100)}${count}"` }
          refs.push(new WeakRef(value))
          return Promise.resolve({ done: false, value })
        },
      }),
    }
  }
  return { transport, refs, listeners }
}

describe('createChannel: what a read leaves behind', () => {
  test('a frame it delivered is collectable while the connection is open', async () => {
    const source = hundredFrames()
    let delivered = 0
    const off = createChannel({ transport: source.transport }).subscribe(() => {
      delivered += 1
    })
    while (delivered < 100) await settle()
    await settle()
    Bun.gc(true)
    const held = source.refs.filter((ref) => ref.deref() !== undefined).length
    off()
    expect(held).toBeLessThan(5)
  })

  test('the abort listeners are back to their first count after 100 reads', async () => {
    const source = hundredFrames()
    let delivered = 0
    const off = createChannel({ transport: source.transport }).subscribe(() => {
      delivered += 1
    })
    while (delivered < 100) await settle()
    await settle()
    const { first, now } = source.listeners
    off()
    expect(now).toBe(first)
  })
})

describe('createChannel: a page that goes away', () => {
  /** A clock that never fires: what a frozen page has. */
  const frozen = { set: () => 0, clear: () => {}, now: () => 0 }
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document')
  beforeEach(() => {
    doc.visibilityState = 'visible'
    Object.defineProperty(globalThis, 'document', { configurable: true, value: doc })
  })
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, 'document', original)
    else Reflect.deleteProperty(globalThis, 'document')
  })

  function open() {
    const signals: AbortSignal[] = []
    const transport: Transport = ({ signal }) => {
      signals.push(signal)
      return { [Symbol.asyncIterator]: () => ({ next: () => new Promise(() => {}) }) }
    }
    const channel = createChannel({ transport, scheduler: frozen })
    return { channel, signals, off: channel.subscribe(() => {}) }
  }
  const hide = () => {
    doc.visibilityState = 'hidden'
    doc.dispatchEvent(new Event('visibilitychange'))
  }

  test('pagehide after the last unsubscribe aborts the transport with no timer', () => {
    const { signals, off } = open()
    off()
    expect(signals[0]!.aborted).toBe(false)
    globalThis.dispatchEvent(new Event('pagehide'))
    expect(signals[0]!.aborted).toBe(true)
  })

  test('hiding after the last unsubscribe aborts it', () => {
    const { signals, off } = open()
    off()
    hide()
    expect(signals[0]!.aborted).toBe(true)
  })

  test('an unsubscribe in a hidden page aborts it', async () => {
    const { signals, off } = open()
    hide()
    off()
    await settle()
    expect(signals[0]!.aborted).toBe(true)
  })

  test('a resubscribe in the same task keeps the connection', async () => {
    const { channel, signals, off } = open()
    hide()
    off()
    const again = channel.subscribe(() => {})
    await settle()
    globalThis.dispatchEvent(new Event('pagehide'))
    expect(signals).toHaveLength(1)
    expect(signals[0]!.aborted).toBe(false)
    again()
  })

  test('a stream in use stays open', () => {
    const { signals, off } = open()
    hide()
    globalThis.dispatchEvent(new Event('pagehide'))
    expect(signals[0]!.aborted).toBe(false)
    off()
  })
})

describe('createChannel: the default transport', () => {
  const original = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = original
  })

  test('`credentials` goes to fetch on the connect and on the reconnect', async () => {
    const sent: (RequestCredentials | undefined)[] = []
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      sent.push(init?.credentials)
      // one frame, then the stream ends: the channel reconnects
      return new Response('data: 1\n\n')
    }) as unknown as typeof fetch
    const channel = createChannel({
      url: 'https://api.example.com/events',
      credentials: 'include',
      // every timer but the watchdog is due at once, so the backoff does not wait
      scheduler: {
        set: (fn, ms) => (ms < 45_000 ? setImmediate(fn) : undefined),
        clear: () => {},
        now: () => 0,
      },
    })
    const off = channel.subscribe(() => {})
    while (sent.length < 2) await settle()
    off()
    expect(sent.slice(0, 2)).toEqual(['include', 'include'])
  })
})
