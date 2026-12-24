/**
 * `useRouteRetry`: the loader runs again, the boundary resets, and focus lands on the shell's main
 * when the button went with the error screen; a retry that failed again keeps button and focus.
 */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useRouteRetry } from './route-retry'

afterEach(() => {
  cleanup()
  document.getElementById('shell-main')?.remove()
})

const twoFrames = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

/** A route whose loader fails the first `failures` times, under an error screen that retries. */
async function mount(failures: number, loaded = 'Loaded') {
  const main = document.createElement('main')
  main.id = 'shell-main'
  main.tabIndex = -1
  document.body.append(main)
  const seen = { loads: 0, resets: 0 }
  function ErrorScreen({ reset }: ErrorComponentProps): ReactElement {
    const retry = useRouteRetry(() => {
      seen.resets += 1
      reset()
    })
    return (
      <button type="button" onClick={() => void retry()}>
        Try again
      </button>
    )
  }
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: '/',
    loader: () => {
      seen.loads += 1
      if (seen.loads <= failures) throw new Error('boom')
    },
    component: () => (
      <>
        <p>{loaded}</p>
        {loaded === 'Loaded' ? null : <button type="button">Try again</button>}
      </>
    ),
    errorComponent: ErrorScreen,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />, { container: main })
  const button = await screen.findByRole('button', { name: 'Try again' })
  button.focus()
  return { main, seen, button }
}

/** Clicks and lets the hook's two frames pass, with React rendering as it does outside a test. */
async function click(button: HTMLElement): Promise<void> {
  const flags = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean | undefined }
  const before = flags.IS_REACT_ACT_ENVIRONMENT
  flags.IS_REACT_ACT_ENVIRONMENT = false
  try {
    button.click()
    for (let frames = 0; frames < 3; frames += 1) await twoFrames()
  } finally {
    flags.IS_REACT_ACT_ENVIRONMENT = before
  }
}

describe('useRouteRetry', () => {
  test('runs the loader again, resets the boundary and hands focus to main', async () => {
    const { main, seen, button } = await mount(1)
    expect(seen.loads).toBe(1)
    await click(button)
    await screen.findByText('Loaded')
    expect(seen.loads).toBe(2)
    expect(seen.resets).toBe(1)
    expect(document.activeElement).toBe(main)
  })

  test('a recovered page with a button of the same label does not take the focus', async () => {
    const { main, button } = await mount(1, 'Partly loaded')
    await click(button)
    await screen.findByText('Partly loaded')
    expect(document.activeElement).toBe(main)
  })

  test('a retry that failed again puts focus back on the button', async () => {
    const { seen, button } = await mount(2)
    await click(button)
    expect(seen.loads).toBe(2)
    expect(seen.resets).toBe(1)
    const again = screen.getByRole('button', { name: 'Try again' })
    expect(again).not.toBe(button)
    expect(document.activeElement).toBe(again)
  })
})
