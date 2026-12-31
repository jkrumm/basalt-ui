/**
 * A nav item's own chord, through the mounted shell: it keeps its key when an item before it is
 * hidden, the key of the hidden one goes to nobody, and the palette, the `?` list print it.
 */
import { act, cleanup, render, waitFor } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, describe, expect, test } from 'bun:test'
import { isApplePlatform } from '../../core/chord'
import { plainMessages } from '../../core/messages/use-messages'
import { shell } from '../../core/messages/shell'
import { AppShell } from '../app-shell'
import { CommandPalette } from './command-palette'
import { defineCommands } from './define-commands'
import { checkNavChords } from './check-nav-chords'
import { navCommands } from './nav-commands'
import { defineNav } from '../../../tests/support/router-nav'

const item = (id: string, extra: { chord?: string } = {}) => ({
  id,
  label: id.toUpperCase(),
  link: { to: `/${id}` },
  ...extra,
})

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        item('a', { chord: 'Mod+1' }),
        item('b', { chord: 'Mod+2' }),
        item('c', { chord: 'Mod+3' }),
      ],
    },
  ],
})

afterEach(cleanup)

function press(key: string): KeyboardEvent {
  const apple = isApplePlatform()
  const event = new KeyboardEvent('keydown', {
    key,
    code: /\d/.test(key) ? `Digit${key}` : '',
    bubbles: true,
    cancelable: true,
    metaKey: apple && /\d|k/.test(key),
    ctrlKey: !apple && /\d|k/.test(key),
    shiftKey: key === '?',
  })
  act(() => {
    document.body.dispatchEvent(event)
  })
  return event
}

async function mount() {
  const root = createRootRoute({
    component: () => (
      <AppShell nav={NAV} hidden={['a']} brand={{ name: 'Basalt' }}>
        <Outlet />
        <CommandPalette commands={defineCommands({})} />
      </AppShell>
    ),
  })
  const page = (path: string) =>
    createRoute({ getParentRoute: () => root, path, component: () => 'page' })
  const router = createRouter({
    routeTree: root.addChildren([page('/'), page('/a'), page('/b'), page('/c')]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await waitFor(() => expect(document.querySelector('[data-slot="shell"]')).not.toBeNull())
  return router
}

const keys = (row: Element | undefined): string =>
  [...(row?.querySelectorAll('kbd') ?? [])].map((k) => k.textContent).join(' ')

describe("a nav item's own chord", () => {
  test('opens its item while one before it is hidden, and the hidden one’s key opens nothing', async () => {
    const router = await mount()
    press('2')
    await waitFor(() => expect(router.state.location.pathname).toBe('/b'))
    // No binding takes the hidden item's key: the press is left to the page.
    expect(press('1').defaultPrevented).toBe(false)
  })

  test('is printed beside its item in the shortcut list', async () => {
    await mount()
    const apple = isApplePlatform()
    const two = apple ? '⌘ 2' : 'Ctrl 2'
    press('?')
    const overlayRow = await waitFor(() => {
      const found = [...document.querySelectorAll('[data-slot="shortcut-overlay"] li')].find((li) =>
        li.textContent?.includes('Go to B'),
      )
      expect(found).toBeDefined()
      return found
    })
    expect(keys(overlayRow)).toBe(two)
  })

  test('is printed beside its item in the palette', async () => {
    await mount()
    press('k')
    const option = await waitFor(() => {
      const found = [...document.querySelectorAll('[role="option"]')].find((el) =>
        /Go to .*B/.test(el.textContent ?? ''),
      )
      expect(found).toBeDefined()
      return found
    })
    expect(keys(option)).toBe(isApplePlatform() ? '⌘ 2' : 'Ctrl 2')
  })

  test('takes no position’s key from the item that declares it', () => {
    const chords = navCommands(
      {
        sections: [
          {
            id: 's',
            label: 'S',
            items: [item('x'), item('y'), item('z', { chord: 'Mod+2' })],
          },
        ],
      },
      plainMessages(shell),
    ).map((cmd) => cmd.chord)
    expect(chords).toEqual(['Mod+1', undefined, 'Mod+2'])
  })

  test('the shell refuses a shell key and a shared chord', () => {
    const declare = (first: string, second: string) => () =>
      checkNavChords({
        sections: [
          {
            id: 's',
            label: 'S',
            items: [item('x', { chord: first }), item('y', { chord: second })],
          },
        ],
      })
    expect(declare('Mod+K', 'Mod+2')).toThrow('reserves')
    expect(declare('Mod+2', 'mod+2')).toThrow('share the chord')
    expect(declare('g', 'g n')).toThrow('share the chord')
  })
})
