/**
 * Two shells mounted in one document (two roots, one happy-dom document): the palette's chords are
 * one key manager's registrations, so the second shell must not warn that each key is already
 * registered. The first shell's keys stay live; the second shell's keys are the same chords.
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
import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { Page } from '../../page/page'
import { isApplePlatform } from '../../core/chord'
import { AppShell } from '../app-shell'
import { CommandPalette } from './command-palette'
import { defineCommands } from './define-commands'
import { defineNav } from '../../../tests/support/router-nav'

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [{ id: 'home', label: 'Overview', link: { to: '/' } }],
    },
  ],
})

const run = (): void => {}
const save = mock((): void => {})
const COMMANDS = defineCommands({
  'file.save': { label: 'Save', chord: 'Mod+S', group: 'File', run: save },
  'go.next': { label: 'Next page', chord: 'g n', group: 'Go', run },
})

afterEach(cleanup)

async function mountShell(shells: number): Promise<void> {
  const root = createRootRoute({
    component: () => (
      <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
        <Outlet />
        <CommandPalette commands={COMMANDS} />
      </AppShell>
    ),
  })
  const home = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <Page>page</Page>,
  })
  const router = createRouter({
    routeTree: root.addChildren([home]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await waitFor(() => expect(document.querySelectorAll('[data-slot="shell"]').length).toBe(shells))
}

test('a second shell in one document logs no "already registered" warning', async () => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    await mountShell(1)
    await mountShell(2)
    const conflicts = warn.mock.calls.filter((args) =>
      String(args[0]).includes('already registered'),
    )
    expect(conflicts).toEqual([])
    const apple = isApplePlatform()
    act(() => {
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 's',
          metaKey: apple,
          ctrlKey: !apple,
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    expect(save).toHaveBeenCalledTimes(2)
  } finally {
    warn.mockRestore()
  }
})
