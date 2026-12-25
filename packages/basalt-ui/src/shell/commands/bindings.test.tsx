/**
 * An open `AlertDialog` (a `ConfirmDialog`) asks for an answer, so the keys of the page under it wait:
 * no global command, no command of the page's area and no sequence runs until it closes, with focus on
 * its buttons or after a press dropped focus to the body. A plain `Dialog` keeps its keys.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { defineNav } from '../../../tests/support/router-nav'
import { isApplePlatform } from '../../core/chord'
import { Page } from '../../page/page'
import { ConfirmDialog } from '../../ui/confirm-dialog'
import { Dialog, DialogContent } from '../../ui/dialog'
import { AppShell } from '../app-shell'
import { CommandPalette } from './command-palette'
import { defineCommands } from './define-commands'
import type { CommandSet } from './define-commands'

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [{ id: 'home', label: 'Overview', link: { to: '/' } }],
    },
  ],
})

afterEach(cleanup)

/** A keydown on the focused element (or the body), with Mod mapped to this platform's key. */
function press(key: string, init: { mod?: boolean } = {}): KeyboardEvent {
  const apple = isApplePlatform()
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    metaKey: init.mod === true && apple,
    ctrlKey: init.mod === true && !apple,
  })
  act(() => {
    ;(document.activeElement ?? document.body).dispatchEvent(event)
  })
  return event
}

async function mount({
  commands,
  body,
  area,
}: {
  commands: CommandSet
  body: ReactNode
  area?: string
}): Promise<void> {
  const root = createRootRoute({
    component: () => (
      <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
        <Outlet />
        <CommandPalette commands={commands} />
      </AppShell>
    ),
  })
  const page = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <Page {...(area !== undefined && { area })}>{body}</Page>,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await waitFor(() => expect(document.querySelector('[data-slot="shell"]')).not.toBeNull())
}

/** A confirm of the page's own, open on mount: Cancel is its first control, where focus starts. */
function Asking({ onOpenChange }: { onOpenChange?: (open: boolean) => void }): ReactElement {
  const [open, setOpen] = useState(true)
  return (
    <>
      <button type="button">inside</button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          onOpenChange?.(next)
        }}
        title="Remove this person?"
        label="Remove"
        testIds={{ cancel: 'cancel' }}
        onConfirm={() => {}}
      />
    </>
  )
}

const cancel = (): HTMLElement => screen.getByTestId('cancel')
const confirmOpen = (): Element | null => document.querySelector('[role="alertdialog"][data-open]')

describe('an open confirm holds the page keys', () => {
  test('a global chord does not run with focus on Cancel', async () => {
    const save = mock(() => {})
    await mount({
      commands: defineCommands({ save: { label: 'Save', chord: 'Mod+J', run: save } }),
      body: <Asking />,
    })
    await waitFor(() => expect(document.activeElement).toBe(cancel()))
    press('j', { mod: true })
    expect(save).toHaveBeenCalledTimes(0)
  })

  test('a chord of the page area runs neither with focus on Cancel nor after focus drops to the body', async () => {
    const next = mock(() => {})
    await mount({
      area: 'runs',
      commands: defineCommands({
        next: { label: 'Next', chord: 'Mod+H', area: 'runs', run: next },
      }),
      body: <Asking />,
    })
    await waitFor(() => expect(document.activeElement).toBe(cancel()))
    press('h', { mod: true })
    expect(next).toHaveBeenCalledTimes(0)
    ;(document.activeElement as HTMLElement).blur()
    expect(document.activeElement).toBe(document.body)
    press('h', { mod: true })
    expect(next).toHaveBeenCalledTimes(0)
  })

  test('a sequence does not run', async () => {
    const nextStep = mock(() => {})
    await mount({
      commands: defineCommands({ 'nav.next': { label: 'Next', chord: 'g n', run: nextStep } }),
      body: <Asking />,
    })
    await waitFor(() => expect(document.activeElement).toBe(cancel()))
    press('g')
    press('n')
    expect(nextStep).toHaveBeenCalledTimes(0)
  })

  test('Escape closes it and the page keys run again once it is closed', async () => {
    const onOpenChange = mock((_open: boolean) => {})
    const save = mock(() => {})
    const next = mock(() => {})
    const nextStep = mock(() => {})
    await mount({
      area: 'runs',
      commands: defineCommands({
        save: { label: 'Save', chord: 'Mod+J', run: save },
        next: { label: 'Next', chord: 'Mod+H', area: 'runs', run: next },
        'nav.next': { label: 'Next step', chord: 'g n', run: nextStep },
      }),
      body: <Asking onOpenChange={onOpenChange} />,
    })
    await waitFor(() => expect(document.activeElement).toBe(cancel()))
    fireEvent.click(cancel())
    expect(onOpenChange.mock.calls).toEqual([[false]])
    await waitFor(() => expect(confirmOpen()).toBeNull())
    screen.getByText('inside').focus()
    press('j', { mod: true })
    press('h', { mod: true })
    press('g')
    press('n')
    expect(save).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledTimes(1)
    expect(nextStep).toHaveBeenCalledTimes(1)
  })
  test('Escape closes it and runs no command', async () => {
    const onOpenChange = mock((_open: boolean) => {})
    const save = mock(() => {})
    await mount({
      commands: defineCommands({ save: { label: 'Save', chord: 'Mod+J', run: save } }),
      body: <Asking onOpenChange={onOpenChange} />,
    })
    await waitFor(() => expect(document.activeElement).toBe(cancel()))
    press('Escape')
    expect(onOpenChange.mock.calls).toEqual([[false]])
    expect(save).toHaveBeenCalledTimes(0)
  })
})

function Picture(): ReactElement {
  return (
    <Dialog open>
      <DialogContent title="Picture">body</DialogContent>
    </Dialog>
  )
}

describe('a plain Dialog keeps its keys', () => {
  test('a global chord inside a Dialog runs', async () => {
    const save = mock(() => {})
    await mount({
      commands: defineCommands({ save: { label: 'Save', chord: 'Mod+J', run: save } }),
      body: <Picture />,
    })
    await waitFor(() => expect(screen.getByRole('dialog')).not.toBeNull())
    press('j', { mod: true })
    expect(save).toHaveBeenCalledTimes(1)
  })
})
