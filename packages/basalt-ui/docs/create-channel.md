---
name: createChannel
use when: 'an app reads a server push stream (SSE, a WebSocket behind a `Transport`) and needs resume, a watchdog and a connection status instead of a hand-rolled `EventSource`.'
never when: 'the data is polled (use a query with a cadence), or you need to send over the same socket (a transport is receive-only; keep the send path on the app''s socket).'
instead: [liveQuery]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# createChannel

One receive-only stream of frames: SSE over `fetch` by default, any `Transport` otherwise.
Reconnects with jittered backoff (cap 30 s, reset on the first byte), resumes from the last
frame id (`resume`), replaces a connection that goes silent for 3x `heartbeatMs`, drops repeated
ids (never of the `greeting`, which marks every connection live), and treats 401/403 as
terminal. `subscribe` is refcounted (first opens, last closes after 1 s, at once when the page is hidden
or gets `pagehide`); `frames()` is an
own, pull-based run (an unconsumed frame holds the stream);
`store` is a `useSyncExternalStore` source with a constant server snapshot. Frames that fail
`schema` arrive as `ok: false` on `subscribe`; `frames()` yields valid values only.

## Signature

```ts
createChannel<F = Envelope>(o: ChannelOptions<F>): Channel<F>
  url?: string | (() => string)
  transport?: Transport
  headers?: () => HeadersInit | Promise<HeadersInit>
  resume?: "header" | { param: string; }
  credentials?: RequestCredentials  // Of the default transport's `fetch`; `'include'` sends the cookie to another origin, which must allow it by CORS
  schema?: ChannelSchema<F>
  greeting?: string
  beats?: readonly string[]
  end?: string | ((raw: { event: string; data: string; }) => boolean)
  heartbeatMs?: number
  scheduler?: Scheduler
```

`Transport` import from `basalt-ui/data`: `import type { Transport } from 'basalt-ui/data'`.

`Channel`, `ChannelOptions`, `Envelope`, `Scheduler` import from `basalt-ui`: `import type { Channel, ChannelOptions, Envelope, Scheduler } from 'basalt-ui'`.

## Example

```tsx
const channel = createChannel({ url: '/v1/stream', headers: authHeaders, greeting: 'hello' })
const off = channel.subscribe((d) => d.kind === 'frame' && d.ok && handle(d.value))
```
