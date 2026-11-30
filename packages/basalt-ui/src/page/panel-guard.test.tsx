/**
 * Closing a panel with a dirty form asks, in every panel kind: a basalt form inside a `Sheet`, a
 * `Dialog`, a `Dock` (as a panel and as a phone sheet) and an `OverlayHost` dialog or sheet holds the
 * panel's guard while it differs from its defaults. Escape, the close button and an overlay's
 * `api.close()` wait for the answer; a clean panel closes at once. `Peek` is `peek-guard.test.tsx`.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useAppForm } from '../form'
import { settled } from '../testing/settled'
import { Dialog, DialogContent, DialogTrigger } from '../ui/dialog'
import { Input } from '../ui/input'
import { Sheet, SheetContent, SheetTrigger } from '../ui/sheet'
import { defineOverlays } from './define-overlays'
import { Dock } from './dock'
import { OverlayHost } from './overlay-host'

// Base UI waits for `getAnimations()` before it unmounts a closing popup, and happy-dom has no
// animation clock: its own switch unmounts at once, so a closed panel is gone on the next commit.
beforeAll(() => {
  Object.assign(globalThis, { BASE_UI_ANIMATIONS_DISABLED: true })
})
afterAll(() => {
  Reflect.deleteProperty(globalThis, 'BASE_UI_ANIMATIONS_DISABLED')
})
afterEach(() => {
  cleanup()
  document.body.replaceChildren()
})

function NameForm(): ReactElement {
  const form = useAppForm({ defaultValues: { name: 'Hex bolt' }, onSubmit: () => {} })
  return (
    <form.AppForm>
      <form.Form>
        <form.Field name="name">
          {(f) => (
            <Input
              aria-label="Name"
              value={f.state.value}
              onChange={(event) => f.handleChange(event.target.value)}
            />
          )}
        </form.Field>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

type Subject = {
  name: string
  /** Mounts the panel open; `onClose` fires when the app's own close handler runs. */
  mount: (onClose: () => void) => ReactElement
  /** The way the panel closes under test. */
  routes: Record<string, () => void | Promise<void>>
  /** Whether the panel is gone (a controlled one: whether the app was told). */
  closed: (onClose: ReturnType<typeof mock>) => boolean
  /** Runs after the mount, for a panel its own trigger opens. */
  open?: () => void
}

const escape = (): void => {
  fireEvent.keyDown(document.body, { key: 'Escape' })
}
const press = (name: string | RegExp) => (): void => {
  fireEvent.click(screen.getByRole('button', { name }))
}
const told = (onClose: ReturnType<typeof mock>): boolean => onClose.mock.calls.length > 0
const gone = (name: string) => (): boolean => screen.queryByRole('dialog', { name }) === null

const makeOverlays = () =>
  defineOverlays({
    'part:dialog': {
      title: 'Edit part',
      render: (_: unknown, api) => (
        <>
          <NameForm />
          <button type="button" onClick={api.close}>
            Done
          </button>
        </>
      ),
    },
    'part:sheet': {
      title: 'Edit part',
      present: 'sheet',
      render: (_: unknown, api) => (
        <>
          <NameForm />
          <button type="button" onClick={api.close}>
            Done
          </button>
        </>
      ),
    },
  })

function Overlayed({ as }: { as: 'part:dialog' | 'part:sheet' }): ReactElement {
  const [overlays] = useState(makeOverlays)
  return (
    <>
      <button type="button" onClick={() => overlays.open(as)}>
        Open
      </button>
      <OverlayHost overlays={overlays} />
    </>
  )
}

const SUBJECTS: Subject[] = [
  {
    name: 'Sheet (controlled)',
    mount: (onClose) => (
      <Sheet open present="right" onOpenChange={(open) => !open && onClose()}>
        <SheetContent title="Edit part">
          <NameForm />
        </SheetContent>
      </Sheet>
    ),
    routes: { Escape: escape, 'the close button': press('Close') },
    closed: told,
  },
  {
    name: 'Sheet (its own trigger)',
    mount: () => (
      <Sheet present="right">
        <SheetTrigger>Open</SheetTrigger>
        <SheetContent title="Edit part">
          <NameForm />
        </SheetContent>
      </Sheet>
    ),
    open: press('Open'),
    routes: { Escape: escape, 'the close button': press('Close') },
    closed: () => document.querySelector('[data-slot="sheet-content"]') === null,
  },
  {
    name: 'Dialog (controlled)',
    mount: (onClose) => (
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent title="Edit part">
          <NameForm />
        </DialogContent>
      </Dialog>
    ),
    routes: { Escape: escape, 'the close button': press('Close') },
    closed: told,
  },
  {
    name: 'Dialog (its own trigger)',
    mount: () => (
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent title="Edit part">
          <NameForm />
        </DialogContent>
      </Dialog>
    ),
    open: press('Open'),
    routes: { Escape: escape, 'the close button': press('Close') },
    closed: gone('Edit part'),
  },
  {
    name: 'Dock',
    mount: (onClose) => (
      <Dock title="Edit part" onClose={onClose} present="popup">
        <NameForm />
      </Dock>
    ),
    routes: {
      Escape: () => {
        fireEvent.keyDown(document.querySelector('[data-slot="dock"]') as HTMLElement, {
          key: 'Escape',
        })
      },
      'the close button': press('Close panel'),
    },
    closed: told,
  },
  {
    name: 'Dock as a phone sheet',
    mount: (onClose) => (
      <Dock title="Edit part" onClose={onClose} present="sheet">
        <NameForm />
      </Dock>
    ),
    routes: { Escape: escape, 'the close button': press('Close') },
    closed: told,
  },
  {
    name: 'OverlayHost dialog',
    mount: () => <Overlayed as="part:dialog" />,
    open: press('Open'),
    routes: {
      Escape: escape,
      'the close button': press('Close'),
      'api.close()': press('Done'),
    },
    closed: gone('Edit part'),
  },
  {
    name: 'OverlayHost sheet',
    mount: () => <Overlayed as="part:sheet" />,
    open: press('Open'),
    routes: {
      Escape: escape,
      'the close button': press('Close'),
      'api.close()': press('Done'),
    },
    closed: () => document.querySelector('[data-slot="sheet-content"]') === null,
  },
]

const input = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Name' })
const type = (value: string): void => {
  fireEvent.change(input(), { target: { value } })
}
const asked = (): boolean => screen.queryByText('Discard unsaved changes?') !== null

async function mountOpen(subject: Subject, onClose: ReturnType<typeof mock>): Promise<void> {
  render(subject.mount(onClose))
  subject.open?.()
  await settled()
}

describe('a panel with a dirty form asks before it closes', () => {
  for (const subject of SUBJECTS) {
    for (const [route, close] of Object.entries(subject.routes)) {
      test(`${subject.name}: ${route} asks, Keep editing keeps it open, Discard closes`, async () => {
        const onClose = mock(() => {})
        await mountOpen(subject, onClose)
        type('Hex bolt M10')
        await settled()

        await act(async () => {
          await close()
        })
        await settled()
        expect(asked()).toBe(true)
        expect(subject.closed(onClose)).toBe(false)

        fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
        await settled()
        expect(asked()).toBe(false)
        expect(subject.closed(onClose)).toBe(false)
        expect(input().value).toBe('Hex bolt M10')

        await act(async () => {
          await close()
        })
        await settled()
        fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
        await settled()
        expect(asked()).toBe(false)
        expect(subject.closed(onClose)).toBe(true)
      })

      test(`${subject.name}: ${route} on a clean form closes at once`, async () => {
        const onClose = mock(() => {})
        await mountOpen(subject, onClose)
        await act(async () => {
          await close()
        })
        await settled()
        expect(asked()).toBe(false)
        expect(subject.closed(onClose)).toBe(true)
      })
    }
  }

  test('a value typed back is not unsaved', async () => {
    const onClose = mock(() => {})
    const subject = SUBJECTS[0] as Subject
    await mountOpen(subject, onClose)
    type('x')
    type('Hex bolt')
    await settled()
    press('Close')()
    await settled()
    expect(asked()).toBe(false)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
