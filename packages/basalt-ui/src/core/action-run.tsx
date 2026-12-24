/**
 * How an action runs on a door. A door (a menu item, a bulk button, the palette, a chord) calls
 * `run(action, record)`: an action with no `confirm` runs at once; one with it opens the one
 * `ConfirmDialog` first and runs only once the reader presses its answer button. A part that runs
 * actions mounts an `ActionRunScope` (the dialog outlives the menu the action was chosen in) and
 * its doors read `useActionRun()`. The dialog is loaded on the first question, so an app whose
 * actions never ask never loads it.
 */
import { createContext, lazy, Suspense, useCallback, useContext, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { confirmText } from './action'
import type { Action } from './action'
import { lastPageTarget, trackPageTarget } from './live-actions'

const ConfirmDialog = lazy(() =>
  import('../ui/confirm-dialog').then((m) => ({ default: m.ConfirmDialog })),
)

/** Runs `action` on `record`, asking first where it declares `confirm`. */
export type ActionRun = <R>(action: Action<R>, record: R) => void

type Question = {
  /** One per question: a fresh dialog shows no earlier error. */
  key: number
  title: string
  description: string | undefined
  label: string | undefined
  destructive: boolean
  answer: () => void | Promise<void>
  opener: Element | null
}

const TRANSIENT = '[role="menu"], [role="listbox"], [role="dialog"]'

/** The element focus returns to: the one pressed, or where the reader was before a menu or the palette. */
function openerNow(): Element | null {
  const active = document.activeElement
  if (active === null || active === document.body || active.closest(TRANSIENT) !== null)
    return lastPageTarget()
  return active
}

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

const ActionRunContext = createContext<ActionRun>(unscoped)

/** The run function of the nearest `ActionRunScope`; without one, an action with `confirm` is refused. */
export function useActionRun(): ActionRun {
  return useContext(ActionRunContext)
}

/**
 * The run function and the dialog it opens, for a part that needs `run` above its own children
 * (a table binds its chords with it). `dialog` is drawn once, beside the part.
 */
export function useActionRunScope(): { run: ActionRun; dialog: ReactNode } {
  const [question, setQuestion] = useState<Question | null>(null)
  const asked = useRef(0)
  const [open, setOpen] = useState(false)
  const run = useCallback<ActionRun>((action, record) => {
    const confirm = action.confirm
    if (confirm === undefined) {
      void action.run?.(record)
      return
    }
    trackPageTarget()
    asked.current += 1
    setQuestion({
      key: asked.current,
      title: confirmText(confirm.title, record),
      description:
        confirm.description === undefined ? undefined : confirmText(confirm.description, record),
      label: confirm.label === undefined ? undefined : confirmText(confirm.label, record),
      destructive: action.destructive === true,
      answer: () => action.run?.(record),
      opener: openerNow(),
    })
    setOpen(true)
  }, [])
  const dialog =
    question === null ? null : (
      <Suspense fallback={null}>
        <ConfirmDialog
          key={question.key}
          open={open}
          onOpenChange={setOpen}
          title={question.title}
          {...(question.description !== undefined && { description: question.description })}
          {...(question.label !== undefined && { label: question.label })}
          destructive={question.destructive}
          onConfirm={question.answer}
          finalFocus={() =>
            question.opener?.isConnected === true ? (question.opener as HTMLElement) : true
          }
        />
      </Suspense>
    )
  return { run, dialog }
}

/**
 * Gives the doors below it a `run` that asks where an action declares `confirm`. The dialog is
 * drawn here, so it outlives a menu that closes when its item is chosen.
 *
 * @example
 * <ActionRunScope><RowMenu actions={actions} /></ActionRunScope>
 */
export function ActionRunScope({ children }: { children: ReactNode }): ReactElement {
  const { run, dialog } = useActionRunScope()
  return (
    <ActionRunContext value={run}>
      {children}
      {dialog}
    </ActionRunContext>
  )
}

/** Provides an existing scope's `run` to children: for a part that called `useActionRunScope`. */
export function ActionRunProvider({
  run,
  children,
}: {
  run: ActionRun
  children: ReactNode
}): ReactElement {
  return <ActionRunContext value={run}>{children}</ActionRunContext>
}
