// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:realtime-client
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
// #endregion
