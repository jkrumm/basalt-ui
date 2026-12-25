import { describe, expect, test } from 'bun:test'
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
