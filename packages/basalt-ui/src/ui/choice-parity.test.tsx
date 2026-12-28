// oxlint-disable react/jsx-key -- the elements in the table are cases, each rendered alone
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { Checkbox, CheckboxGroup } from './checkbox'
import { CheckboxMatrix } from './checkbox-matrix'
import { Field } from './field'
import { QuickPicks } from './quick-picks'
import { Radio, RadioGroup } from './radio-group'
import { Slider } from './slider'
import { SwatchPicker } from './swatch-picker'
import { Switch } from './switch'

afterEach(cleanup)

const OPTIONS = [{ value: 'ops', label: 'Ops' }]

/**
 * Every choice control with a value picked, under `name`, and what it submits. `outside`: the control
 * has a `form` prop. `QuickPicks` has no `name`: it holds no value of its own.
 */
const CONTROLS: [
  string,
  (props: { form?: string }) => ReactElement,
  [string, string][],
  'outside'?,
][] = [
  ['checkbox', (p) => <Checkbox {...p} name="n" defaultChecked />, [['n', 'on']], 'outside'],
  ['switch', (p) => <Switch {...p} name="n" defaultChecked />, [['n', 'on']], 'outside'],
  [
    'checkbox group',
    (p) => <CheckboxGroup {...p} name="n" options={OPTIONS} defaultValue={['ops']} />,
    [['n', 'ops']],

    'outside',
  ],
  [
    'radio group',
    (p) => <RadioGroup {...p} name="n" options={OPTIONS} defaultValue="ops" />,
    [['n', 'ops']],

    'outside',
  ],
  ['quick picks', () => <QuickPicks aria-label="Q" options={OPTIONS} value="ops" />, []],
  [
    'swatch picker',
    (p) => (
      <SwatchPicker
        {...p}
        name="n"
        aria-label="S"
        value="good"
        options={[{ value: 'good', label: 'Green' }]}
      />
    ),
    [['n', 'good']],
  ],
  ['slider', (p) => <Slider {...p} name="n" defaultValue={30} />, [['n', '30']], 'outside'],
  [
    'range slider',
    (p) => <Slider {...p} name="n" defaultValue={[20, 80]} />,
    [
      ['n', '20'],
      ['n', '80'],
    ],

    'outside',
  ],
  [
    'matrix',
    (p) => (
      <CheckboxMatrix
        {...p}
        name="n"
        aria-label="M"
        rows={[{ id: 'r', label: 'R' }]}
        columns={[{ id: 'c', label: 'C' }]}
        defaultValue={{ r: ['c'] }}
        rowToggles
        columnToggles
      />
    ),
    [['n[r]', 'c']],
  ],
]

const seen: string[] = []

/** A form reset, and the task the library answers it in. */
async function reset(form: HTMLFormElement): Promise<void> {
  await act(async () => {
    form.reset()
    await new Promise((done) => setTimeout(done))
  })
}

const pairs = (form: HTMLFormElement): [string, string][] =>
  [...new FormData(form)].map(([key, value]) => [key, String(value)])

describe.each(CONTROLS)('%s', (_name, control, sent, outside) => {
  test('submits from inside its form', () => {
    const { container } = render(<form>{control({})}</form>)
    expect(pairs(container.querySelector('form')!)).toEqual(sent)
  })

  test.skipIf(outside === undefined)('submits with a form it names from outside', () => {
    const { container } = render(
      <>
        <form id="outside" />
        {control({ form: 'outside' })}
      </>,
    )
    expect(pairs(container.querySelector('form')!)).toEqual(sent)
  })

  test('is disabled whole by a disabled Field and submits nothing', () => {
    const { container } = render(
      <form>
        <Field label="F" disabled>
          {control({})}
        </Field>
      </form>,
    )
    const parts = container.querySelectorAll(
      '[role="checkbox"], [role="switch"], [role="radio"], [role="slider"]',
    )
    expect(parts.length).toBeGreaterThan(0)
    for (const part of parts) {
      const off =
        part.hasAttribute('data-disabled') ||
        part.hasAttribute('disabled') ||
        part.getAttribute('aria-disabled') === 'true'
      expect(off).toBe(true)
    }
    expect(pairs(container.querySelector('form')!)).toEqual([])
  })
})

test.each([
  ['checkbox', <Checkbox name="n" required />],
  ['switch', <Switch name="n" required />],
  ['radio group', <RadioGroup name="n" required options={OPTIONS} />],
  ['checkbox group', <CheckboxGroup name="n" required options={OPTIONS} />],
])('an unpicked required %s holds its form back', (_name, control) => {
  const { container } = render(<form>{control}</form>)
  expect(container.querySelector('form')!.checkValidity()).toBe(false)
})

test('a group nobody picked in checks nothing, an empty-string radio included', () => {
  const { getByRole } = render(
    <RadioGroup aria-label="T">
      <Radio value="" aria-label="Any" />
      <Radio value="ops" aria-label="Ops" />
    </RadioGroup>,
  )
  expect(getByRole('radio', { name: 'Any' }).getAttribute('aria-checked')).toBe('false')
})

test.each([
  ['checkbox', <Checkbox name="n" checked onCheckedChange={() => seen.push('checkbox')} />],
  ['switch', <Switch name="n" checked onCheckedChange={() => seen.push('switch')} />],
  [
    'checkbox group',
    <CheckboxGroup
      name="n"
      options={OPTIONS}
      value={['ops']}
      onValueChange={() => seen.push('group')}
    />,
  ],
  [
    'radio group',
    <RadioGroup name="n" options={OPTIONS} value="ops" onValueChange={() => seen.push('radio')} />,
  ],
  ['slider', <Slider name="n" value={50} onValueChange={() => seen.push('slider')} />],
])('a form reset leaves a controlled %s alone', async (_name, control) => {
  seen.length = 0
  const { container } = render(<form>{control}</form>)
  await reset(container.querySelector('form')!)
  expect(seen).toEqual([])
})

test('a form reset returns an uncontrolled control to its default', async () => {
  const { container } = render(
    <form>
      <RadioGroup name="r" aria-label="R" options={OPTIONS} />
      <CheckboxGroup name="c" aria-label="C" options={OPTIONS} />
      <Switch name="s" aria-label="S" />
    </form>,
  )
  const form = container.querySelector('form')!
  for (const control of form.querySelectorAll('button')) fireEvent.click(control)
  expect(pairs(form)).toHaveLength(3)
  await reset(form)
  expect(pairs(form)).toEqual([])
})

test('a box named only by name is its entry of the group', () => {
  const seen: string[][] = []
  const { getByRole } = render(
    <CheckboxGroup aria-label="T" defaultValue={['ops']} onValueChange={(v) => seen.push(v)}>
      <Checkbox name="ops" aria-label="Ops" />
      <Checkbox name="dev" aria-label="Dev" />
    </CheckboxGroup>,
  )
  expect(getByRole('checkbox', { name: 'Ops' }).getAttribute('aria-checked')).toBe('true')
  fireEvent.click(getByRole('checkbox', { name: 'Dev' }))
  expect(seen).toEqual([['ops', 'dev']])
})

test('a null value checks no radio beside an empty-string one', () => {
  const { getByRole } = render(
    <RadioGroup<string | null> aria-label="T" value={null}>
      <Radio<string | null> value="" aria-label="Any" />
      <Radio<string | null> value="ops" aria-label="Ops" />
    </RadioGroup>,
  )
  expect(getByRole('radio', { name: 'Any' }).getAttribute('aria-checked')).toBe('false')
})

test.each([
  ['slider', <Slider />, 'slider'],
  [
    'matrix',
    <CheckboxMatrix
      aria-label="M"
      rows={[{ id: 'r', label: 'R' }]}
      columns={[{ id: 'c', label: 'C' }]}
      rowToggles
      columnToggles
    />,
    'checkbox',
  ],
  ['switch', <Switch />, 'switch'],
  ['radio group', <RadioGroup options={OPTIONS} />, 'radio'],
  ['checkbox group', <CheckboxGroup options={OPTIONS} />, 'checkbox'],
])('a Field error describes the focused parts of a %s', (_name, control, role) => {
  const { getAllByRole } = render(
    <Field label="F" error="Pick one">
      {control}
    </Field>,
  )
  for (const part of getAllByRole(role)) {
    expect(part.getAttribute('aria-invalid')).toBe('true')
    const described = (part.getAttribute('aria-describedby') ?? '').split(' ')
    expect(described.map((id) => document.getElementById(id)?.textContent)).toContain('Pick one')
  }
})

test('a picked null radio submits an empty value, as a native form reads nothing', () => {
  const { container } = render(
    <form>
      <RadioGroup<string | null> name="n" aria-label="T" value={null}>
        <Radio<string | null> value={null} aria-label="None" />
        <Radio<string | null> value="ops" aria-label="Ops" />
      </RadioGroup>
    </form>,
  )
  expect(pairs(container.querySelector('form')!)).toEqual([['n', '']])
})
