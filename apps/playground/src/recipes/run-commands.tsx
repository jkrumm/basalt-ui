// A recipe file the playground typecheck compiles; gen-docs appends the region to the RunList doc.
import { createRunQueue, RunButton, RunList } from 'basalt-ui/page'
import type { RunResult, RunTask } from 'basalt-ui/page'
import type { ReactElement } from 'react'

// #region example:run-list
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
          {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
          TV on
        </RunButton>
        <RunButton queue={commands} task={power(room, 'off')}>
          {/* oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue */}
          TV off
        </RunButton>
      </div>
      <RunList queue={commands} lanes={[room]} />
    </div>
  )
}
// #endregion
