---
name: realtime-client
use-when: an app runs its own two-way room client, its state reads as a store and its status feeds ConnectionIndicator
---

basalt ships no two-way socket, so the app owns `room.ts`, the one file that constructs the WebSocket. It imports `Transport`, which the data-primitive rule requires, and holds: that transport, yielding each message as a frame; `channel = createChannel({ transport })`; `roomStore` (`subscribe`, `get`, `set`), fed from the frames by `joinRoom()`, which returns its cleanup; and `sendRoom`, which writes on the same socket.
The room's state is a store. `roomStatus` is a `ValueHandle`, read with `useControl`.
`ConnectionView` and `ChannelStatus` come from `basalt-ui/data`, so the app builds the view from public types.
`draining`, `locked` and `kicked` have no word in `ChannelStatus`: `draining` shows as reconnecting, the other two as offline.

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

// `state` outranks `stream` in the indicator, so it is live only while the room and socket both are.
const stateOf = (room: Room, stream: ConnectionView['stream']): ConnectionView['state'] => {
  if (room === 'live' && stream === 'live') return 'live'
  return stream === 'retrying' || stream === 'unauthorized' ? 'polling' : 'offline'
}

export function RoomStatus() {
  const room = useControl(roomStatus)
  useEffect(joinRoom, [])
  const { status } = useSyncExternalStore(
    channel.store.subscribe,
    channel.store.getSnapshot,
    channel.store.getServerSnapshot,
  )
  const connection: ConnectionView = {
    state: stateOf(room, streamOf(room, status)),
    stream: streamOf(room, status),
    // The room has no view of the browser's network flag; `state` and `stream` carry the loss.
    online: true,
    reachable: status !== 'failed',
  }
  return <ConnectionIndicator connection={connection} />
}
```
