/**
 * The door side of running an action: the `run` a door calls and the context an `ActionRunScope`
 * (`./action-run`) provides. It holds no dialog, so a part whose closure must stay free of Base UI
 * (a chart card's menu, a card head) reads `useActionRun` from here and asks only where an ancestor
 * mounts a scope.
 */
import { createContext, useContext } from 'react'
import type { Action } from './action'

/** Runs `action` on `record`, asking first where it declares `confirm`. */
export type ActionRun = <R>(action: Action<R>, record: R) => void

/** A door with no scope cannot ask, so it never runs an action that must be asked about. */
const unscoped: ActionRun = (action, record) => {
  if (action.confirm !== undefined) {
    // oxlint-disable-next-line no-console -- a door without a scope is a wiring bug the developer must see
    console.error(
      `Action "${action.id}" has \`confirm\` but no ActionRunScope above its door: not run.`,
    )
    return
  }
  void action.run?.(record)
}

export const ActionRunContext = createContext<ActionRun>(unscoped)

/** The run function of the nearest `ActionRunScope`; without one, an action with `confirm` is refused. */
export function useActionRun(): ActionRun {
  return useContext(ActionRunContext)
}
