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

describe('a command with confirm asks before it runs', () => {
  test('its chord runs nothing until the question is answered', async () => {
    const wipe = mock(() => {})
    await mount({
      commands: defineCommands({
        wipe: { label: 'Wipe', chord: 'Mod+J', run: wipe, confirm: { title: 'Wipe it all?' } },
      }),
      body: null,
    })
    press('j', { mod: true })
    await waitFor(() => expect(confirmOpen()).not.toBeNull())
    expect(screen.getByText('Wipe it all?')).toBeDefined()
    expect(wipe).toHaveBeenCalledTimes(0)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await waitFor(() => expect(wipe).toHaveBeenCalledTimes(1))
  })

  test('Cancel runs nothing', async () => {
    const wipe = mock(() => {})
    await mount({
      commands: defineCommands({
        wipe: { label: 'Wipe', chord: 'g w', run: wipe, confirm: { title: 'Wipe it all?' } },
      }),
      body: null,
    })
    press('g')
    press('w')
    await waitFor(() => expect(confirmOpen()).not.toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(confirmOpen()).toBeNull())
    expect(wipe).toHaveBeenCalledTimes(0)
  })
})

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

/** A keydown on the focused element with a physical code, the way a browser sends one. */
function type(init: KeyboardEventInit): void {
  act(() => {
    ;(document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
    )
  })
}

function release(init: KeyboardEventInit): void {
  act(() => {
    ;(document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keyup', { bubbles: true, ...init }),
    )
  })
}

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- a custom listbox is the case under test */
function List({ off }: { off: boolean }): ReactElement {
  return (
    <div role="listbox" aria-label="Photos" {...(off && { 'data-typeahead': 'off' })}>
      <div role="option" aria-selected="false" tabIndex={0}>
        first
      </div>
    </div>
  )
}
/* oxlint-enable jsx-a11y/prefer-tag-over-role */

describe("a command with reach 'page'", () => {
  const rail = (): HTMLElement => document.querySelector<HTMLElement>('a[href="/"]') as HTMLElement

  async function mountRate(body: ReactNode): Promise<ReturnType<typeof mock>> {
    const rate = mock(() => {})
    await mount({
      area: 'photos',
      commands: defineCommands({
        rate: { label: 'Rate', chord: 'x', area: 'photos', reach: 'page', run: rate },
      }),
      body,
    })
    return rate
  }

  test('fires with focus on a rail row', async () => {
    const rate = await mountRate(<p>grid</p>)
    act(() => rail().focus())
    expect(document.activeElement).toBe(rail())
    press('x')
    expect(rate).toHaveBeenCalledTimes(1)
  })

  test('does not fire in a search field, with a modifier or without', async () => {
    const rate = mock(() => {})
    await mount({
      area: 'photos',
      commands: defineCommands({
        rate: { label: 'Rate', chord: 'x', area: 'photos', reach: 'page', run: rate },
        open: { label: 'Open', chord: 'Mod+J', area: 'photos', reach: 'page', run: rate },
      }),
      body: <p>grid</p>,
    })
    const field = document.body.appendChild(document.createElement('input'))
    field.type = 'search'
    act(() => field.focus())
    press('x')
    press('j', { mod: true })
    field.remove()
    expect(rate).toHaveBeenCalledTimes(0)
  })

  test('does not fire while a menu is open', async () => {
    const rate = await mountRate(
      <div role="menu" data-open="">
        menu
      </div>,
    )
    act(() => rail().focus())
    press('x')
    expect(rate).toHaveBeenCalledTimes(0)
  })

  test('yields to a command of the focused area on the same chord', async () => {
    const page = mock(() => {})
    const list = mock(() => {})
    await mount({
      area: 'photos',
      commands: defineCommands({
        page: { label: 'Page', chord: 'x', area: 'photos', reach: 'page', run: page },
        list: { label: 'List', chord: 'x', area: 'list', run: list },
      }),
      body: (
        <div data-area="list">
          <button type="button">inside</button>
        </div>
      ),
    })
    act(() => screen.getByText('inside').focus())
    press('x')
    expect(list).toHaveBeenCalledTimes(1)
    expect(page).toHaveBeenCalledTimes(0)
  })

  test('fires on an option of a listbox with data-typeahead="off"', async () => {
    const rate = await mountRate(<List off />)
    act(() => screen.getByText('first').focus())
    press('x')
    expect(rate).toHaveBeenCalledTimes(1)
  })

  test('leaves an option of any other listbox its letters', async () => {
    const rate = await mountRate(<List off={false} />)
    act(() => screen.getByText('first').focus())
    press('x')
    expect(rate).toHaveBeenCalledTimes(0)
  })
})

describe('a held key', () => {
  async function held(repeat: boolean): Promise<ReturnType<typeof mock>> {
    const step = mock(() => {})
    await mount({
      commands: defineCommands({ step: { label: 'Step', chord: 'x', repeat, run: step } }),
      body: <p>grid</p>,
    })
    type({ key: 'x', code: 'KeyX' })
    type({ key: 'x', code: 'KeyX', repeat: true })
    type({ key: 'x', code: 'KeyX', repeat: true })
    release({ key: 'x', code: 'KeyX' })
    return step
  }

  test('runs a command once by default', async () => {
    expect(await held(false)).toHaveBeenCalledTimes(1)
  })

  test('runs a command with repeat on every repeat', async () => {
    expect(await held(true)).toHaveBeenCalledTimes(3)
  })
})

describe('a digit chord', () => {
  test("matches the key's position, on the digit row and the number pad", async () => {
    const rate = mock(() => {})
    await mount({
      commands: defineCommands({ rate: { label: 'Rate', chord: 'Shift+1', run: rate } }),
      body: <p>grid</p>,
    })
    type({ key: '!', code: 'Digit1', shiftKey: true })
    expect(rate).toHaveBeenCalledTimes(1)
    release({ key: '!', code: 'Digit1' })
    type({ key: '1', code: 'Numpad1', shiftKey: true })
    expect(rate).toHaveBeenCalledTimes(2)
  })

  test('runs once for a plain digit, and a number pad with NumLock off runs nothing', async () => {
    const rate = mock(() => {})
    await mount({
      commands: defineCommands({ rate: { label: 'Rate', chord: '1', run: rate } }),
      body: <p>grid</p>,
    })
    type({ key: '1', code: 'Digit1' })
    release({ key: '1', code: 'Digit1' })
    type({ key: 'End', code: 'Numpad1' })
    expect(rate).toHaveBeenCalledTimes(1)
  })

  test('in a sequence is matched by position too', async () => {
    const rate = mock(() => {})
    await mount({
      commands: defineCommands({ rate: { label: 'Rate', chord: 'g 1', run: rate } }),
      body: <p>grid</p>,
    })
    type({ key: 'g', code: 'KeyG' })
    type({ key: '&', code: 'Digit1' })
    expect(rate).toHaveBeenCalledTimes(1)
  })
})
