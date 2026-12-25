/**
 * `useUnsavedGuard`: a form that differs from its defaults blocks leaving the route and asks with
 * `LeaveConfirm`; a clean one, and one saved a moment ago, leaves unasked.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useAppForm } from '../form'
import { settled } from '../testing/settled'
import { LeaveConfirm } from '../ui/leave-confirm'
import { Input } from '../ui/input'
import { useUnsavedGuard } from './unsaved-guard'

beforeAll(() => {
  Object.assign(globalThis, { BASE_UI_ANIMATIONS_DISABLED: true })
})
afterAll(() => {
  Reflect.deleteProperty(globalThis, 'BASE_UI_ANIMATIONS_DISABLED')
})
afterEach(cleanup)

function Settings(): ReactElement {
  const [saved, setSaved] = useState('Hex bolt')
  const form = useAppForm({
    defaultValues: { name: saved },
    onSubmit: ({ value, formApi }) => {
      setSaved(value.name)
      formApi.reset(value)
    },
  })
  const guard = useUnsavedGuard(form)
  return (
    <>
      <form.Field name="name">
        {(f) => (
          <Input
            aria-label="Name"
            value={f.state.value}
            onChange={(event) => f.handleChange(event.target.value)}
          />
        )}
      </form.Field>
      <button type="button" onClick={() => void form.handleSubmit()}>
        Save
      </button>
      <button type="button" onClick={() => setSaved('Hex nut')}>
        Push
      </button>
      <LeaveConfirm guard={guard} />
    </>
  )
}

function mount() {
  const root = createRootRoute()
  const settings = createRoute({ getParentRoute: () => root, path: '/', component: Settings })
  const other = createRoute({
    getParentRoute: () => root,
    path: '/other',
    component: () => <p>other page</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([settings, other]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(<RouterProvider router={router} />)
  // A blocked navigation stays pending until the reader answers, so it is not awaited.
  const go = async (): Promise<void> => {
    await act(async () => {
      void router.navigate({ to: '/other' })
    })
    await settled({ router })
  }
  return { router, go }
}

const asked = (): boolean => screen.queryByText('Discard unsaved changes?') !== null

describe('useUnsavedGuard', () => {
  test('a clean form leaves the route unasked', async () => {
    const { router, go } = mount()
    await screen.findByRole('textbox', { name: 'Name' })
    await go()
    expect(asked()).toBe(false)
    expect(router.state.location.pathname).toBe('/other')
  })

  test('a dirty form blocks the route: Keep editing stays, Discard leaves', async () => {
    const { router, go } = mount()
    const input = await screen.findByRole('textbox', { name: 'Name' })
    fireEvent.change(input, { target: { value: 'Hex bolt M10' } })
    await settled({ router })

    await go()
    expect(asked()).toBe(true)
    expect(router.state.location.pathname).toBe('/')

    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    await settled({ router })
    expect(asked()).toBe(false)
    expect(router.state.location.pathname).toBe('/')
    expect((screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement).value).toBe(
      'Hex bolt M10',
    )

    await go()
    expect(asked()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    await settled({ router })
    expect(router.state.location.pathname).toBe('/other')
  })

  test('a value typed back to a default a push replaced asks', async () => {
    const { router, go } = mount()
    const input = await screen.findByRole('textbox', { name: 'Name' })
    fireEvent.change(input, { target: { value: 'Hex bolt M10' } })
    await settled({ router })
    fireEvent.click(screen.getByRole('button', { name: 'Push' }))
    await settled({ router })
    fireEvent.change(input, { target: { value: 'Hex bolt' } })
    await settled({ router })
    await go()
    expect(asked()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    await settled({ router })

    fireEvent.change(input, { target: { value: 'Hex nut' } })
    await settled({ router })
    await go()
    expect(asked()).toBe(false)
    expect(router.state.location.pathname).toBe('/other')
  })

  test('a form saved a moment ago leaves unasked', async () => {
    const { router, go } = mount()
    const input = await screen.findByRole('textbox', { name: 'Name' })
    fireEvent.change(input, { target: { value: 'Hex bolt M10' } })
    await settled({ router })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await settled({ router })
    await go()
    expect(asked()).toBe(false)
    expect(router.state.location.pathname).toBe('/other')
  })
})
