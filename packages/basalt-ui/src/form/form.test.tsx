/**
 * `basalt-ui/form`: `useAppForm` binds `FormField`, `Form` and `Footer` to one TanStack form, submits
 * through `handleSubmit` with native validation off, disables the fields while it submits, and
 * validates `onDynamic` on blur before the first submit.
 */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { toSubmitErrors } from '../controls/submit'
import { Input } from '../ui/input'
import { createAppForm } from './hook'
import { useAppForm } from './index'

afterEach(cleanup)

const required = ({ value }: { value: string }) => (value === '' ? 'Enter a name.' : undefined)

function NameForm({
  onSubmit,
  hold,
}: {
  onSubmit: (value: { name: string }) => void
  hold?: Promise<void>
}): ReactElement {
  const form = useAppForm({
    defaultValues: { name: '' },
    onSubmit: async ({ value }) => {
      onSubmit(value)
      await hold
    },
  })
  return (
    <form.AppForm>
      <form.Form>
        <form.AppField name="name" validators={{ onDynamic: required }}>
          {(f) => (
            <f.FormField label="Name" required>
              {(bind) => <Input {...bind} />}
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

describe('useAppForm', () => {
  test('the form skips native validation and submits through handleSubmit', async () => {
    const seen: { name: string }[] = []
    const { container, getByRole } = render(<NameForm onSubmit={(v) => seen.push(v)} />)
    expect(container.querySelector('form')!.hasAttribute('novalidate')).toBe(true)
    fireEvent.change(getByRole('textbox'), { target: { value: 'checkout' } })
    fireEvent.click(getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(seen).toEqual([{ name: 'checkout' }]))
  })

  test('onDynamic runs on blur before the first submit, not on change', async () => {
    const { getByRole, getByText, queryByText } = render(<NameForm onSubmit={() => {}} />)
    const input = getByRole('textbox')
    fireEvent.change(input, { target: { value: 'a' } })
    fireEvent.change(input, { target: { value: '' } })
    expect(queryByText('Enter a name.')).toBeNull()
    fireEvent.blur(input)
    await waitFor(() => expect(getByText('Enter a name.')).toBeTruthy())
  })

  test('a submit with an error shows it and does not reach onSubmit', async () => {
    const seen: unknown[] = []
    const { getByRole, getByText } = render(<NameForm onSubmit={(v) => seen.push(v)} />)
    fireEvent.click(getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(getByText('Enter a name.')).toBeTruthy())
    expect(seen).toEqual([])
  })

  test('the fields are disabled and the footer busy while the form submits', async () => {
    const { promise: hold, resolve: release } = Promise.withResolvers<void>()
    const { container, getByRole } = render(<NameForm onSubmit={() => {}} hold={hold} />)
    fireEvent.change(getByRole('textbox'), { target: { value: 'checkout' } })
    fireEvent.click(getByRole('button', { name: 'Save' }))
    const fieldset = container.querySelector('fieldset')!
    const footer = container.querySelector('[data-slot="form-footer"]')!
    await waitFor(() => expect(fieldset.disabled).toBe(true))
    expect(footer.getAttribute('aria-busy')).toBe('true')
    await act(async () => {
      release()
      await hold
    })
    await waitFor(() => expect(fieldset.disabled).toBe(false))
  })

  test('an error that changes under a pressed pointer shows once the press is released', async () => {
    const { getByRole, getByText, queryByText } = render(<NameForm onSubmit={() => {}} />)
    const button = getByRole('button', { name: 'Save' })
    fireEvent.mouseDown(button)
    fireEvent.blur(getByRole('textbox'))
    await act(() => Bun.sleep(5))
    expect(queryByText('Enter a name.')).toBeNull()
    fireEvent.mouseUp(button)
    await waitFor(() => expect(getByText('Enter a name.')).toBeTruthy())
  })

  test('a pointer that moves with no button down ends a press whose release never came', async () => {
    const { getByRole, getByText, queryByText } = render(<NameForm onSubmit={() => {}} />)
    const button = getByRole('button', { name: 'Save' })
    fireEvent.mouseDown(button)
    fireEvent.blur(getByRole('textbox'))
    await act(() => Bun.sleep(5))
    expect(queryByText('Enter a name.')).toBeNull()
    fireEvent.pointerMove(button, { buttons: 0 })
    await waitFor(() => expect(getByText('Enter a name.')).toBeTruthy())
  })

  test('a form-level error waits for its own field to be left, or for a submit', async () => {
    function Two(): ReactElement {
      const form = useAppForm({
        defaultValues: { first: '', second: '' },
        validators: {
          onDynamic: () => ({ fields: { first: 'Enter the first.', second: 'Enter the second.' } }),
        },
      })
      return (
        <form.AppForm>
          <form.Form>
            <form.AppField name="first">
              {(f) => <f.FormField label="First">{(bind) => <Input {...bind} />}</f.FormField>}
            </form.AppField>
            <form.AppField name="second">
              {(f) => <f.FormField label="Second">{(bind) => <Input {...bind} />}</f.FormField>}
            </form.AppField>
            <form.Footer actions={[{ label: 'Save', primary: true }]} />
          </form.Form>
        </form.AppForm>
      )
    }
    const { getByRole, getByText, queryByText } = render(<Two />)
    fireEvent.blur(getByRole('textbox', { name: 'First' }))
    await waitFor(() => expect(getByText('Enter the first.')).toBeTruthy())
    expect(queryByText('Enter the second.')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(getByText('Enter the second.')).toBeTruthy())
  })

  test('form.Form passes its meta to onSubmit', async () => {
    const steps: number[] = []
    function Stepped(): ReactElement {
      const form = useAppForm({
        defaultValues: { name: 'x' },
        onSubmitMeta: { step: 0 },
        onSubmit: ({ meta }) => {
          steps.push(meta.step)
        },
      })
      return (
        <form.AppForm>
          <form.Form meta={{ step: 2 }}>
            <form.Footer actions={[{ label: 'Continue', primary: true }]} />
          </form.Form>
        </form.AppForm>
      )
    }
    const { getByRole } = render(<Stepped />)
    fireEvent.click(getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(steps).toEqual([2]))
  })
})

function Plain(props: { value: string; labelHidden?: boolean }): ReactElement {
  return <output data-label-hidden={String('labelHidden' in props)}>{props.value}</output>
}
const app = createAppForm({ controls: { Plain } })

function HiddenLabelForm(): ReactElement {
  const form = app.useAppForm({ defaultValues: { name: 'checkout' } })
  return <form.AppField name="name">{(f) => <f.Plain labelHidden label="Price" />}</form.AppField>
}

function UnknownFieldForm({ save }: { save: () => Promise<unknown> }): ReactElement {
  const form = useAppForm({
    defaultValues: { name: 'checkout' },
    validators: { onSubmitAsync: toSubmitErrors(save) },
  })
  return (
    <form.AppForm>
      <form.Form>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

function StepForm({ save }: { save: () => Promise<unknown> }): ReactElement {
  const [step, setStep] = useState(1)
  const form = useAppForm({
    defaultValues: { name: 'checkout', plan: 'free' },
    validators: { onSubmitAsync: toSubmitErrors(save) },
  })
  return (
    <form.AppForm>
      <form.Form>
        {step === 1 && (
          <form.AppField name="plan">
            {(f) => <f.FormField label="Plan">{(bind) => <Input {...bind} />}</f.FormField>}
          </form.AppField>
        )}
        <button type="button" onClick={() => setStep(step === 1 ? 2 : 1)}>
          Step
        </button>
        <form.Footer actions={[{ label: 'Save', primary: true }]} />
      </form.Form>
    </form.AppForm>
  )
}

describe('a server field error that no field shows', () => {
  test('a field of another step does not hold the next Save', async () => {
    let calls = 0
    const save = (): Promise<unknown> => {
      calls++
      return Promise.reject({ detail: 'Refused', fieldErrors: { plan: 'Pick a plan' } })
    }
    const view = render(<StepForm save={save} />)
    fireEvent.click(view.getByRole('button', { name: 'Step' }))
    const button = view.getByRole('button', { name: 'Save' })
    fireEvent.click(button)
    await waitFor(() => expect(calls).toBe(1))
    await waitFor(() => expect(button.getAttribute('aria-busy')).not.toBe('true'))
    fireEvent.click(button)
    await waitFor(() => expect(calls).toBe(2))
  })

  test('becomes the form message, and Save submits again', async () => {
    let calls = 0
    const save = (): Promise<unknown> => {
      calls++
      return Promise.reject({ detail: 'Refused', fieldErrors: { nope: 'Name taken' } })
    }
    const view = render(<UnknownFieldForm save={save} />)
    const button = view.getByRole('button', { name: 'Save' })
    fireEvent.click(button)
    expect(await view.findByText('Name taken')).toBeDefined()
    expect(view.queryByText('Refused')).toBeNull()
    await waitFor(() => expect(button.getAttribute('aria-busy')).not.toBe('true'))
    fireEvent.click(button)
    await waitFor(() => expect(calls).toBe(2))
  })
})

describe('createAppForm', () => {
  test('labelHidden hides the label and never reaches the control', () => {
    const { container } = render(<HiddenLabelForm />)
    const frame = container.querySelector('[data-slot="field"]')
    expect(frame?.className).toContain('*:data-[slot=field-label]:sr-only')
    expect(container.querySelector('output')?.getAttribute('data-label-hidden')).toBe('false')
  })
})
