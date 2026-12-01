// src/recipes/room.ts: the room client. It owns the socket and the room's state machine, and it is
// the one file here that constructs a WebSocket: it imports Transport, so the data-primitive rule allows it.
import { createChannel, type Transport } from 'basalt-ui/data'
import type { Wire } from 'basalt-ui'

export type Room = 'connecting' | 'live' | 'draining' | 'locked' | 'kicked'

const listeners = new Set<() => void>()
let room: Room = 'connecting'
export const roomStore = {
  subscribe: (on: () => void) => (listeners.add(on), () => listeners.delete(on)),
  get: (): Room => room,
  set(next: Room) {
    room = next
    for (const on of listeners) on()
  },
}

// The server names the room's next state; a kicked room stays kicked.
const NEXT: Record<string, Room> = {
  joined: 'live',
  draining: 'draining',
  locked: 'locked',
  kicked: 'kicked',
}
const step = (current: Room, event: string): Room =>
  current === 'kicked' ? current : (NEXT[event] ?? current)

let socket: WebSocket | undefined
// Two-way: the send path writes on the socket the transport opened.
export const sendRoom = (event: string, data: unknown): void =>
  socket?.send(JSON.stringify({ event, data }))

const roomTransport = (url: string): Transport =>
  async function* ({ signal }) {
    const ws = (socket = new WebSocket(url))
    const queue: Wire[] = []
    let failure: unknown
    let wake = (): void => {}
    ws.onmessage = ({ data }) => {
      const { event, data: body } = JSON.parse(String(data)) as { event: string; data: unknown }
      queue.push({ kind: 'frame', event, data: JSON.stringify(body) })
      wake()
    }
    ws.onclose = ({ code }) => {
      failure = code === 4401 ? { status: 401 } : new Error('closed')
      wake()
    }
    signal.addEventListener('abort', () => ws.close(), { once: true })
    try {
      for (;;) {
        while (queue.length === 0 && failure === undefined)
          await new Promise<void>((resolve) => (wake = resolve))
        const next = queue.shift()
        if (next === undefined) throw failure
        yield next
      }
    } finally {
      ws.close()
    }
  }

export const channel = createChannel({ transport: roomTransport('wss://<your-host>/rooms/main') })

// Subscribes to the frames for as long as the caller keeps the returned cleanup.
export const joinRoom = (): (() => void) =>
  channel.subscribe((d) => {
    if (d.kind === 'frame' && d.ok) roomStore.set(step(roomStore.get(), d.event))
  })
