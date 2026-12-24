/**
 * `useRouteRetry`: the retry of a failed route, for the app's own error screen. The words, the title
 * and the branches on a status stay in that file. No JSX in this folder.
 */
import { useRouter } from '@tanstack/react-router'
import { SHELL_MAIN_ID, focusLost, focusMain } from '../common/focus'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'

/** Error screens on show now, so a retry tells whether one came back. */
let screens = 0

/** Focuses the button in main that reads `label`; false where the new screen has none. */
function focusButton(label: string): boolean {
  const buttons = document.getElementById(SHELL_MAIN_ID)?.querySelectorAll('button') ?? []
  const again = [...buttons].find((button) => button.textContent === label)
  again?.focus({ preventScroll: true })
  return again !== undefined
}

/**
 * The retry of a failed route: runs the loader again, resets the error boundary and keeps the
 * keyboard reader's place, on the shell's main after a success and on the button after a failure.
 *
 * `reset` alone re-renders the boundary over the same failed match, so the router is invalidated
 * first. The retry button goes with the screen and focus falls to `<body>`, also when the retry
 * fails again, since the router mounts a new error screen. Two frames on, the new screen's button of
 * the same label takes it, where the pressed button held focus (WebKit focuses none on a click);
 * else main does, which draws its ring only after a key.
 *
 * @useWhen the app's own route error screen offers "Try again"
 * @neverWhen a query inside a page failed, not its route (`ChartCard` and `EmptyState` take the query's own `refetch`)
 * @instead routerDefaults
 *
 * @example
 * export function RouteError({ reset }: ErrorComponentProps) {
 *   const retry = useRouteRetry(reset)
 *   return <EmptyState cause="Loading failed." action={{ label: 'Try again', onClick: retry }} />
 * }
 */
export function useRouteRetry(reset: () => void): () => Promise<void> {
  const router = useRouter()
  useIsomorphicLayoutEffect(() => {
    screens += 1
    return () => {
      screens -= 1
    }
  }, [])
  return async () => {
    const pressed = document.activeElement
    const label = pressed instanceof HTMLButtonElement ? pressed.textContent : null
    await router.invalidate()
    reset()
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!focusLost()) return
        // A recovered page may have a button of the same label: only an error screen is searched.
        if (label === null || screens === 0 || !focusButton(label)) focusMain()
      }),
    )
  }
}
