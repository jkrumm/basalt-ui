import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, test } from 'bun:test'
import { CheckboxMatrix } from './checkbox-matrix'
import { Field, FieldError, Fieldset, Form } from './field'
import { FileUpload } from './file-upload'
import { Input } from './input'
import { NumberField } from './number-field'
import { OneTimeCode } from './one-time-code'
import { QuickPicks } from './quick-picks'
import { Slider } from './slider'

afterEach(cleanup)

const ids = (root: Element) => [...root.querySelectorAll('[id]')].map((el) => el.id)

test('matrix boxes and quick picks take no id, label or name of the surrounding field', () => {
  const view = render(
    <Field label="Grants" name="g">
      <Input />
      <QuickPicks aria-label="Picks" value="a" options={[{ value: 'a', label: 'A' }]} />
      <CheckboxMatrix
        aria-label="M"
        rowToggles
        columnToggles
        rows={[{ id: 'r', label: 'R' }]}
        columns={[{ id: 'c', label: 'C' }]}
        value={{}}
        onValueChange={() => {}}
      />
    </Field>,
  )
  const all = ids(view.container)
  expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([])
  expect([...view.container.querySelectorAll('[name="g"]')].length).toBe(1)
  expect(view.getByLabelText('Grants').tagName).toBe('INPUT')
})

test('a disabled fieldset reaches the file zone and the quick picks', () => {
  const view = render(
    <Fieldset disabled>
      <Field label="Docs">
        <FileUpload />
      </Field>
      <QuickPicks aria-label="Picks" value="a" options={[{ value: 'a', label: 'A' }]} />
    </Fieldset>,
  )
  const off = (name: string) =>
    view.container.querySelector(`[data-slot="${name}"], [data-name="${name}"]`)
  const zone = view.container.querySelector('[data-file-upload="zone"]')
  expect(zone?.getAttribute('aria-disabled')).toBe('true')
  expect(off('quick-picks')?.hasAttribute('data-disabled')).toBe(true)
})

test('a control that mounts after its field still shows the server error', async () => {
  const form = (loaded: boolean) => (
    <Form errors={{ email: 'Taken' }}>
      <Field label="Email">
        {loaded && <Input name="email" />}
        <FieldError />
      </Field>
    </Form>
  )
  const view = render(form(false))
  view.rerender(form(true))
  expect(await view.findByText('Taken')).not.toBeNull()
})

test('both thumbs of a range take the label and the invalid state of the field', () => {
  const view = render(
    <Field label="Price" error="Pick one">
      <Slider defaultValue={[20, 80]} />
    </Field>,
  )
  const label = view.getByText('Price').id
  const thumbs = [...view.container.querySelectorAll('input[type="range"]')]
  expect(
    thumbs.map((e) => [e.getAttribute('aria-invalid'), e.getAttribute('aria-labelledby')]),
  ).toEqual([
    ['true', label],
    ['true', label],
  ])
})

test('a masked code stays a password input while typing', async () => {
  const view = render(<OneTimeCode mask aria-label="PIN" />)
  const input = view.getByLabelText('PIN') as HTMLInputElement
  expect(input.type).toBe('password')
  fireEvent.input(input, { target: { value: '12' } })
  // The mask's observer runs as a microtask.
  await Promise.resolve()
  expect(input.type).toBe('password')
})

test('a number typed in the digits of its locale stays as typed', () => {
  const view = render(<NumberField aria-label="N" locale="ar-EG" />)
  const input = view.getByLabelText('N') as HTMLInputElement
  const text = new Intl.NumberFormat('ar-EG').format(2.5)
  fireEvent.input(input, { target: { value: text } })
  fireEvent.focusOut(input)
  expect(input.value).toBe(text)
})
