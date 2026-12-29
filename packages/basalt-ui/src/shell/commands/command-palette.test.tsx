/**
 * `CommandPalette` and the chord listener without a browser layout: the palette opens on Mod+K, ranks
 * with the app's `rank`, Escape closes only the top layer, a bare Enter or Space still reaches the
 * control that has focus, and Mod+N follows the `defineNav` order. Geometry is the layout suite's.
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
import { afterEach, describe, expect, mock, test, jest } from 'bun:test'
import { useHotkey } from '@tanstack/react-hotkeys'
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ReactElement } from 'react'
import { Page } from '../../page/page'
import { Combobox } from '../../ui/combobox'
import type { ListItems } from '../../ui/combobox'
import { Dialog, DialogContent } from '../../ui/dialog'
import { Select } from '../../ui/select'
import { AppShell } from '../app-shell'
import { isApplePlatform } from '../../core/chord'
import { bindLiveActions, registerLiveActions } from '../../core/live-actions'
import { CommandPalette } from './command-palette'
import type { CommandPaletteProps } from './command-palette'
import { defineCommands } from './define-commands'
import type { CommandSet } from './define-commands'
import { defineNav } from '../../../tests/support/router-nav'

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

/** A keydown on the focused element (or the body), with Mod mapped to this platform's key. */
function press(key: string, init: { mod?: boolean; target?: Element } = {}): KeyboardEvent {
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
  return event
}

type Mount = {
  commands: CommandSet
  layout?: 'top'
  rank?: CommandPaletteProps['rank']
  body?: ReactElement
  area?: string
  onOpenChange?: CommandPaletteProps['onOpenChange']
  present?: CommandPaletteProps['present']
  actions?: CommandPaletteProps['actions']
  groups?: CommandPaletteProps['groups']
}

async function mountShell({
  commands,
  layout,
  rank,
  body,
  area,
  onOpenChange,
  present,
  actions,
  groups,
}: Mount) {
  const root = createRootRoute({
    component: () => (
      <AppShell nav={NAV} brand={{ name: 'Basalt' }} {...(layout !== undefined && { layout })}>
        <Outlet />
        <CommandPalette
          commands={commands}
          {...(rank !== undefined && { rank })}
          {...(onOpenChange !== undefined && { onOpenChange })}
          {...(present !== undefined && { present })}
          {...(actions !== undefined && { actions })}
          {...(groups !== undefined && { groups })}
        />
      </AppShell>
    ),
  })
  const page = (path: string) =>
    createRoute({
      getParentRoute: () => root,
      path,
      component: () => <Page {...(area !== undefined && { area })}>{body ?? 'page'}</Page>,
    })
  const router = createRouter({
    routeTree: root.addChildren([page('/'), page('/runs'), page('/jobs')]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await waitFor(() => expect(document.querySelector('[data-slot="shell"]')).not.toBeNull())
  return router
}

const labels = (): string[] =>
  [...document.querySelectorAll('[data-name="option-row"]')].map(
    (el) => el.querySelector('[data-slot="option-label"]')?.textContent ?? '',
  )

describe('the first opening', () => {
  test('draws the enter transition although the dialog loads only then', async () => {
    await mountShell({ commands: defineCommands({}), present: 'popup' })
    let started = false
    const observer = new MutationObserver(() => {
      started ||= document.querySelector('[role="dialog"][data-starting-style]') !== null
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true })
    press('k', { mod: true })
    await waitFor(() => expect(screen.getByRole('dialog')).not.toBeNull())
    await waitFor(() => expect(started).toBe(true))
    observer.disconnect()
  })
})

describe('chords', () => {
  test('a chord runs its command and prevents the default', async () => {
    const run = mock(() => {})
    await mountShell({ commands: defineCommands({ save: { label: 'Save', chord: 'Mod+J', run } }) })
    const event = press('j', { mod: true })
    expect(run).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
  })

  test('enabled() is read at the key press', async () => {
    let on = false
    const run = mock(() => {})
    await mountShell({
      commands: defineCommands({ save: { label: 'Save', chord: 'Mod+J', enabled: () => on, run } }),
    })
    press('j', { mod: true })
    expect(run).toHaveBeenCalledTimes(0)
    on = true
    press('j', { mod: true })
    expect(run).toHaveBeenCalledTimes(1)
  })

  test('an area command fires only while focus is inside that Page area', async () => {
    const run = mock(() => {})
    await mountShell({
      area: 'runs',
      body: <button type="button">inside</button>,
      commands: defineCommands({ next: { label: 'Next', chord: 'Mod+J', area: 'jobs', run } }),
    })
    screen.getByText('inside').focus()
    press('j', { mod: true })
    expect(run).toHaveBeenCalledTimes(0)
  })

  test('an area command fires in its area', async () => {
    const run = mock(() => {})
    await mountShell({
      area: 'runs',
      body: <button type="button">inside</button>,
      commands: defineCommands({ next: { label: 'Next', chord: 'Mod+J', area: 'runs', run } }),
    })
    screen.getByText('inside').focus()
    press('j', { mod: true })
    expect(run).toHaveBeenCalledTimes(1)
  })

  test('Enter and Space on a focused button and input still reach the control', async () => {
    const run = mock(() => {})
    const seen: string[] = []
    await mountShell({
      body: (
        <>
          <button type="button" onKeyDown={(e) => seen.push(`button:${e.key}`)}>
            go
          </button>
          <input aria-label="name" onKeyDown={(e) => seen.push(`input:${e.key}`)} />
        </>
      ),
      commands: defineCommands({
        enter: { label: 'Enter', chord: 'Enter', run },
        space: { label: 'Space', chord: 'Space', run },
      }),
    })
    for (const target of [screen.getByText('go'), screen.getByLabelText('name')]) {
      for (const key of ['Enter', ' ']) {
        const event = press(key, { target })
        expect(event.defaultPrevented).toBe(false)
      }
    }
    expect(run).toHaveBeenCalledTimes(0)
    expect(seen).toEqual(['button:Enter', 'button: ', 'input:Enter', 'input: '])
  })

  test('a bare Enter with nothing interactive focused still runs its command', async () => {
    const run = mock(() => {})
    await mountShell({
      commands: defineCommands({ enter: { label: 'Enter', chord: 'Enter', run } }),
    })
    press('Enter', { target: document.body })
    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('chord scope', () => {
  test('an area command beats a global one on the same chord, in either declaration order', async () => {
    const global = mock(() => {})
    const local = mock(() => {})
    await mountShell({
      area: 'runs',
      body: <button type="button">inside</button>,
      commands: defineCommands({
        everywhere: { label: 'Everywhere', chord: 'Mod+J', run: global },
        here: { label: 'Here', chord: 'Mod+J', area: 'runs', run: local },
      }),
    })
    screen.getByText('inside').focus()
    press('j', { mod: true })
    expect(local).toHaveBeenCalledTimes(1)
    expect(global).toHaveBeenCalledTimes(0)
  })
})

describe('shell commands', () => {
  test('Mod+2 goes to the second defineNav item', async () => {
    const router = await mountShell({ commands: defineCommands({}) })
    press('2', { mod: true })
    await waitFor(() => expect(router.state.location.pathname).toBe('/runs'))
    press('3', { mod: true })
    await waitFor(() => expect(router.state.location.pathname).toBe('/jobs'))
  })

  test('Mod+B toggles the rail', async () => {
    await mountShell({ commands: defineCommands({}) })
    const shell = document.querySelector('[data-slot="shell"]')
    const before = shell?.getAttribute('data-rail')
    press('b', { mod: true })
    await waitFor(() => expect(shell?.getAttribute('data-rail')).not.toBe(before))
  })
})

/** The palette with no `AppShell` around it: no rail is drawn, so Toggle sidebar has nothing to act on. */
async function mountBare(commands: CommandSet) {
  const root = createRootRoute({
    component: () => (
      <>
        <Outlet />
        <CommandPalette commands={commands} />
      </>
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: '/', component: () => <div>page</div> }),
    ]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
}

function Under(): ReactElement {
  const [open, setOpen] = useState(true)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Underneath">body</DialogContent>
    </Dialog>
  )
}

describe('palette', () => {
  const COMMANDS = defineCommands({
    deploy: { label: 'Deploy now', chord: 'Mod+J', group: 'Ops', run: () => {} },
    secret: { label: 'Secret', listed: false, run: () => {} },
    off: { label: 'Off', enabled: () => false, run: () => {} },
  })

  test("the ? list shows the chords of the app's own acts", async () => {
    await mountShell({
      commands: defineCommands({}),
      actions: {
        label: 'This change',
        actions: [{ id: 'build', label: 'Build it next', chord: 'Mod+E', run: () => {} }],
      },
    })
    press('?')
    await waitFor(() =>
      expect(document.querySelector('[data-slot="shortcut-overlay"]')?.textContent).toContain(
        'Build it next',
      ),
    )
  })

  test('singleKeys: false leaves ? unbound and Mod+K still opens the palette', async () => {
    await mountShell({ commands: defineCommands({}, { singleKeys: false }) })
    press('?')
    expect(document.querySelector('[data-slot="shortcut-overlay"]')).toBeNull()
    press('k', { mod: true })
    await waitFor(() => expect(labels()).toContain('Keyboard shortcuts'))
  })

  test('opens on Mod+K and lists commands and nav destinations, not unlisted or disabled ones', async () => {
    await mountShell({ commands: COMMANDS })
    expect(document.querySelector('[data-slot="command-palette"]')).toBeNull()
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    const rows = labels()
    expect(rows).toContain('Deploy now')
    expect(rows).toContain('Go to Runs')
    expect(rows).toContain('Toggle sidebar')
    expect(rows).not.toContain('Secret')
    expect(rows).not.toContain('Off')
    expect(rows).not.toContain('Command palette')
  })

  test('lists no Toggle sidebar where no rail is drawn: without an AppShell, or in the top layout', async () => {
    await mountBare(COMMANDS)
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    expect(labels()).toContain('Deploy now')
    expect(labels()).not.toContain('Toggle sidebar')
    cleanup()
    await mountShell({ commands: COMMANDS, layout: 'top' })
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    expect(labels()).toContain('Deploy now')
    expect(labels()).not.toContain('Toggle sidebar')
  })

  test('the list popup is inline in the palette dialog: no second, unnamed dialog', async () => {
    await mountShell({ commands: COMMANDS })
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    expect(
      document.querySelector('[data-slot="dialog-content"] [data-slot="autocomplete-content"]'),
    ).not.toBeNull()
    expect(document.querySelector('[data-slot="autocomplete-content"]')?.getAttribute('role')).toBe(
      'presentation',
    )
  })

  test('present="sheet" opens it as a sheet with the field on top; the default is the dialog', async () => {
    await mountShell({ commands: COMMANDS })
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    expect(
      document.querySelector('[data-slot="dialog-content"] [data-slot="command-palette"]'),
    ).not.toBeNull()
    expect(document.querySelector('[data-name="sheet-content"]')).toBeNull()
    cleanup()
    await mountShell({ commands: COMMANDS, present: 'sheet' })
    press('k', { mod: true })
    await waitFor(() => expect(labels().length).toBeGreaterThan(0))
    expect(
      document.querySelector('[data-name="sheet-content"] [data-slot="command-palette"]'),
    ).not.toBeNull()
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull()
  })

  test('ranks with the default rank: a prefix beats a later substring', async () => {
    await mountShell({ commands: COMMANDS })
    press('k', { mod: true })
    const input = await screen.findByRole('combobox', { name: 'Search commands' })
    fireEvent.input(input, { target: { value: 'dep' } })
    await waitFor(() => expect(labels()[0]).toBe('Deploy now'))
  })

  test('ranks with a custom rank()', async () => {
    const rank = mock((query: string, items: readonly { label: string }[]) =>
      items.filter((item) => item.label.startsWith('Go to')).toReversed(),
    )
    await mountShell({ commands: COMMANDS, rank: rank as never })
    press('k', { mod: true })
    await waitFor(() => expect(labels()).toEqual(['Go to Jobs', 'Go to Runs', 'Go to Overview']))
    expect(rank).toHaveBeenCalled()
  })

  test('choosing a row closes the palette and runs the command', async () => {
    const run = mock(() => {})
    await mountShell({ commands: defineCommands({ x: { label: 'Do it', run } }) })
    press('k', { mod: true })
    fireEvent.click(await screen.findByText('Do it'))
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(document.querySelector('[data-slot="command-palette"]')).toBeNull())
  })

  test('Mod+K again closes it, and only the palette chord works while it is open', async () => {
    const run = mock(() => {})
    const onOpenChange = mock((_open: boolean) => {})
    await mountShell({
      commands: defineCommands({ x: { label: 'X', chord: 'Mod+J', run } }),
      onOpenChange,
    })
    press('k', { mod: true })
    await screen.findByRole('combobox', { name: 'Search commands' })
    press('j', { mod: true })
    expect(run).toHaveBeenCalledTimes(0)
    press('k', { mod: true })
    // Asserted on the state change: waiting for the exit transition to unmount costs seconds in happy-dom.
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
  })

  test('reopened while it fades out, the search field takes the focus', async () => {
    await mountShell({ commands: defineCommands({ x: { label: 'Do it', run: () => {} } }) })
    press('k', { mod: true })
    fireEvent.click(await screen.findByText('Do it'))
    press('k', { mod: true })
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('combobox', { name: 'Search commands' }),
      ),
    )
  })

  test('a field a command opens keeps the focus the closing palette hands back', async () => {
    let edit: (() => void) | undefined
    function Topic(): ReactElement {
      const [editing, setEditing] = useState(false)
      edit = () => setEditing(true)
      return (
        <>
          <button type="button">before</button>
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the app's case under test */}
          {editing && <input aria-label="Topic" autoFocus onBlur={() => setEditing(false)} />}
        </>
      )
    }
    // `flushSync`: an app's store renders the field while its command still runs.
    const run = mock(() => flushSync(() => edit?.()))
    await mountShell({
      commands: defineCommands({ x: { label: 'Edit the topic', run } }),
      body: <Topic />,
      present: 'popup',
    })
    screen.getByText('before').focus()
    press('k', { mod: true })
    fireEvent.click(await screen.findByText('Edit the topic'))
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(document.querySelector('[data-slot="command-palette"]')).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Topic' }))
  })

  test('Escape closes the palette first and the dialog under it stays', async () => {
    const onOpenChange = mock((_open: boolean) => {})
    await mountShell({ commands: COMMANDS, body: <Under />, onOpenChange })
    await screen.findByText('Underneath')
    press('k', { mod: true })
    await screen.findByRole('combobox', { name: 'Search commands' })
    const event = press('Escape', {
      target: screen.getByRole('combobox', { name: 'Search commands' }),
    })
    // Asserted on the state change: waiting for the exit transition to unmount costs seconds in happy-dom.
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
    expect(event.defaultPrevented).toBe(true)
    expect(screen.queryByText('Underneath')).not.toBeNull()
  })

  test('controlled open follows the prop and reports changes', async () => {
    const seen: boolean[] = []
    function Host(): ReactElement {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            search
          </button>
          <CommandPalette
            commands={COMMANDS}
            open={open}
            onOpenChange={(next) => {
              seen.push(next)
              setOpen(next)
            }}
          />
        </>
      )
    }
    const root = createRootRoute({
      component: () => (
        <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
          <Host />
        </AppShell>
      ),
    })
    const router = createRouter({
      routeTree: root.addChildren([]),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    await router.load()
    render(<RouterProvider router={router} />)
    fireEvent.click(await screen.findByText('search'))
    await screen.findByRole('combobox', { name: 'Search commands' })
    press('Escape')
    expect(seen).toEqual([false])
  })

  test('a controlling parent reopening it starts from an empty query', async () => {
    function Host(): ReactElement {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            search
          </button>
          <button type="button" onClick={() => setOpen(false)}>
            hide
          </button>
          <CommandPalette commands={COMMANDS} open={open} onOpenChange={setOpen} />
        </>
      )
    }
    const root = createRootRoute({
      component: () => (
        <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
          <Host />
        </AppShell>
      ),
    })
    const router = createRouter({
      routeTree: root.addChildren([]),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    await router.load()
    render(<RouterProvider router={router} />)
    const input = await screen.findByRole('combobox', { name: 'Search commands' })
    fireEvent.input(input, { target: { value: 'dep' } })
    await waitFor(() => expect(labels()).toEqual(['Deploy now']))
    act(() => {
      fireEvent.click(screen.getByText('hide'))
    })
    act(() => {
      fireEvent.click(screen.getByText('search'))
    })
    await waitFor(() => expect(labels().length).toBeGreaterThan(1))
    expect(
      (screen.getByRole('combobox', { name: 'Search commands' }) as HTMLInputElement).value,
    ).toBe('')
  })
})

describe('sequences', () => {
  const run = mock(() => {})
  const go = (chord = 'g n') =>
    defineCommands({
      'nav.next': { label: 'Next', chord, run },
      'nav.files': { label: 'Files', chord: 'g f', run: () => {} },
    })

  test('the steps in order run the command; the first step alone does nothing', async () => {
    run.mockClear()
    await mountShell({ commands: go() })
    const first = press('g')
    expect(run).toHaveBeenCalledTimes(0)
    expect(first.defaultPrevented).toBe(true)
    press('n')
    expect(run).toHaveBeenCalledTimes(1)
  })

  test('a wrong second key drops the sequence, and a repeated first key restarts it', async () => {
    run.mockClear()
    await mountShell({ commands: go() })
    press('g')
    press('x')
    press('n')
    expect(run).toHaveBeenCalledTimes(0)
    press('g')
    press('g')
    press('n')
    expect(run).toHaveBeenCalledTimes(1)
  })

  test('a modifier key between the steps does not break the sequence', async () => {
    run.mockClear()
    await mountShell({ commands: go() })
    press('g')
    press('Shift')
    press('n')
    expect(run).toHaveBeenCalledTimes(1)
  })

  test('a sequence waits one second, then starts over', async () => {
    run.mockClear()
    await mountShell({ commands: go() })
    jest.useFakeTimers({ now: Date.now() })
    try {
      press('g')
      act(() => void jest.advanceTimersByTime(1100))
      press('n')
      expect(run).toHaveBeenCalledTimes(0)
    } finally {
      jest.useRealTimers()
    }
  })

  test('a bare-key sequence never starts in a text field', async () => {
    run.mockClear()
    await mountShell({ commands: go(), body: <input aria-label="name" /> })
    const input = screen.getByLabelText('name')
    input.focus()
    press('g', { target: input })
    press('n', { target: input })
    expect(run).toHaveBeenCalledTimes(0)
  })

  test('the palette lists a sequence as its steps with then between them', async () => {
    await mountShell({ commands: go() })
    press('k', { mod: true })
    await waitFor(() => expect(labels()).toContain('Next'))
    const row = screen.getByText('Next').closest('[data-name="option-row"]')
    expect(row?.textContent).toContain('then')
    expect(
      [...(row?.querySelectorAll('[data-slot="kbd"]') ?? [])].map((k) => k.textContent),
    ).toEqual(['G', 'N'])
  })
})

function Rocket(props: { className?: string }): ReactElement {
  return <svg {...props} data-icon="rocket" viewBox="0 0 16 16" />
}
const OPS: ListItems = [
  {
    label: 'Ops',
    options: [
      { value: 'deploy', label: 'Deploy now', icon: Rocket },
      { value: 'rollback', label: 'Roll back', icon: Rocket },
    ],
  },
]
const COMMANDS = defineCommands({
  deploy: { label: 'Deploy now', group: 'Ops', icon: Rocket, run: () => {} },
  rollback: { label: 'Roll back', group: 'Ops', icon: Rocket, run: () => {} },
})

/** The Ops group as drawn: its header, then each row's label and the slots inside it. */
/** A part of the list: basalt's slot, or its name where UI SDK owns the slot. */
const marked = (part: string): string => `[data-slot="${part}"], [data-name="${part}"]`

const anatomy = (): string[] => {
  const header = [...document.querySelectorAll(marked('option-group-label'))].find(
    (el) => el.textContent === 'Ops',
  )
  const group = header?.closest(marked('option-group'))
  const rows = [...(group?.querySelectorAll(marked('option-row')) ?? [])]
  return [
    `header ${header?.textContent ?? 'missing'}`,
    ...rows.map((row) =>
      [
        row.querySelector(marked('option-label'))?.textContent,
        row.querySelector('[data-icon="rocket"]') === null ? 'no icon' : 'icon',
        // The palette selects nothing, so it draws no check slot; the rest of the row is shared.
        ...[...row.querySelectorAll('[data-slot]')]
          .map((el) => el.getAttribute('data-name') ?? el.getAttribute('data-slot'))
          .filter((slot) => slot !== 'option-check' && slot !== 'select-item-indicator'),
      ].join(' '),
    ),
  ]
}

describe('one list engine', () => {
  test('Select, Combobox and the palette draw the same rows and group header from the same data', async () => {
    await act(async () => {
      render(<Select aria-label="Action" options={OPS} defaultOpen />)
    })
    const select = anatomy()
    cleanup()
    await act(async () => {
      render(<Combobox aria-label="Action" options={OPS} defaultOpen />)
    })
    const combobox = anatomy()
    cleanup()
    await mountShell({ commands: COMMANDS })
    press('k', { mod: true })
    await waitFor(() => expect(anatomy().length).toBe(3))
    const palette = anatomy()

    expect(select).toEqual([
      'header Ops',
      'Deploy now icon option-text option-label',
      'Roll back icon option-text option-label',
    ])
    expect(combobox).toEqual(select)
    expect(palette).toEqual(select)
  })
})

describe('live actions and the palette scope', () => {
  type Row = { id: string; name: string }

  const rows: readonly Row[] = [
    { id: 'a', name: 'Alpha' },
    { id: 'b', name: 'Beta' },
  ]

  function LiveRows({ onRun }: { onRun: (row: Row) => void }): ReactElement {
    useEffect(
      () =>
        registerLiveActions(
          bindLiveActions<Row>({
            source: 'rows',
            group: 'Rows',
            actions: [{ id: 'archive', label: 'Archive row', chord: 'Mod+E', run: onRun }],
            subject: () => {
              const id = document.activeElement
                ?.closest('[data-row-id]')
                ?.getAttribute('data-row-id')
              return rows.find((row) => row.id === id)
            },
          }),
        ),
      [onRun],
    )
    return (
      <ul>
        {rows.map((row) => (
          <li key={row.id}>
            <button type="button" data-row-id={row.id}>
              {row.name}
            </button>
          </li>
        ))}
      </ul>
    )
  }

  test('a live action is listed only while its part has a record, and its chord runs on it', async () => {
    const seen: string[] = []
    await mountShell({
      commands: defineCommands({}),
      body: <LiveRows onRun={(row) => seen.push(row.name)} />,
    })
    press('e', { mod: true })
    expect(seen).toEqual([])
    act(() => screen.getByText('Beta').focus())
    press('e', { mod: true })
    expect(seen).toEqual(['Beta'])
  })

  function AppKey({ onKey }: { onKey: () => void }): ReactElement {
    useHotkey('Mod+U', onKey)
    return <p>app</p>
  }

  test("an open palette suspends the app's own hotkeys; closed, they fire again", async () => {
    const onKey = mock(() => {})
    await mountShell({ commands: defineCommands({}), body: <AppKey onKey={onKey} /> })
    press('u', { mod: true })
    expect(onKey).toHaveBeenCalledTimes(1)
    press('k', { mod: true })
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeNull(),
    )
    press('u', { mod: true, target: screen.getByRole('combobox', { name: 'Search commands' }) })
    expect(onKey).toHaveBeenCalledTimes(1)
    press('k', { mod: true, target: screen.getByRole('combobox', { name: 'Search commands' }) })
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'Search commands' })).toBeNull(),
    )
    press('u', { mod: true })
    expect(onKey).toHaveBeenCalledTimes(2)
  })
})

describe('one list of acts in the palette', () => {
  test('is the first group; an act with a reason stays, grey, and Enter leaves it alone', async () => {
    const build = mock(() => undefined)
    const stop = mock(() => undefined)
    await mountShell({
      commands: defineCommands({}),
      actions: {
        label: 'This change',
        actions: [
          {
            id: 'build',
            label: 'Build it next',
            enabled: () => 'It is already being built',
            run: build,
          },
          { id: 'stop', label: 'Stop the change', chord: 'Mod+E', run: stop },
        ],
      },
    })
    press('k', { mod: true })
    const input = await waitFor(() => screen.getByRole('combobox', { name: 'Search commands' }))
    const row = await waitFor(() => screen.getByRole('option', { name: /Build it next/ }))
    expect(row.getAttribute('aria-disabled')).toBe('true')
    expect(row.textContent).toContain('It is already being built')
    await waitFor(() => expect(row.hasAttribute('data-highlighted')).toBe(true))
    press('Enter', { target: input })
    expect(build).not.toHaveBeenCalled()
    expect(screen.queryByRole('combobox', { name: 'Search commands' })).not.toBeNull()
    press('ArrowDown', { target: input })
    press('Enter', { target: input })
    await waitFor(() => expect(stop).toHaveBeenCalledTimes(1))
  })

  test("lead the app's groups in the palette, and Enter runs the first act", async () => {
    const run = mock(() => undefined)
    await mountShell({
      commands: defineCommands({ reload: { label: 'Reload', run: () => {} } }),
      actions: { label: 'Thing', actions: [{ id: 'a', label: 'Act a', run }] },
      groups: () => [{ label: 'Recent', rows: [{ id: '1', title: 'Recent one', run: () => {} }] }],
    })
    press('k', { mod: true })
    const input = await waitFor(() => screen.getByRole('combobox', { name: 'Search commands' }))
    await waitFor(() => expect(labels()).toContain('Recent one'))
    expect(labels().slice(0, 2)).toEqual(['Act a', 'Recent one'])
    press('Enter', { target: input })
    await waitFor(() => expect(run).toHaveBeenCalledTimes(1))
  })

  test("binds each act's chord", async () => {
    const stop = mock(() => undefined)
    await mountShell({
      commands: defineCommands({}),
      actions: {
        label: 'This change',
        actions: [{ id: 'stop', label: 'Stop', chord: 'Mod+E', run: stop }],
      },
    })
    press('e', { mod: true })
    expect(stop).toHaveBeenCalledTimes(1)
  })
})
