/**
 * The URL has one writer, the router. Under a real router: a table without a bound view keeps the
 * applied id in memory and leaves the address alone; a bound one writes it through its route's search
 * field, and the address then carries it across a reload and into Copy link.
 */
import type { ReactElement } from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import {
  createBrowserHistory,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { defineControls, resetControlsOwnersForTests } from '../../router/controls/define'
import { field } from '../../router/controls/field'
import { settled } from '../../testing/settled'
import { col } from '../core/kinds'
import { createState } from '../core/state'
import { useDataTable } from '../use-data-table'
import { DataTable } from './data-table'
import { TableToolbar } from './toolbar'
import { saveView, setDefaultView, viewsStore } from './views-model'

beforeAll(async () => {
  await import('./view-panel')
  await import('./view-tab-menu')
})
beforeEach(() => {
  localStorage.clear()
  resetControlsOwnersForTests()
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
    'http://localhost/runs',
  )
})
afterEach(() => {
  cleanup()
  localStorage.clear()
})

type Row = { id: string; payee: string; state: string }
const c = col<Row>()
const columns = [
  c.entity('payee', { filter: 'text' }),
  c.status('state', { options: ['Open', 'Done'], filter: 'multi' }),
]
const ROWS: readonly Row[] = [
  { id: 'a', payee: 'Acme', state: 'Open' },
  { id: 'b', payee: 'Bolt', state: 'Done' },
]

const store = defineControls({ id: 'views-url', scope: 'page', fields: { view: field.string('') } })

function Table({ bound }: { bound: boolean }): ReactElement {
  const [applied, setApplied] = store.field.view.useValue()
  const t = useDataTable({
    id: 'url',
    label: 'Rows',
    columns,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  const view = {
    id: applied === '' ? undefined : applied,
    set: (id: string | undefined) => (id === undefined ? store.field.view.clear() : setApplied(id)),
  }
  return (
    <>
      <TableToolbar table={t} {...(bound && { view })} />
      <DataTable table={t} />
    </>
  )
}

type Loose = { state: { status: string; location: { search: unknown; href: string } } }

async function mount(bound: boolean, history: object): Promise<Loose> {
  const rootRoute = createRootRoute({ component: () => <Outlet /> })
  const route = createRoute({
    getParentRoute: () => rootRoute as never,
    path: '/runs',
    validateSearch: store.validateSearch as never,
    search: { middlewares: store.middlewares as never },
    component: () => <Table bound={bound} />,
  })
  const create = createRouter as unknown as (o: object) => Loose
  const router = create({ routeTree: rootRoute.addChildren([route] as never), history })
  render(<RouterProvider router={router as never} />)
  await waitFor(() => expect(router.state.status).toBe('idle'))
  await settled()
  return router
}

const memory = (entry: string): object => createMemoryHistory({ initialEntries: [entry] })
const tab = (name: RegExp | string): HTMLElement => screen.getByRole('tab', { name })
const selected = (name: RegExp | string): boolean =>
  tab(name).getAttribute('aria-selected') === 'true'

async function click(el: HTMLElement): Promise<void> {
  fireEvent.click(el)
  await settled()
}

const OPEN = {
  ...createState(),
  request: {
    ...createState().request,
    filters: [{ id: 'state', op: 'anyOf' as const, values: ['Open'] }],
  },
}
const seed = (asDefault = false): void => {
  const saved = saveView([], 'Open', OPEN).views
  viewsStore('url').set(asDefault ? setDefaultView(saved, 'open') : saved)
}

describe('a table without a bound view', () => {
  test('applies, saves and leaves views without a write to the history', async () => {
    seed(true)
    await mount(false, createBrowserHistory())
    const replace = spyOn(window.history, 'replaceState')
    const push = spyOn(window.history, 'pushState')
    const before = window.location.href
    expect(selected(/^Open/)).toBe(true)
    await click(tab('All rows'))
    expect(selected('All rows')).toBe(true)
    await click(screen.getByRole('button', { name: 'Add view' }))
    expect(selected(/^New view/)).toBe(true)
    expect(replace).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
    expect(window.location.href).toBe(before)
    replace.mockRestore()
    push.mockRestore()
  })

  test('does not read an id out of the address either', async () => {
    seed()
    const router = await mount(false, memory('/runs?view=open'))
    expect(selected('All rows')).toBe(true)
    await click(tab(/^Open/))
    expect(selected(/^Open/)).toBe(true)
    expect(router.state.location.href).toBe('/runs?view=open')
  })

  test('offers no Copy link: no address carries its view', async () => {
    seed()
    await mount(false, memory('/runs'))
    await click(tab(/^Open/))
    await click(tab(/^Open/))
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Copy link' })).toBeNull()
  })
})

describe('a bound view writes through the router', () => {
  test('a tab writes the id into the route search, All rows clears it', async () => {
    seed()
    const router = await mount(true, memory('/runs'))
    await click(tab(/^Open/))
    await waitFor(() => expect(router.state.location.search).toEqual({ view: 'open' }))
    await click(tab('All rows'))
    await waitFor(() => expect(router.state.location.search).toEqual({}))
  })

  test('a default opens a bare address; All rows is then view=all and stays through a reload', async () => {
    seed(true)
    const first = await mount(true, memory('/runs'))
    await waitFor(() => expect(first.state.location.search).toEqual({ view: 'open' }))
    await click(tab('All rows'))
    await waitFor(() => expect(first.state.location.search).toEqual({ view: 'all' }))
    const reload = first.state.location.href
    cleanup()
    resetControlsOwnersForTests()
    const second = await mount(true, memory(reload))
    expect(selected('All rows')).toBe(true)
    expect(second.state.location.search).toEqual({ view: 'all' })
  })

  test('an unknown id is cleared', async () => {
    const router = await mount(true, memory('/runs?view=missing'))
    await waitFor(() => expect(router.state.location.search).toEqual({}))
  })

  test('a known id applies over a pristine address', async () => {
    seed()
    await mount(true, memory('/runs?view=open'))
    await waitFor(() => expect(screen.queryByText('Bolt')).toBeNull())
    expect(selected(/^Open/)).toBe(true)
  })

  test('Copy link copies the address the router wrote, on plain http too, from both doors', async () => {
    const copied: string[] = []
    const secure = Object.getOwnPropertyDescriptor(window, 'isSecureContext')
    const exec = Object.getOwnPropertyDescriptor(document, 'execCommand')
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true })
    Object.defineProperty(document, 'execCommand', {
      value: () => {
        copied.push(document.querySelector<HTMLTextAreaElement>('body > textarea')?.value ?? '')
        return true
      },
      configurable: true,
    })
    try {
      seed()
      await mount(true, createBrowserHistory())
      await click(tab(/^Open/))
      await waitFor(() => expect(window.location.search).toBe('?view=open'))
      await click(tab(/^Open/))
      await click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Copy link' }))
      await click(screen.getByRole('button', { name: 'Edit view' }))
      await click(screen.getByRole('button', { name: 'Copy link' }))
      expect(copied).toEqual(['http://localhost/runs?view=open', 'http://localhost/runs?view=open'])
    } finally {
      if (secure === undefined) Reflect.deleteProperty(window, 'isSecureContext')
      else Object.defineProperty(window, 'isSecureContext', secure)
      if (exec === undefined) Reflect.deleteProperty(document, 'execCommand')
      else Object.defineProperty(document, 'execCommand', exec)
    }
  })
})
