import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Fieldset,
  FieldsetLegend,
  Form,
  fieldParts,
} from './field'
import { Checkbox } from './checkbox'
import { Input } from './input'
import { RadioGroup } from './radio-group'
import { NumberField } from './number-field'
import { Select } from './select'
import { Switch } from './switch'
import { TagInput } from './tag-input'

afterEach(cleanup)

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('field module', () => {
  test('renders with no provider; every part carries data-slot and fieldParts lists them', () => {
    const { container } = render(
      <Form>
        <Fieldset>
          <FieldsetLegend>Billing</FieldsetLegend>
          <Field label="Name" description="Shown on invoices" error="Required">
            <Input />
          </Field>
          <Field label="Standalone">
            <FieldLabel>Own label</FieldLabel>
            <FieldDescription>Own description</FieldDescription>
            <FieldError match>Own error</FieldError>
          </Field>
        </Fieldset>
      </Form>,
    )
    expect([...new Set(slots(container))].toSorted()).toEqual(
      [...Object.values(fieldParts), 'input'].toSorted(),
    )
    expect(container.querySelector('form')?.getAttribute('data-slot')).toBe('form')
    expect(container.querySelector('fieldset')?.getAttribute('data-slot')).toBe('field-set')
    expect(container.querySelector('[data-slot="field-legend"]')).not.toBeNull()
  })

  test('server render keeps every slot', () => {
    const html = renderToString(
      <Form>
        <Fieldset>
          <FieldsetLegend>Billing</FieldsetLegend>
          <Field label="Name" description="d" error="e">
            <Input />
          </Field>
        </Fieldset>
      </Form>,
    )
    for (const part of Object.values(fieldParts)) expect(html).toContain(`data-slot="${part}"`)
  })

  test('the label names the control and the description and error describe it', () => {
    const { getByLabelText, getByText } = render(
      <Field label="Email" description="We never share it." error="Not an address">
        <Input />
      </Field>,
    )
    const input = getByLabelText('Email')
    expect(input.getAttribute('data-slot')).toBe('input')
    const described = (input.getAttribute('aria-describedby') ?? '').split(' ')
    expect(described).toContain(getByText('We never share it.').id)
    expect(described).toContain(getByText('Not an address').id)
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  test('without an error nothing is invalid and no error part renders', () => {
    const { getByLabelText, container } = render(
      <Field label="Email">
        <Input />
      </Field>,
    )
    expect(getByLabelText('Email').getAttribute('aria-invalid')).toBeNull()
    expect(container.querySelector('[data-slot="field-error"]')).toBeNull()
    expect(container.querySelector('[data-slot="field-description"]')).toBeNull()
  })

  test('className merges onto the part', () => {
    const { container } = render(
      <Field label="Name" className="max-w-sm">
        <Input />
      </Field>,
    )
    const root = container.querySelector('[data-slot="field"]')
    expect(root?.className).toContain('max-w-sm')
    expect(root?.className).toContain('flex-col')
  })

  test('a Form submits the collected values', () => {
    let values: unknown
    const { container } = render(
      <Form onFormSubmit={(next) => (values = next)}>
        <Field label="Name">
          <Input name="name" defaultValue="Ada" />
        </Field>
      </Form>,
    )
    fireEvent.submit(container.querySelector('form')!)
    expect(values).toEqual({ name: 'Ada' })
  })
  test('a Form collects typed values, those of controls with no text input of their own too', () => {
    let values: unknown
    const { container } = render(
      <Form onFormSubmit={(next) => (values = next)}>
        <Field label="Count" name="count">
          <NumberField defaultValue={3} />
        </Field>
        <Field label="Live" name="live">
          <Switch defaultChecked />
        </Field>
        <Field label="Stage" name="stage">
          <Select aria-label="Stage" options={[{ value: 'a', label: 'Alpha' }]} defaultValue="a" />
        </Field>
      </Form>,
    )
    fireEvent.submit(container.querySelector('form')!)
    expect(values).toEqual({ count: 3, live: true, stage: 'a' })
  })

  test('a disabled Fieldset disables its controls and submits none of their values', () => {
    const seen: unknown[] = []
    const { container } = render(
      <Form onFormSubmit={(values) => seen.push(values)}>
        <Fieldset disabled>
          <Switch name="live" aria-label="Live" defaultChecked />
          <TagInput name="tags" aria-label="Tags" defaultValue={['a']} />
        </Fieldset>
        <Input name="note" aria-label="Note" defaultValue="n" />
      </Form>,
    )
    fireEvent.submit(container.querySelector('form')!)
    expect(seen).toEqual([{ note: 'n' }])
  })

  test('a server error on tags shows by name alone and goes once a tag is added', () => {
    const { getByLabelText, queryByText } = render(
      <Form errors={{ emails: 'Required' }}>
        <Field label="Emails">
          <TagInput name="emails" />
          <FieldError />
        </Field>
      </Form>,
    )
    expect(queryByText('Required')).not.toBeNull()
    fireEvent.input(getByLabelText('Emails'), { target: { value: 'a@b.c,' } })
    expect(queryByText('Required')).toBeNull()
  })

  test('a server error that comes with a new value of the same control still shows', () => {
    const form = (tags: string[], errors?: Record<string, string>) => (
      <Form {...(errors !== undefined && { errors })}>
        <Field name="emails" label="Emails">
          <TagInput value={tags} />
          <FieldError />
        </Field>
      </Form>
    )
    const { rerender, queryByText } = render(form(['A@b.c']))
    rerender(form(['a@b.c'], { emails: 'Taken' }))
    expect(queryByText('Taken')).not.toBeNull()
  })

  test('a press on a control with no native event drops the server error', () => {
    for (const [role, control] of [
      ['switch', <Switch key="s" aria-label="X" />],
      ['checkbox', <Checkbox key="c" aria-label="X" />],
      ['radio', <RadioGroup key="r" aria-label="X" options={[{ value: 'a', label: 'A' }]} />],
    ] as const) {
      const view = render(
        <Form errors={{ x: 'Required' }}>
          <Field name="x" label="X">
            {control}
            <FieldError />
          </Field>
        </Form>,
      )
      expect(view.queryByText('Required')).not.toBeNull()
      fireEvent.click(view.getByRole(role))
      expect(view.queryByText('Required')).toBeNull()
      cleanup()
    }
  })

  test('a Form shows the errors of a field by name until it is edited', () => {
    const { getByLabelText, queryByText } = render(
      <Form errors={{ email: 'Already used' }}>
        <Field label="Email">
          <Input name="email" defaultValue="a@example.com" />
          <FieldError />
        </Field>
      </Form>,
    )
    const control = getByLabelText('Email')
    expect(queryByText('Already used')).not.toBeNull()
    expect(control.getAttribute('aria-invalid')).toBe('true')
    fireEvent.input(control, { target: { value: 'b@example.com' } })
    expect(queryByText('Already used')).toBeNull()
  })

  test('an invalid submit is stopped, shows the browser message and focuses the control', () => {
    let submitted = false
    const { container, getByLabelText } = render(
      <Form onFormSubmit={() => (submitted = true)}>
        <Field label="Name" name="name">
          <Input required />
          <FieldError match="valueMissing">Name it</FieldError>
        </Field>
      </Form>,
    )
    fireEvent.submit(container.querySelector('form')!)
    expect(submitted).toBe(false)
    expect(container.textContent).toContain('Name it')
    expect(document.activeElement).toBe(getByLabelText('Name'))
  })

  test('a Select in a Field takes its name, description and error', () => {
    const { container, getByLabelText } = render(
      <Field label="Stage" description="Where it stands." error="Pick a stage." name="stage">
        <Select aria-label="Stage" options={[{ value: 'a', label: 'Alpha' }]} />
      </Field>,
    )
    const trigger = getByLabelText('Stage')
    expect(trigger.getAttribute('data-slot')).toBe('select-trigger')
    const described = (trigger.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(['Where it stands.', 'Pick a stage.'])
    expect(trigger.getAttribute('aria-invalid')).toBe('true')
    expect(container.querySelector('[name="stage"]')).not.toBeNull()
  })
})
