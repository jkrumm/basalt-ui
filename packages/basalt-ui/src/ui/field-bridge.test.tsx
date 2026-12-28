import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { Form } from '@base-ui/react/form'
import { afterEach, describe, expect, test } from 'bun:test'
import { Autocomplete, AutocompleteInput } from './combobox'
import { Field } from './field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'

afterEach(cleanup)

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
]

const trigger = (): HTMLElement =>
  document.querySelector('[data-slot="select-trigger"]') as HTMLElement

/** The text of the elements an idref list names. */
const textOf = (element: HTMLElement, attribute: string): string =>
  (element.getAttribute(attribute) ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')
    .trim()

describe('a UI SDK Select in a Base UI Field', () => {
  test('takes the name, description, error and invalid state', async () => {
    render(
      <Field label="Stage" description="Where it stands." error="Pick a stage." name="stage">
        <Select aria-label="own" options={OPTIONS} defaultValue="a" />
      </Field>,
    )
    await waitFor(() => expect(textOf(trigger(), 'aria-describedby')).toContain('Pick a stage.'))
    expect(textOf(trigger(), 'aria-describedby')).toContain('Where it stands.')
    expect(trigger().getAttribute('aria-invalid')).toBe('true')
    expect(trigger().getAttribute('data-invalid')).toBe('')
    expect(document.querySelector('input[name="stage"], textarea[name="stage"]')).not.toBeNull()
  })

  test('the label names the trigger and points at its id', async () => {
    render(
      <Field label="Stage">
        <Select aria-label="own" options={OPTIONS} />
      </Field>,
    )
    await waitFor(() => expect(textOf(trigger(), 'aria-labelledby')).toBe('Stage'))
    expect(document.querySelector('label')?.getAttribute('for')).toBe(trigger().id)
  })

  test('is disabled by a disabled field and by a native fieldset', () => {
    const { unmount } = render(
      <Field label="Stage" disabled>
        <Select aria-label="Stage" options={OPTIONS} />
      </Field>,
    )
    expect(trigger().matches(':disabled')).toBe(true)
    unmount()
    render(
      <fieldset disabled>
        <Field label="Stage">
          <Select aria-label="Stage" options={OPTIONS} />
        </Field>
      </fieldset>,
    )
    expect(trigger().matches(':disabled')).toBe(true)
  })

  test('a required select with no value stops the submit and turns invalid', async () => {
    let submitted = false
    render(
      <Form onFormSubmit={() => (submitted = true)}>
        <Field label="Stage" name="stage">
          <Select aria-label="Stage" options={OPTIONS} required />
        </Field>
        <button type="submit">Save</button>
      </Form>,
    )
    expect(trigger().getAttribute('aria-invalid')).toBeNull()
    fireEvent.click(document.querySelector('button[type="submit"]') as Element)
    await waitFor(() => expect(trigger().getAttribute('aria-invalid')).toBe('true'))
    expect(submitted).toBe(false)
  })

  test('`required` holds for a trigger wrapped in an element of its own', async () => {
    let submitted = false
    render(
      <Form onFormSubmit={() => (submitted = true)}>
        <Field label="Stage" name="stage">
          <Select required>
            <div>
              <SelectTrigger aria-label="Stage">
                <SelectValue />
              </SelectTrigger>
            </div>
            <SelectContent>
              <SelectItem value="a">Alpha</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <button type="submit">Save</button>
      </Form>,
    )
    fireEvent.click(document.querySelector('button[type="submit"]') as Element)
    await waitFor(() => expect(trigger().getAttribute('aria-invalid')).toBe('true'))
    expect(submitted).toBe(false)
  })

  test('submits its value under the field name with a Base UI Form', async () => {
    let submitted: Record<string, unknown> | undefined
    render(
      <Form onFormSubmit={(values) => (submitted = values)}>
        <Field label="Stage" name="stage">
          <Select aria-label="Stage" options={OPTIONS} defaultValue="b" />
        </Field>
        <button type="submit">Save</button>
      </Form>,
    )
    fireEvent.click(document.querySelector('button[type="submit"]') as Element)
    await waitFor(() => expect(submitted).toEqual({ stage: 'b' }))
  })
})

describe('a UI SDK Autocomplete in a Base UI Field', () => {
  test('a required one with no text stops the submit and turns invalid', async () => {
    let submitted = false
    render(
      <Form onFormSubmit={() => (submitted = true)}>
        <Field label="City" name="city">
          <Autocomplete items={['Kiel']}>
            <AutocompleteInput aria-label="City" required />
          </Autocomplete>
        </Field>
        <button type="submit">Save</button>
      </Form>,
    )
    const input = document.querySelector('[data-name="autocomplete-input"]') as Element
    fireEvent.click(document.querySelector('button[type="submit"]') as Element)
    await waitFor(() => expect(input.getAttribute('aria-invalid')).toBe('true'))
    expect(submitted).toBe(false)
  })
})
