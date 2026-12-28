/**
 * `testing.kit` (quality-contract section 10): `settled` and the DOM shims drive Dialog, Popover,
 * Select, Menu, Tooltip and Tabs under `bun test`. The file runs in whichever DOM the process
 * registered: happy-dom in the plain run, jsdom in the child run `settled.kit.jsdom.test.ts` starts
 * with `tests/quality/ssr/bunfig.toml`. Each test is also a worked example of a rule `docs/testing.md`
 * teaches: popups need `findBy*`, Tooltip needs `delay={0}`, an open modal hides the rest.
 */
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'

import { BasaltProvider } from '../core/provider'
import { Dialog, DialogContent, DialogTrigger } from '../ui/dialog'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../ui/menu'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Select } from '../ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Tooltip } from '../ui/tooltip'
import { installDomShims } from './dom-shims'
import { settled } from './settled'
import { SLOTS } from './slots'

beforeAll(installDomShims)
// RTL's own auto-cleanup no-ops under `bun test`, so it is explicit.
afterEach(cleanup)

const renderApp = (ui: ReactElement) => render(ui, { wrapper: BasaltProvider })

const slot = (name: string): Element | null => document.querySelector(`[data-slot="${name}"]`)

/** Base UI opens a menu on pointer down, a dialog and popover on click: send the whole press. */
function press(el: Element): void {
  fireEvent.pointerDown(el)
  fireEvent.mouseDown(el)
  fireEvent.pointerUp(el)
  fireEvent.mouseUp(el)
  fireEvent.click(el)
}

describe('testing.kit', () => {
  test('Dialog: opens on click, names itself, and hides the page behind it', async () => {
    renderApp(
      <Dialog>
        <DialogTrigger>Open rename</DialogTrigger>
        <DialogContent title="Rename" description="Shown in the sidebar.">
          Body
        </DialogContent>
      </Dialog>,
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    press(screen.getByRole('button', { name: 'Open rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename' })
    await settled()
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    // An open modal makes the rest of the page inert one paint later, which role queries ignore.
    // jsdom sets the property without the attribute, so walk up reading it.
    const trigger = screen.getByRole('button', { name: 'Open rename' })
    await waitFor(() => {
      let behind: HTMLElement | null = trigger
      while (behind && !behind.inert) behind = behind.parentElement
      expect(behind).not.toBeNull()
    })
  })

  test('Popover: content is absent until the trigger is pressed', async () => {
    renderApp(
      <Popover>
        <PopoverTrigger>Details</PopoverTrigger>
        <PopoverContent aria-label="Details panel">Popover body</PopoverContent>
      </Popover>,
    )
    expect(screen.queryByText('Popover body')).toBeNull()
    press(screen.getByRole('button', { name: 'Details' }))
    expect(await screen.findByText('Popover body')).toBeTruthy()
    await settled()
    expect(slot('popover-content')?.textContent).toContain('Popover body')
  })

  test('Select: the options form shows the label, and the list opens on press', async () => {
    renderApp(
      <Select
        aria-label="Stage"
        defaultValue="b"
        options={[
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
        ]}
      />,
    )
    const trigger = screen.getByRole('combobox', { name: 'Stage' })
    // `items` is how Select.Value maps "b" to "Beta"; without it the trigger would read "b".
    expect(trigger.textContent).toContain('Beta')
    press(trigger)
    const options = await screen.findAllByRole('option')
    await settled()
    expect(options.map((o) => o.textContent)).toEqual(['Alpha', 'Beta'])
  })

  test('Menu: items appear after the trigger is pressed', async () => {
    renderApp(
      <Menu>
        <MenuTrigger>Actions</MenuTrigger>
        <MenuContent>
          <MenuItem>Rename</MenuItem>
          <MenuItem>Delete</MenuItem>
        </MenuContent>
      </Menu>,
    )
    expect(screen.queryByRole('menuitem')).toBeNull()
    press(screen.getByRole('button', { name: 'Actions' }))
    const items = await screen.findAllByRole('menuitem')
    await settled()
    expect(items.map((i) => i.textContent)).toEqual(['Rename', 'Delete'])
  })

  test('Tooltip: delay 0 opens on hover with no wait', async () => {
    renderApp(
      <Tooltip label="Copy link" delay={0}>
        <button type="button">Copy</button>
      </Tooltip>,
    )
    expect(slot('tooltip-content')).toBeNull()
    const trigger = screen.getByRole('button', { name: 'Copy' })
    fireEvent.pointerEnter(trigger)
    fireEvent.mouseEnter(trigger)
    fireEvent.pointerMove(trigger)
    fireEvent.mouseMove(trigger)
    expect((await screen.findByText('Copy link')).getAttribute('data-slot')).toBe('tooltip-content')
    await settled()
  })

  test('Tabs: selecting a tab swaps the panel', async () => {
    renderApp(
      <Tabs defaultValue="one">
        <TabsList>
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two">Two</TabsTrigger>
        </TabsList>
        <TabsContent value="one">First panel</TabsContent>
        <TabsContent value="two">Second panel</TabsContent>
      </Tabs>,
    )
    expect(screen.getByText('First panel')).toBeTruthy()
    press(screen.getByRole('tab', { name: 'Two' }))
    expect(await screen.findByText('Second panel')).toBeTruthy()
    await settled()
    expect(screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected')).toBe('true')
  })
})

describe('settled', () => {
  test('waits for a router and a query client to go idle, then ends on a quiet tick', async () => {
    // Each goes idle after a few reads, the router first: no clock involved.
    let routerReads = 0
    let queryReads = 0
    const router = {
      get state(): { status: 'idle' | 'pending' } {
        routerReads += 1
        return { status: routerReads > 2 ? 'idle' : 'pending' }
      },
    }
    const queryClient = {
      isFetching: () => (++queryReads > 4 ? 0 : 2),
      isMutating: () => 0,
    }
    await settled({ router, queryClient })
    expect(router.state.status).toBe('idle')
    expect(queryReads).toBeGreaterThan(4)
  })

  test('a real Router mid-navigation holds it, and it resolves once the new page is rendered', async () => {
    const loader = Promise.withResolvers<void>()
    const rootRoute = createRootRoute()
    const routeTree = rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <p>Home</p> }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: '/orders',
        loader: () => loader.promise,
        component: () => <p>Orders</p>,
      }),
    ])
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    renderApp(<RouterProvider router={router} />)
    await settled({ router })
    expect(screen.getByText('Home')).toBeTruthy()

    const navigation = router.navigate({ to: '/orders' as never })
    await expect(settled({ router, timeoutMs: 60 })).rejects.toThrow('router transitioning')
    expect(screen.queryByText('Orders')).toBeNull()

    loader.resolve()
    await settled({ router })
    expect(screen.getByText('Orders')).toBeTruthy()
    await navigation
  })

  test('times out with the pending work named', async () => {
    const queryClient = { isFetching: () => 1, isMutating: () => 0 }
    await expect(settled({ queryClient, timeoutMs: 60 })).rejects.toThrow('1 queries fetching')
  })

  test('with no options it is the Base UI mount tick and resolves', async () => {
    await settled()
  })
})

describe('SLOTS', () => {
  test('re-exports the generated table, so selectors never name a class', async () => {
    expect(SLOTS.dialog).toContain('dialog-content')
    renderApp(
      <Dialog defaultOpen>
        <DialogContent title="Rename">Body</DialogContent>
      </Dialog>,
    )
    await settled()
    for (const part of ['dialog-content', 'dialog-title']) {
      expect(SLOTS.dialog as readonly string[]).toContain(part)
      expect(slot(part)).not.toBeNull()
    }
  })
})
