/**
 * State cycle 4: the invoices page's live wiring, the way a v3 entry holds it (docs/bind-invalidation.md):
 * one module-level client from `createQueryClient`, one push channel, and the binding
 * `bindInvalidation(queryClient, channel, o)` handed to `BasaltProvider live`. The queries and their
 * freshness classes are in `../../queries/invoices.ts`.
 */
import { bindInvalidation, createChannel, createQueryClient } from 'basalt-ui/data'
import type { Transport, Wire } from 'basalt-ui/data'
import { invoicesApi } from './invoices-api'

const idle = (): void => {}

/** A beat inside the channel's watchdog (3x `heartbeatMs`), so a quiet feed is never read as dead. */
const BEAT_MS = 10_000

/**
 * The stand-in push feed as a `Transport`: the server's changes as frames, a beat every 10 s, and a
 * network failure when the browser goes offline (thrown, so the channel reconnects with backoff).
 * Fixture: a real app passes `url` and gets SSE.
 */
const memoryTransport: Transport = async function* ({ signal }) {
  if (!navigator.onLine) throw new TypeError('Failed to fetch')
  const queue: (Wire | { failure: unknown })[] = []
  let wake = idle
  const push = (item: Wire | { failure: unknown }): void => {
    queue.push(item)
    wake()
  }
  const stop = invoicesApi.subscribe((change) => push({ kind: 'frame', ...change }))
  const beat = setInterval(() => push({ kind: 'beat' }), BEAT_MS)
  const drop = (): void => push({ failure: new TypeError('Failed to fetch') })
  window.addEventListener('offline', drop)
  signal.addEventListener('abort', () => push({ failure: new DOMException('aborted') }), {
    once: true,
  })
  try {
    push({ kind: 'frame', event: 'hello', data: '{}' })
    for (;;) {
      while (queue.length === 0) await new Promise<void>((resolve) => (wake = resolve))
      const item = queue.shift()!
      if ('failure' in item) throw item.failure
      yield item
    }
  } finally {
    stop()
    clearInterval(beat)
    window.removeEventListener('offline', drop)
  }
}

const invoicesChannel = createChannel({
  transport: memoryTransport,
  greeting: 'hello',
  heartbeatMs: BEAT_MS,
})

/** The entry's client (a v3 `main.tsx` line), shared by the page's queries and the binding. */
export const queryClient = createQueryClient()

/** The push binding, at module level as `BasaltProvider live` asks: a stable value. */
export const live = bindInvalidation(queryClient, invoicesChannel, {
  roots: ['invoices'],
  greeting: 'hello',
  map: () => 'invoices',
})
