---
name: RunList
use when: 'commands started with `RunButton` or a queue need their outcome on the page'
never when: 'the history is data from a server (use `EventList`), or one passing note is enough (use `notify`)'
instead: [EventList, notify]
subpath: basalt-ui/page
peers: []
slots: [run-list]
---

# RunList

The runs of a queue as the reader needs them: what runs and for how long, what waits behind it,
what just finished with its steps, and a failed run with the failing step's text until dismissed.
A polite live list: a change of state is announced, the ticking elapsed time is not, and a
failure is an `alert`, announced at once. Each row carries `data-run` with its phase.

## Signature

```ts
RunList<D = unknown>({ queue, lanes, label, className, }: RunListProps<D>): ReactElement
  queue: RunQueue<D>
  lanes?: readonly string[]  // Only runs that hold one of these lanes; every run when left out
  label?: string  // The list's accessible name
  className?: string  // Layout only (`mt-4`)
```

`RunListProps`, `RunQueue` import from `basalt-ui/page`: `import type { RunListProps, RunQueue } from 'basalt-ui/page'`.

## Example

```tsx
<RunList queue={commands} lanes={['living-room']} />
```

## Example

`apps/playground/src/recipes/run-commands.tsx`

```tsx
/** One queue for the app: a room's server runs one command at a time, so the room is the lane. */
const commands = createRunQueue()

async function send(path: string): Promise<RunResult> {
  const response = await fetch(path, { method: 'POST' })
  return response.ok ? {} : { error: `HTTP ${response.status}` }
}

const power = (room: string, state: 'on' | 'off'): RunTask => ({
  id: `tv-${state}:${room}`,
  label: `TV ${state}`,
  lanes: [room],
  run: () => send(`/api/tv/${room}/${state}`),
})

export function RoomCommands({ room }: { room: string }): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <RunButton queue={commands} task={power(room, 'on')} variant="primary">
          TV on
        </RunButton>
        <RunButton queue={commands} task={power(room, 'off')}>
          TV off
        </RunButton>
      </div>
      <RunList queue={commands} lanes={[room]} />
    </div>
  )
}
```
