/**
 * A record panel asks before it drops unsaved edits: a basalt form in the body holds the panel's
 * guard while it differs from its defaults, in every presentation and on a phone. Close, Escape,
 * previous and next and `Open as` wait for the answer; a saved or untouched form is not asked about.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useAppForm } from '../form'
import { settled } from '../testing/settled'
import { Input } from '../ui/input'
import { PRESENTATIONS, presentationStore } from './core/panel-store'
import { PageHostContext, ShellOverlayContext } from './page'
import { fakeHost } from './page.test-support'
import { Peek } from './peek'

const original = window.matchMedia
let wide = true

beforeEach(() => {
  wide = true
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: wide,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList
})

afterEach(() => {
  cleanup()
  presentationStore('issue').reset()
  window.matchMedia = original
  document.body.replaceChildren()
})

function NameForm({ onSave }: { onSave: (name: string) => void }): ReactElement {
  const [saved, setSaved] = useState('Hex bolt')
  const form = useAppForm({
    defaultValues: { name: saved },
    onSubmit: ({ value, formApi }) => {
      onSave(value.name)
      setSaved(value.name)
      formApi.reset(value)
    },
  })
  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="name">
          {(f) => (
            <f.FormField label="Name">
              <Input />
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer
          actions={[
            { label: 'Revert', onClick: () => form.reset() },
            { label: 'Save', primary: true },
          ]}
        />
      </form.Form>
    </form.AppForm>
  )
}

function Subject({
  onClose,
  onSave = () => {},
  onStep,
}: {
  onClose: () => void
  onSave?: (name: string) => void
  onStep?: (id: string) => void
}): ReactElement {
  const [region] = useState(() => {
    const surface = document.createElement('div')
    surface.dataset['slot'] = 'shell-surface'
    const slot = document.createElement('div')
    surface.append(slot)
    document.body.append(surface)
    return slot
  })
  const { host } = fakeHost()
  return (
    <PageHostContext value={host}>
      <ShellOverlayContext value={region}>
        <Peek
          kind="issue"
          title="Part"
          onClose={onClose}
          {...(onStep && { records: { ids: ['a', 'b'], id: 'a', onStep } })}
        >
          <NameForm onSave={onSave} />
        </Peek>
      </ShellOverlayContext>
    </PageHostContext>
  )
}

const input = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Name' })
const type = (value: string): void => {
  fireEvent.change(input(), { target: { value } })
}
const close = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /^Close/ }))
}
const asked = (): boolean => screen.queryByText('Discard unsaved changes?') !== null

const CASES = [
  ...PRESENTATIONS.map((present) => ({ present, narrow: false })),
  { present: 'peek' as const, narrow: true },
  { present: 'corner' as const, narrow: true },
]

describe('the unsaved edits guard', () => {
  for (const { present, narrow } of CASES) {
    test(`${present}${narrow ? ' on a phone' : ''}: save, then close unasked; a dirty close asks, keeps or discards`, async () => {
      wide = !narrow
      presentationStore('issue').set(present)
      const onClose = mock(() => {})
      const onSave = mock((_name: string) => {})
      render(<Subject onClose={onClose} onSave={onSave} />)
      await settled()

      type('Hex bolt M8')
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Save' }))
      })
      await settled()
      expect(onSave).toHaveBeenCalledWith('Hex bolt M8')

      type('Hex bolt M10')
      await settled()
      close()
      await settled()
      expect(asked()).toBe(true)
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
      await settled()
      expect(onClose).not.toHaveBeenCalled()
      expect(input().value).toBe('Hex bolt M10')

      close()
      await settled()
      fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
      await settled()
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  }

  test('a value typed back, or reverted, is not asked about', async () => {
    const onClose = mock(() => {})
    render(<Subject onClose={onClose} />)
    type('x')
    type('Hex bolt')
    await settled()
    close()
    expect(onClose).toHaveBeenCalledTimes(1)
    type('y')
    await settled()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Revert' }))
    })
    await settled()
    close()
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  test('next record and Open as wait for the answer', async () => {
    const onStep = mock((_id: string) => {})
    render(<Subject onClose={() => {}} onStep={onStep} />)
    type('x')
    await settled()
    fireEvent.click(screen.getByRole('button', { name: 'Next record' }))
    await settled()
    expect(onStep).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
    await settled()

    fireEvent.click(screen.getByRole('button', { name: 'Open as' }))
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Corner panel' }))
    await settled()
    expect(asked()).toBe(true)
    expect(presentationStore('issue').get()).toBe('peek')
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    await settled()
    expect(presentationStore('issue').get()).toBe('corner')
    expect(document.querySelector('[data-slot="peek"]')?.getAttribute('data-present')).toBe(
      'corner',
    )
  })

  test('the corner panel sits on the main track and every Open as option draws its glyph', async () => {
    presentationStore('issue').set('corner')
    render(<Subject onClose={() => {}} />)
    const panel = document.querySelector<HTMLElement>('[data-slot="peek"]')
    expect(panel?.dataset['present']).toBe('corner')
    expect(panel?.style.gridColumn).toBe('main-start / main-end')
    const trigger = screen.getByRole('button', { name: 'Open as' })
    expect(trigger.querySelector('[data-glyph]')?.getAttribute('data-glyph')).toBe('corner')
    fireEvent.click(trigger)
    const items = await screen.findAllByRole('menuitemradio')
    expect(
      items.map((item) => item.querySelector('[data-glyph]')?.getAttribute('data-glyph')),
    ).toEqual(['peek', 'window', 'page', 'drawer', 'corner'])
  })
})
