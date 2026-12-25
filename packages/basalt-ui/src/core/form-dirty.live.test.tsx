/**
 * The dirty check of a real form reads the defaults the form has now, for a panel's question and for
 * a draft, and not the ones it was first rendered with.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { useFormDraft } from '../controls/draft'
import { useAppForm } from '../form'
import { Peek } from '../page/peek'
import { settled } from '../testing/settled'
import { Input } from '../ui/input'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

function Edit({
  name,
  draft = false,
  record = 'live',
}: {
  name: string
  draft?: boolean
  record?: string
}): ReactElement {
  const form = useAppForm({ defaultValues: { name } })
  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="name">
          {(f) => <f.FormField label="Name">{(bind) => <Input {...bind} />}</f.FormField>}
        </form.AppField>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
        {draft && <Draft form={form} record={record} />}
        <button type="button" onClick={() => form.reset()}>
          Reset
        </button>
      </form.Form>
    </form.AppForm>
  )
}

const SCHEMA = z.object({ name: z.string() })

function Draft({
  form,
  record,
}: {
  form: Parameters<typeof useFormDraft<{ name: string }>>[0]
  record: string
}): null {
  useFormDraft(form, { key: record, version: 1, schema: SCHEMA, owner: null })
  return null
}

const type = async (value: string): Promise<void> => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value } })
  await settled()
}
const asked = (): boolean => screen.queryByText('Discard unsaved changes?') !== null

describe('defaults that a push replaced', () => {
  const panel = (name: string, onClose: () => void): ReactElement => (
    <Peek title="Order" onClose={onClose}>
      <Edit name={name} />
    </Peek>
  )
  const close = async (): Promise<void> => {
    fireEvent.click(screen.getByRole('button', { name: /^Close/ }))
    await settled()
  }

  test('a panel asks about a value typed back to the outdated one', async () => {
    const { rerender } = render(panel('Alpha', () => undefined))
    await type('Alpha 2')
    rerender(panel('Gamma', () => undefined))
    await settled()
    await type('Alpha')
    await close()
    expect(asked()).toBe(true)
  })

  test('a panel asks when the push alone made the typed value an edit', async () => {
    const { rerender } = render(panel('Alpha', () => undefined))
    await type('Alpha 2')
    await type('Alpha')
    rerender(panel('Gamma', () => undefined))
    await settled()
    await close()
    expect(asked()).toBe(true)
  })

  test('a panel closes unasked on the pushed value', async () => {
    let closed = 0
    const onClose = (): void => {
      closed += 1
    }
    const { rerender } = render(panel('Alpha', onClose))
    await type('Alpha 2')
    rerender(panel('Gamma', onClose))
    await settled()
    await type('Gamma')
    await close()
    expect(asked()).toBe(false)
    expect(closed).toBe(1)
  })

  test('a draft of the outdated value is kept when the form unmounts before the autosave', async () => {
    const { rerender, unmount } = render(<Edit name="Alpha" draft />)
    await type('Alpha 2')
    rerender(<Edit name="Gamma" draft />)
    await settled()
    await type('Alpha')
    unmount()
    expect(JSON.parse(localStorage.getItem('basalt:form:live') ?? 'null')).toEqual({
      v: 1,
      value: { name: 'Alpha' },
    })
  })
})

describe('a restored draft and pushed defaults', () => {
  const stored = (record = 'live'): unknown =>
    JSON.parse(localStorage.getItem(`basalt:form:${record}`) ?? 'null')
  const store = (name: string, record = 'live'): void =>
    localStorage.setItem(`basalt:form:${record}`, JSON.stringify({ v: 1, value: { name } }))
  const shown = (): string => screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' }).value
  // Past the hook's 500 ms autosave.
  const autosaved = (): Promise<void> => act(() => Bun.sleep(600))

  test('new defaults leave the text and the stored draft, also a second time', async () => {
    store('Typed')
    const { rerender, unmount } = render(<Edit name="Alpha" draft />)
    await settled()
    for (const name of ['Gamma', 'Delta']) {
      rerender(<Edit name={name} draft />)
      await autosaved()
      expect(shown()).toBe('Typed')
      expect(stored()).toEqual({ v: 1, value: { name: 'Typed' } })
    }
    unmount()
    expect(stored()).toEqual({ v: 1, value: { name: 'Typed' } })
  })

  test('new defaults that equal the draft delete it', async () => {
    store('Typed')
    const { rerender } = render(<Edit name="Alpha" draft />)
    await settled()
    rerender(<Edit name="Typed" draft />)
    await autosaved()
    expect(shown()).toBe('Typed')
    expect(stored()).toBeNull()
  })

  test("a new key with new defaults shows the new record and keeps the old key's draft", async () => {
    store('Typed', 'record-a')
    const { rerender } = render(<Edit name="Alpha" record="record-a" draft />)
    await settled()
    rerender(<Edit name="Beta" record="record-b" draft />)
    await autosaved()
    expect(shown()).toBe('Beta')
    expect(stored('record-a')).toEqual({ v: 1, value: { name: 'Typed' } })
    expect(stored('record-b')).toBeNull()
  })

  test('a plain reset() deletes the draft', async () => {
    store('Typed')
    render(<Edit name="Alpha" draft />)
    await settled()
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    await autosaved()
    expect(shown()).toBe('Alpha')
    expect(stored()).toBeNull()
  })
})
