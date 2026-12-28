// oxlint-disable react/jsx-key -- the elements in the table are cases, each rendered alone
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement, ReactNode } from 'react'
import { Checkbox, CheckboxGroup } from './checkbox'
import { CheckboxMatrix } from './checkbox-matrix'
import { Field } from './field'
import { Radio, RadioGroup } from './radio-group'
import { Slider } from './slider'
import { SwatchPicker } from './swatch-picker'
import { Switch } from './switch'

afterEach(cleanup)

/** The pairs a native submit of a form around `control` sends. */
function submitted(control: ReactNode): [string, string][] {
  const { container } = render(<form>{control}</form>)
  const form = container.querySelector('form')!
  return [...new FormData(form)].map(([key, value]) => [key, String(value)])
}

describe('a native form', () => {
  const cases: [string, ReactElement, [string, string][]][] = [
    ['checkbox', <Checkbox name="a" defaultChecked />, [['a', 'on']]],
    ['unchecked checkbox', <Checkbox name="a" />, []],
    ['checkbox with a value', <Checkbox name="a" value="yes" checked />, [['a', 'yes']]],
    ['mixed checkbox', <Checkbox name="a" indeterminate />, []],
    ['switch', <Switch name="s" defaultChecked />, [['s', 'on']]],
    [
      'checkbox group',
      <CheckboxGroup
        name="tags"
        aria-label="Tags"
        defaultValue={['ops', 'qa']}
        options={[
          { value: 'ops', label: 'Ops' },
          { value: 'dev', label: 'Dev' },
          { value: 'qa', label: 'Qa' },
        ]}
      />,
      [
        ['tags', 'ops'],
        ['tags', 'qa'],
      ],
    ],
    [
      'radio group',
      <RadioGroup name="plan" aria-label="Plan" defaultValue="pro">
        <Radio value="free" aria-label="Free" />
        <Radio value="pro" aria-label="Pro" />
      </RadioGroup>,
      [['plan', 'pro']],
    ],
    [
      'radio group of numbers',
      <RadioGroup<number> name="seats" aria-label="Seats" value={5}>
        <Radio value={1} aria-label="One" />
        <Radio value={5} aria-label="Five" />
      </RadioGroup>,
      [['seats', '5']],
    ],
    [
      'swatch picker',
      <SwatchPicker
        name="color"
        aria-label="Color"
        value="good"
        options={[{ value: 'good', label: 'Green' }]}
      />,
      [['color', 'good']],
    ],
    ['slider', <Slider name="v" aria-label="V" defaultValue={30} />, [['v', '30']]],
    [
      'range slider',
      <Slider name="price" aria-label="Price" defaultValue={[20, 80]} />,
      [
        ['price', '20'],
        ['price', '80'],
      ],
    ],
    [
      'matrix',
      <CheckboxMatrix
        name="grant"
        aria-label="Grants"
        rows={[{ id: 'billing', label: 'Billing' }]}
        columns={[{ id: 'admin', label: 'Admin' }]}
        defaultValue={{ billing: ['admin'] }}
      />,
      [['grant[billing]', 'admin']],
    ],
  ]

  test.each(cases)('%s submits its value under its name', (_name, control, pairs) => {
    expect(submitted(control)).toEqual(pairs)
  })

  test('a radio whose value is null is checked on the first render', () => {
    const { getByRole } = render(
      <RadioGroup<string | null> aria-label="Team" value={null}>
        <Radio<string | null> value={null} aria-label="None" />
        <Radio<string | null> value="ops" aria-label="Ops" />
      </RadioGroup>,
    )
    expect(getByRole('radio', { name: 'None' }).getAttribute('aria-checked')).toBe('true')
    expect(getByRole('radio', { name: 'Ops' }).getAttribute('aria-checked')).toBe('false')
    fireEvent.click(getByRole('radio', { name: 'Ops' }))
  })

  test('a parent box is the select-all of its group and shows the dash itself', () => {
    const seen: string[][] = []
    const { getByRole } = render(
      <CheckboxGroup
        aria-label="Tags"
        allValues={['ops', 'dev']}
        defaultValue={['ops']}
        onValueChange={(next) => seen.push(next)}
      >
        <Checkbox parent aria-label="All" />
        <Checkbox value="ops" aria-label="Ops" />
        <Checkbox value="dev" aria-label="Dev" />
      </CheckboxGroup>,
    )
    const all = getByRole('checkbox', { name: 'All' })
    expect(all.getAttribute('aria-checked')).toBe('mixed')
    fireEvent.click(all)
    expect(seen).toEqual([['ops', 'dev']])
    expect(all.getAttribute('aria-checked')).toBe('true')
  })

  test('a number radio reports the number it stands for', () => {
    const seen: number[] = []
    const { getByRole } = render(
      <RadioGroup<number> aria-label="Seats" onValueChange={(next) => seen.push(next)}>
        <Radio value={1} aria-label="One" />
        <Radio value={5} aria-label="Five" />
      </RadioGroup>,
    )
    fireEvent.click(getByRole('radio', { name: 'Five' }))
    expect(seen).toEqual([5])
    expect(getByRole('radio', { name: 'Five' }).getAttribute('aria-checked')).toBe('true')
  })
})

describe('inside a Field', () => {
  test('a disabled field disables every box of a matrix', () => {
    const { getAllByRole, container } = render(
      <form>
        <Field label="Grants" disabled>
          <CheckboxMatrix
            name="grant"
            aria-label="Grants"
            rows={[{ id: 'billing', label: 'Billing' }]}
            columns={[{ id: 'admin', label: 'Admin' }]}
            defaultValue={{ billing: ['admin'] }}
          />
        </Field>
      </form>,
    )
    for (const box of getAllByRole('checkbox')) expect(box.getAttribute('data-disabled')).toBe('')
    expect([...new FormData(container.querySelector('form')!)]).toEqual([])
  })

  test('the field names a switch, describes it and lends it its name', () => {
    const { container, getByRole } = render(
      <form>
        <Field name="alerts" label="Alerts" description="Sent by mail">
          <Switch defaultChecked />
        </Field>
      </form>,
    )
    const control = getByRole('switch', { name: 'Alerts' })
    const described = control.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(described)?.textContent).toBe('Sent by mail')
    expect([...new FormData(container.querySelector('form')!)]).toEqual([['alerts', 'on']])
  })

  test('a disabled field disables a group and each box shows it', () => {
    const { getByRole } = render(
      <Field label="Tags" disabled>
        <CheckboxGroup options={[{ value: 'ops', label: 'Ops' }]} />
      </Field>,
    )
    expect(getByRole('checkbox', { name: 'Ops' }).getAttribute('data-disabled')).not.toBeNull()
  })

  test('an error marks a radio group and its radios invalid', () => {
    const { getByRole } = render(
      <Field label="Plan" error="Pick one">
        <RadioGroup options={[{ value: 'pro', label: 'Pro' }]} />
      </Field>,
    )
    expect(getByRole('radiogroup', { name: 'Plan' }).getAttribute('data-invalid')).toBe('')
    expect(getByRole('radio', { name: 'Pro' }).getAttribute('data-invalid')).toBe('')
    expect(getByRole('radio', { name: 'Pro' }).getAttribute('aria-invalid')).toBe('true')
  })

  test('the field label names a slider thumb', () => {
    const { getByRole } = render(
      <Field label="Volume">
        <Slider defaultValue={30} />
      </Field>,
    )
    expect(getByRole('slider', { name: 'Volume' })).toBeTruthy()
  })
})
