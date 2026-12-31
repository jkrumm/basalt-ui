/**
 * `CommandPalette sources`: record search in the palette's one list, driven by the keyboard alone.
 * Each test names its own source id, so the recents (kept per id) never leak between tests.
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
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { Page } from '../../page/page'
import { AppShell } from '../app-shell'
import { isApplePlatform } from '../../core/chord'
import { objectMenuChunk } from '../../core/object-menu'
import { CommandPalette } from './command-palette'
import type { CommandPaletteProps } from './command-palette'
import { defineCommands } from './define-commands'
import type { CommandSet } from './define-commands'
import { openResult } from './palette-sources'
import type { PaletteResult, PaletteSource } from './palette-sources'
import { defineNav, navTarget } from '../../../tests/support/router-nav'

const NAV = defineNav({
  sections: [
    {
      id: 'main',
      label: 'Main',
      items: [
        { id: 'home', label: 'Overview', link: { to: '/' } },
        { id: 'runs', label: 'Runs', link: { to: '/runs' } },
        { id: 'jobs', label: 'Jobs', link: { to: '/jobs' } },
      ],
    },
  ],
})

afterEach(cleanup)

function press(key: string, init: { mod?: boolean; target?: Element } = {}): void {
  const apple = isApplePlatform()
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    metaKey: init.mod === true && apple,
    ctrlKey: init.mod === true && !apple,
  })
  act(() => {
    ;(init.target ?? document.activeElement ?? document.body).dispatchEvent(event)
  })
}

async function mount(
  sources: readonly PaletteSource[],
  {
    groups,
    actions,
    commands = defineCommands({}),
  }: Pick<CommandPaletteProps, 'groups' | 'actions'> & {
    commands?: CommandSet
  } = {},
) {
  const root = createRootRoute({
    component: () => (
      <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
        <Outlet />
        <CommandPalette
          commands={commands}
          sources={sources}
          {...(groups !== undefined && { groups })}
          {...(actions !== undefined && { actions })}
        />
      </AppShell>
    ),
  })
  const page = (path: string) =>
    createRoute({ getParentRoute: () => root, path, component: () => <Page>page</Page> })
  const router = createRouter({
    routeTree: root.addChildren([page('/'), page('/runs'), page('/jobs')]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  const view = render(<RouterProvider router={router} />)
  await waitFor(() => expect(document.querySelector('[data-slot="shell"]')).not.toBeNull())
  return { router, view }
}

const labels = (): string[] =>
  [...document.querySelectorAll('[data-name="option-row"]')].map(
    (el) => el.querySelector('[data-slot="option-label"]')?.textContent ?? '',
  )

const highlighted = (): string | null =>
  document
    .querySelector('[data-name="option-row"][data-highlighted]')
    ?.querySelector('[data-slot="option-label"]')?.textContent ?? null

async function openAndType(query: string): Promise<HTMLElement> {
  press('k', { mod: true })
  const input = await screen.findByRole('combobox', { name: 'Search commands' })
  fireEvent.change(input, { target: { value: query } })
  return input
}

const run12 = (extra: Partial<PaletteResult> = {}): PaletteResult => ({
  id: '12',
  title: 'Run 12',
  kind: 'Run',
  detail: 'Finished',
  to: navTarget({ to: '/jobs' }),
  ...extra,
})

describe('palette sources', () => {
  test('keyboard only: type, wait for the record, ArrowDown, Enter navigates and closes', async () => {
    const source: PaletteSource = {
      id: 'kbd-runs',
      label: 'Run records',
      search: async () => [run12()],
    }
    const { router } = await mount([source])
    const input = await openAndType('runs')
    await waitFor(() => expect(labels()).toContain('Run 12'))
    // The command rows come first, the source group after them, headed by its label.
    expect(labels().indexOf('Go to Runs')).toBeLessThan(labels().indexOf('Run 12'))
    expect(screen.getByText('Run records')).toBeTruthy()
    expect(screen.getByText('Run')).toBeTruthy()
    await waitFor(() => expect(highlighted()).toBe('Go to Runs'))
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    await waitFor(() => expect(highlighted()).toBe('Run 12'))
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'))
    await waitFor(() => expect(document.querySelector('[data-slot="command-palette"]')).toBeNull())
  })

  test('an empty query shows the recents of a chosen result, also after a remount', async () => {
    const source: PaletteSource = {
      id: 'recent-runs',
      label: 'Run records',
      search: async () => [run12()],
    }
    const first = await mount([source])
    const input = await openAndType('runs')
    await waitFor(() => expect(labels()).toContain('Run 12'))
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    await waitFor(() => expect(highlighted()).toBe('Run 12'))
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(first.router.state.location.pathname).toBe('/jobs'))
    cleanup()

    const search = mock(async () => [] as PaletteResult[])
    await mount([{ ...source, search }])
    press('k', { mod: true })
    await waitFor(() => expect(labels()).toContain('Run 12'))
    expect(screen.getByText('Run records')).toBeTruthy()
    expect(search).not.toHaveBeenCalled()
    const stored = JSON.parse(
      window.localStorage.getItem('basalt:palette-recents:recent-runs') ?? '{}',
    )
    expect(stored.value).toEqual([
      { id: '12', title: 'Run 12', kind: 'Run', detail: 'Finished', to: '/jobs' },
    ])
  })

  test('a record matched at a word start leads a command matched by scattered letters', async () => {
    const source: PaletteSource = {
      id: 'ranked-notes',
      label: 'Notes',
      search: async () => [run12({ title: 'Home server backups', kind: 'Note' })],
    }
    await mount([source])
    await openAndType('bac')
    await waitFor(() => expect(labels()).toContain('Home server backups'))
    expect(labels()).toEqual(['Home server backups', 'Keyboard shortcuts'])
    await waitFor(() => expect(highlighted()).toBe('Home server backups'))
  })

  test('an empty query keeps an ungrouped command after the group declared before it', async () => {
    const commands = defineCommands({
      deploy: { label: 'Deploy', group: 'Ops', run: () => {} },
      theme: { label: 'Toggle theme', run: () => {} },
    })
    await mount([], { commands })
    press('k', { mod: true })
    await waitFor(() => expect(labels()).toContain('Toggle theme'))
    expect(labels().indexOf('Deploy')).toBeLessThan(labels().indexOf('Toggle theme'))
  })

  test('a newer query aborts the older search', async () => {
    const signals: AbortSignal[] = []
    const source: PaletteSource = {
      id: 'abort-runs',
      label: 'Run records',
      search: (_query, signal) => {
        signals.push(signal)
        return new Promise(() => {})
      },
    }
    await mount([source])
    const input = await openAndType('a')
    await waitFor(() => expect(signals.length).toBe(1))
    expect(signals[0]?.aborted).toBe(false)
    fireEvent.change(input, { target: { value: 'ab' } })
    expect(signals[0]?.aborted).toBe(true)
    await waitFor(() => expect(signals.length).toBe(2))
    expect(signals[1]?.aborted).toBe(false)
  })

  test('a rejected search yields no rows for its source and leaves the others', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await mount([
        { id: 'broken', label: 'Broken', search: async () => Promise.reject(new Error('down')) },
        { id: 'fine-runs', label: 'Fine', search: async () => [run12()] },
      ])
      await openAndType('runs')
      await waitFor(() => expect(labels()).toContain('Run 12'))
      expect(screen.queryByText('Broken')).toBeNull()
      expect(warn).toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  test('limit caps the rows of a source', async () => {
    const many = Array.from({ length: 6 }, (_, i) => run12({ id: String(i), title: `Many ${i}` }))
    await mount([{ id: 'many', label: 'Many', limit: 2, search: async () => many }])
    await openAndType('many')
    await waitFor(() =>
      expect(labels().filter((l) => l.startsWith('Many '))).toEqual(['Many 0', 'Many 1']),
    )
  })

  test('Mod+Enter on a highlighted result runs its first action and closes', async () => {
    const first = mock(() => {})
    const second = mock(() => {})
    const source: PaletteSource = {
      id: 'action-runs',
      label: 'Run records',
      search: async () => [
        run12({
          actions: [
            { id: 'rerun', label: 'Rerun', run: first },
            { id: 'cancel', label: 'Cancel', run: second },
          ],
        }),
      ],
    }
    const { router } = await mount([source])
    const input = await openAndType('runs')
    await waitFor(() => expect(labels()).toContain('Run 12'))
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    await waitFor(() => expect(highlighted()).toBe('Run 12'))
    press('Enter', { mod: true, target: input })
    await waitFor(() => expect(first).toHaveBeenCalledTimes(1))
    expect(second).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/')
    await waitFor(() => expect(document.querySelector('[data-slot="command-palette"]')).toBeNull())
  })
})

describe('openResult', () => {
  const fakeRouter = () => ({ navigate: mock(() => Promise.resolve()) })

  test('an in-app path goes through the router', () => {
    const router = fakeRouter()
    openResult(router as never, '/jobs/7')
    expect(router.navigate).toHaveBeenCalledWith({ href: '/jobs/7' })
  })

  test('a script, a protocol-relative or a plain-http URL from a source never leaves the app', () => {
    const assign = spyOn(window.location, 'assign').mockImplementation(() => undefined)
    const router = fakeRouter()
    for (const to of [
      'javascript:alert(1)',
      '//evil.example/p',
      'http://example.com/a',
      'data:text/html,x',
      '/\\evil',
      '',
    ]) {
      openResult(router as never, to)
    }
    expect(assign).not.toHaveBeenCalled()
    openResult(router as never, 'https://example.com/a')
    expect(assign).toHaveBeenCalledWith('https://example.com/a')
    assign.mockRestore()
  })
})

/** The text of every row's cell in one column, in row order. */
const column = (slot: 'reference' | 'kind'): (string | null)[] =>
  [...document.querySelectorAll('[data-name="option-row"]')].map(
    (row) => row.querySelector(`[data-slot="command-palette-${slot}"]`)?.textContent ?? null,
  )

describe('palette groups', () => {
  test('lead the commands under their own headings, with a reference and a kind column', async () => {
    const run = mock(() => {})
    await mount([], {
      commands: defineCommands({ reload: { label: 'Reload', kind: 'Command', run: () => {} } }),
      groups: () => [
        {
          label: 'Recent',
          rows: [
            {
              id: '1',
              title: 'Issue one',
              reference: '#1',
              kind: 'Issue',
              to: navTarget({ to: '/jobs' }),
            },
          ],
        },
        { label: 'Empty', rows: [] },
        { label: 'This page', rows: [{ id: '1', title: 'Copy link', kind: 'Action', run }] },
      ],
    })
    press('k', { mod: true })
    await waitFor(() => expect(labels()).toContain('Issue one'))
    expect(labels().slice(0, 2)).toEqual(['Issue one', 'Copy link'])
    expect(screen.getByText('Recent')).toBeTruthy()
    expect(screen.getByText('This page')).toBeTruthy()
    expect(screen.queryByText('Empty')).toBeNull()
    expect(column('reference').slice(0, 2)).toEqual(['#1', ''])
    expect(column('kind').slice(0, 2)).toEqual(['Issue', 'Action'])
    expect(column('kind')[labels().indexOf('Reload')]).toBe('Command')
    await waitFor(() => expect(highlighted()).toBe('Issue one'))
    fireEvent.click(screen.getByText('Copy link'))
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
  })

  test('are called with the trimmed query, and a row with `to` navigates and closes', async () => {
    const asked: string[] = []
    const { router } = await mount([], {
      groups: (query) => {
        asked.push(query)
        return query === ''
          ? []
          : [
              {
                label: 'Issues',
                rows: [{ id: '7', title: `Match ${query}`, to: navTarget({ to: '/jobs' }) }],
              },
            ]
      },
    })
    const input = await openAndType('  seven ')
    await waitFor(() => expect(highlighted()).toBe('Match seven'))
    expect(asked).toContain('')
    expect(asked.at(-1)).toBe('seven')
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'))
  })

  test('no row with a reference or a kind: no column is drawn', async () => {
    await mount([])
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    expect(column('reference').every((cell) => cell === null)).toBe(true)
    expect(column('kind').every((cell) => cell === null)).toBe(true)
  })
})

describe('an act and a source with the same heading', () => {
  test("the act leads; the source's group stays after the app's groups", async () => {
    const run = mock(() => {})
    const source: PaletteSource = {
      id: 'thing-records',
      label: 'Thing',
      search: async () => [{ id: '1', title: 'Thing record', to: navTarget({ to: '/jobs' }) }],
    }
    await mount([source], {
      actions: { label: 'Thing', actions: [{ id: 'a', label: 'Thing act', run }] },
      groups: () => [{ label: 'Recent', rows: [{ id: 'r', title: 'Recent row', run: () => {} }] }],
    })
    const input = await openAndType('thing')
    await waitFor(() => expect(labels()).toContain('Thing record'))
    expect(labels().slice(0, 3)).toEqual(['Thing act', 'Recent row', 'Thing record'])
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
  })
})

describe('a row menu still loading', () => {
  test('arrows and Enter open no other row, and reach the list again if the load fails', async () => {
    const load = objectMenuChunk.load
    let fail: (error: Error) => void = () => undefined
    objectMenuChunk.load = () => new Promise((_, reject) => (fail = reject))
    try {
      const source: PaletteSource = {
        id: 'menu-runs',
        label: 'Menu records',
        search: async () => [
          run12({ actions: [{ id: 'retry', label: 'Retry', run: () => {} }] }),
          run12({ id: '13', title: 'Run 13', to: navTarget({ to: '/runs' }) }),
        ],
      }
      const { router } = await mount([source])
      const input = await openAndType('run')
      await waitFor(() => expect(labels()).toContain('Run 13'))
      await waitFor(() => expect(highlighted()).toBe('Run 12'))
      fireEvent.keyDown(input, { key: 'F10', shiftKey: true })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(highlighted()).toBe('Run 12')
      expect(router.state.location.pathname).toBe('/')
      expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeNull()
      await act(async () => fail(new Error('chunk')))
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      await waitFor(() => expect(highlighted()).toBe('Run 13'))
      // A palette closed over a loading menu opens again with its keys.
      fireEvent.keyDown(input, { key: 'ArrowUp' })
      await waitFor(() => expect(highlighted()).toBe('Run 12'))
      fireEvent.keyDown(input, { key: 'F10', shiftKey: true })
      fireEvent.keyDown(input, { key: 'Escape' })
      await waitFor(() =>
        expect(screen.queryByRole('combobox', { name: 'Search commands' })).toBeNull(),
      )
      const again = await openAndType('run')
      await waitFor(() => expect(highlighted()).toBe('Run 12'))
      fireEvent.keyDown(again, { key: 'ArrowDown' })
      await waitFor(() => expect(highlighted()).toBe('Run 13'))
    } finally {
      objectMenuChunk.load = load
    }
  })
})

describe('a result action with confirm', () => {
  const archiveSource = (id: string, archive: () => void): PaletteSource => ({
    id,
    label: 'Confirm records',
    search: async () => [
      run12({
        actions: [
          {
            id: 'archive',
            label: 'Archive',
            run: archive,
            confirm: { title: 'Archive run 12?', label: 'Archive' },
          },
        ],
      }),
    ],
  })

  test('asks first on its trailing button', async () => {
    const archive = mock(() => {})
    await mount([archiveSource('confirm-click', archive)])
    await openAndType('run')
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }))
    expect(archive).not.toHaveBeenCalled()
    await screen.findByText('Archive run 12?')
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    await waitFor(() => expect(archive).toHaveBeenCalledTimes(1))
  })

  test('asks first on Mod+Enter and runs once confirmed', async () => {
    const archive = mock(() => {})
    await mount([archiveSource('confirm-key', archive)])
    const input = await openAndType('runs')
    await waitFor(() => expect(labels()).toContain('Run 12'))
    await waitFor(() => expect(highlighted()).toBe('Go to Runs'))
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    await waitFor(() => expect(highlighted()).toBe('Run 12'))
    press('Enter', { mod: true, target: input })
    expect(archive).not.toHaveBeenCalled()
    await screen.findByText('Archive run 12?')
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    await waitFor(() => expect(archive).toHaveBeenCalledTimes(1))
  })
})
