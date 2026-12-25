/**
 * `usePeek` with a real `Peek` and `Dock` around a real form: its own Escape and a link to another
 * record ask before they drop typed text, a body with no key shows the next record after Discard, and
 * `close()` asks nothing.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import type { AnyRoute, AnyRouter } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { LeaveGuardContext, createLeaveGuard } from '../core/leave-guard'
import { useAppForm } from '../form'
import { Dock } from '../page/dock'
import { Peek } from '../page/peek'
import { settled } from '../testing/settled'
import { Input } from '../ui/input'
import { LeaveConfirm } from '../ui/leave-confirm'
import { defineControls, resetControlsOwnersForTests } from './controls/define'
import { field } from './controls/field'
import { usePeek } from './peek'
import type { PeekState } from './peek'
import { useUnsavedGuard } from './unsaved-guard'

const KINDS = { issue: '/issues/$id' } as const

type Body = 'panel' | 'route'

function Edit({ id }: { id: string }): ReactElement {
  const form = useAppForm({ defaultValues: { name: `Issue ${id}` } })
  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="name">
          {(f) => <f.FormField label="Name">{(bind) => <Input {...bind} />}</f.FormField>}
        </form.AppField>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
        {body === 'route' && <RouteGuard form={form} />}
      </form.Form>
    </form.AppForm>
  )
}

function RouteGuard({ form }: { form: Parameters<typeof useUnsavedGuard>[0] }): ReactElement {
  return <LeaveConfirm guard={useUnsavedGuard(form)} />
}

/** The peek a table opens: it asks the table's guard, not one of its own. */
function TablePeek(): ReactElement {
  const [guard] = useState(createLeaveGuard)
  return (
    <LeaveGuardContext value={guard}>
      <Peek title="Row" onClose={() => undefined}>
        <p>a row</p>
      </Peek>
    </LeaveGuardContext>
  )
}

const makeGlobals = () =>
  defineControls({
    id: 'globals',
    scope: 'global',
    fields: { peek: field.string(''), dock: field.string('') },
  })
let globals: ReturnType<typeof makeGlobals>
let peek: PeekState
let body: Body = 'panel'

function App(): ReactElement {
  const state = usePeek({
    field: globals.field.peek,
    dockField: globals.field.dock,
    kinds: KINDS,
  })
  const [table, setTable] = useState(false)
  useEffect(() => {
    peek = state
  })
  return (
    <>
      <a href="/issues/12">issue 12</a>
      <a href="/issues/13">issue 13</a>
      <button type="button" onClick={() => setTable(true)}>
        open row
      </button>
      {state.open && (
        <Peek title="Issue" onClose={state.close}>
          <Edit id={state.open.id} />
        </Peek>
      )}
      {state.dock.open && (
        <Dock title="Docked" onClose={state.dock.close}>
          <Edit id={state.dock.open.id} />
        </Dock>
      )}
      {table && <TablePeek />}
    </>
  )
}

async function mount(url: string): Promise<AnyRouter> {
  const root = createRootRoute({
    validateSearch: globals.validateSearch as never,
    search: { middlewares: globals.middlewares as never },
    component: App,
  })
  const page = createRoute({ getParentRoute: () => root as never, path: '/' })
  const router = createRouter({
    routeTree: root.addChildren([page] as never) as unknown as AnyRoute,
    history: createMemoryHistory({ initialEntries: [url] }),
  }) as unknown as AnyRouter
  await router.load()
  render(<RouterProvider router={router as never} />)
  await settled()
  return router
}

const input = (): HTMLInputElement =>
  screen.getByRole('textbox', { name: 'Name', hidden: true }) as HTMLInputElement
const asked = (): number => screen.queryAllByText('Discard unsaved changes?').length
const click = async (text: string): Promise<void> => {
  fireEvent.click(screen.getByText(text), { button: 0 })
  await settled()
}
const type = async (value: string): Promise<void> => {
  fireEvent.change(input(), { target: { value } })
  await settled()
}
const escape = async (target: Element = document.body): Promise<void> => {
  fireEvent.keyDown(target, { key: 'Escape' })
  await settled()
}
const answer = async (name: 'Discard' | 'Keep editing'): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name }))
  await settled()
}

beforeAll(() => {
  Object.assign(globalThis, { BASE_UI_ANIMATIONS_DISABLED: true })
})
afterAll(() => {
  Reflect.deleteProperty(globalThis, 'BASE_UI_ANIMATIONS_DISABLED')
})
beforeEach(() => {
  ;(window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
    'http://localhost/',
  )
  resetControlsOwnersForTests()
  globals = makeGlobals()
  body = 'panel'
})
afterEach(cleanup)

describe('usePeek around a dirty form', () => {
  test('the first Escape leaves the field, the second asks; Discard closes', async () => {
    await mount('/')
    await click('issue 12')
    input().focus()
    await type('typed')
    await escape(input())
    expect(asked()).toBe(0)
    await escape()
    expect(asked()).toBe(1)
    await answer('Keep editing')
    expect(input().value).toBe('typed')
    await escape()
    await answer('Discard')
    expect(peek.open).toBeNull()
  })

  test('Escape on the question keeps editing and does not ask again', async () => {
    await mount('/?peek=issue/12')
    await type('typed')
    await escape()
    await escape(screen.getByRole('button', { name: 'Keep editing' }))
    expect(asked()).toBe(0)
    expect(peek.open?.id).toBe('12')
    expect(input().value).toBe('typed')
  })

  test('a link to another record asks; Discard shows that record in a body with no key', async () => {
    await mount('/?peek=issue/12')
    await type('typed')
    await click('issue 13')
    expect(asked()).toBe(1)
    expect(peek.open?.id).toBe('12')
    expect(input().value).toBe('typed')
    await answer('Discard')
    expect(peek.open?.id).toBe('13')
    expect(input().value).toBe('Issue 13')
  })

  test('both still ask with a clean peek of a table opened after it', async () => {
    await mount('/?peek=issue/12')
    await type('typed')
    await click('open row')
    await escape()
    expect(asked()).toBe(1)
    await answer('Keep editing')
    await click('issue 13')
    expect(asked()).toBe(1)
    expect(peek.open?.id).toBe('12')
  })

  test('the close of the app asks nothing', async () => {
    await mount('/')
    await click('issue 12')
    await type('typed')
    await act(async () => peek.close())
    await settled()
    expect(asked()).toBe(0)
    expect(peek.open).toBeNull()
  })

  test('a clean peek swaps and closes at once', async () => {
    await mount('/')
    await click('issue 12')
    await click('issue 13')
    expect(asked()).toBe(0)
    expect(peek.open?.id).toBe('13')
    expect(input().value).toBe('Issue 13')
    await escape()
    expect(asked()).toBe(0)
    expect(peek.open).toBeNull()
  })
})

describe('usePeek around a form that also holds useUnsavedGuard', () => {
  test('a link to another record asks once, and Discard swaps', async () => {
    body = 'route'
    await mount('/?peek=issue/12')
    await type('typed')
    await click('issue 13')
    expect(asked()).toBe(1)
    await answer('Discard')
    expect(asked()).toBe(0)
    expect(peek.open?.id).toBe('13')
    expect(input().value).toBe('Issue 13')
  })

  test('the step back of a discarded close passes the blocker, which the browser runs later', async () => {
    body = 'route'
    const router = await mount('/')
    const back = spyOn(router.history, 'back')
    await click('issue 12')
    await type('typed')
    await escape()
    await answer('Discard')
    expect(back).toHaveBeenCalledWith({ ignoreBlocker: true })
    expect(asked()).toBe(0)
    expect(peek.open).toBeNull()
  })
})

describe('a docked record with a dirty form', () => {
  test('a link to another record asks; Discard shows that record in a body with no key', async () => {
    await mount('/?dock=issue/12')
    await type('typed')
    await click('issue 13')
    expect(asked()).toBe(1)
    expect(peek.dock.open?.id).toBe('12')
    await answer('Discard')
    expect(peek.dock.open?.id).toBe('13')
    expect(input().value).toBe('Issue 13')
  })
})
