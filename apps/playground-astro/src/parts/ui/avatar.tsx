import { Avatar, AvatarStack } from 'basalt-ui/ui/avatar'
import type { ReactElement } from 'react'

export function Demo(): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <Avatar name="Ada Lovelace" />
      <AvatarStack
        label="Assignees"
        people={[
          { name: 'Ada Lovelace' },
          { name: 'Alan Turing' },
          { name: 'Grace Hopper' },
          { name: 'Edsger Dijkstra' },
          { name: 'Barbara Liskov' },
        ]}
        max={4}
      />
    </div>
  )
}
