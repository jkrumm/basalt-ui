---
name: realtime-client
use-when: an app runs its own two-way room client, its state reads as a store and its status feeds ConnectionIndicator
---

basalt ships no two-way socket. Your room client (here `room.ts`) is the one file that constructs the WebSocket: it imports `Transport`, which the data-primitive rule requires, and `sendRoom` writes on the same socket.
The room's state is a store. `roomStatus` is a `ValueHandle`, read with `useControl`.
`ConnectionView` and `ChannelStatus` come from `basalt-ui/data`, so the app builds the view from public types.
`draining`, `locked` and `kicked` have no word in `ChannelStatus`. Each takes the nearest one here.

```tsx
import { type ChannelStatus, type ConnectionView } from 'basalt-ui/data'
import { ConnectionIndicator } from 'basalt-ui/page'
import { useControl, type ValueHandle } from 'basalt-ui'
import { useEffect, useSyncExternalStore } from 'react'
import { channel, joinRoom, type Room, roomStore } from './room'

// The state port: the room's store as a ValueHandle, read with useControl.
const roomStatus: ValueHandle<Room> = {
  useValue: () => useSyncExternalStore(roomStore.subscribe, roomStore.get, () => 'connecting'),
}

// draining, locked and kicked have no word in ChannelStatus: each takes the nearest one.
const streamOf = (room: Room, stream: ChannelStatus): ConnectionView['stream'] =>
  room === 'draining' ? 'retrying' : room === 'locked' || room === 'kicked' ? 'failed' : stream

export function RoomStatus() {
  const room = useControl(roomStatus)
  useEffect(joinRoom, [])
  const { status } = useSyncExternalStore(
    channel.store.subscribe,
    channel.store.getSnapshot,
    channel.store.getServerSnapshot,
  )
  const connection: ConnectionView = {
    state: room === 'live' || room === 'draining' ? 'live' : 'offline',
    stream: streamOf(room, status),
    // The room has no view of the browser's network flag; `state` and `stream` carry the loss.
    online: true,
    reachable: status !== 'failed',
  }
  return <ConnectionIndicator connection={connection} />
}
```
