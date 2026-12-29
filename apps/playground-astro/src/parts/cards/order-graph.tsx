import { OrderGraph } from 'basalt-ui/cards'
import type { ReactElement } from 'react'
import { TASKS } from '../../../../playground/src/demo/plan-chain'

/** The first eight tasks of the migration plan: every blocker of a listed task is listed too. */
const NODES = TASKS.slice(0, 8)

export function Demo(): ReactElement {
  return (
    <OrderGraph
      label="Order of the migration"
      nodes={NODES}
      getId={(task) => task.id}
      waitsOn={(task) => task.waitsOn}
      step={(task) => ({ name: task.title })}
    />
  )
}
