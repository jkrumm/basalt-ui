import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { Checkbox, CheckboxGroup, checkboxParts } from './checkbox'

const describedBy = (el: HTMLElement): string | null => {
  const id = el.getAttribute('aria-describedby')
  return id === null ? null : (document.getElementById(id)?.textContent ?? null)
}

afterEach(cleanup)

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

function Tags(): ReactElement {
  const [value, setValue] = useState<string[]>(['ops'])
  return (
    <CheckboxGroup aria-label="Tags" value={value} onValueChange={setValue}>
      {['ops', 'dev', 'qa'].map((v) => (
        <label key={v}>
          <Checkbox value={v} />
          {`Tag ${v}`}
        </label>
      ))}
    </CheckboxGroup>
  )
}

describe('checkbox module', () => {
  test('renders with no provider; every part carries data-slot and checkboxParts lists them', () => {
    const { container } = render(<Tags />)
    // The inner slots are UI SDK's own; `checkboxParts` lists the public parts.
    const inner = ['checkbox-group-input', 'checkbox-indicator', 'checkbox-input']
    expect([...new Set(slots(container))].toSorted()).toEqual(
      [...Object.values(checkboxParts), ...inner].toSorted(),
    )
    expect(container.querySelector('[role="group"]')?.getAttribute('data-slot')).toBe(
      'checkbox-group',
    )
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<Tags />)
    for (const part of Object.values(checkboxParts)) expect(html).toContain(`data-slot="${part}"`)
  })

  test('the root is a button with role checkbox, named by its label', () => {
    const { getByRole, queryAllByRole } = render(<Tags />)
    const box = getByRole('checkbox', { name: 'Tag dev' })
    expect(box.tagName).toBe('BUTTON')
    expect(queryAllByRole('checkbox')).toHaveLength(3)
  })

  test('a click toggles a group member and reports the list', () => {
    // aria-label, not a wrapping <label>: happy-dom also dispatches the label's own activation click
    const seen: string[][] = []
    const { getByRole } = render(
      <CheckboxGroup aria-label="Tags" defaultValue={['ops']} onValueChange={(v) => seen.push(v)}>
        <Checkbox value="ops" aria-label="ops" />
        <Checkbox value="dev" aria-label="dev" />
      </CheckboxGroup>,
    )
    const dev = getByRole('checkbox', { name: 'dev' })
    expect(dev.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(dev)
    expect(dev.getAttribute('aria-checked')).toBe('true')
    expect(seen).toEqual([['ops', 'dev']])
  })

  test('a lone checkbox reports the next value; indeterminate shows mixed', () => {
    const seen: boolean[] = []
    const { getByRole, rerender } = render(
      <Checkbox aria-label="Agree" onCheckedChange={(next) => seen.push(next)} />,
    )
    fireEvent.click(getByRole('checkbox'))
    expect(seen).toEqual([true])
    rerender(<Checkbox aria-label="Agree" indeterminate />)
    expect(getByRole('checkbox').getAttribute('aria-checked')).toBe('mixed')
  })

  test('the 16 px box is a rounded square: the chip radius, never the control radius', () => {
    const box = render(<Checkbox aria-label="Agree" />).getByRole('checkbox')
    expect(box.className).toContain('rounded-chip')
    expect(box.className).not.toContain('rounded-ctrl')
  })

  test('a disabled checkbox ignores a click', () => {
    const seen: boolean[] = []
    const { getByRole } = render(
      <Checkbox aria-label="Agree" disabled onCheckedChange={(next) => seen.push(next)} />,
    )
    fireEvent.click(getByRole('checkbox'))
    expect(seen).toEqual([])
  })
})

describe('checkbox options', () => {
  test('each checkbox is named by its label and described by its description', () => {
    const { getByRole } = render(
      <CheckboxGroup
        aria-label="Tags"
        options={[
          { value: 'ops', label: 'Ops', description: 'Pages the on-call' },
          { value: 'dev', label: 'Dev' },
        ]}
      />,
    )
    expect(describedBy(getByRole('checkbox', { name: 'Ops' }))).toBe('Pages the on-call')
    expect(getByRole('checkbox', { name: 'Dev' }).getAttribute('aria-describedby')).toBeNull()
  })

  test('a click on the label text toggles the option into the group value', () => {
    const seen: string[][] = []
    const { getByRole, getByText } = render(
      <CheckboxGroup
        aria-label="Tags"
        defaultValue={['ops']}
        onValueChange={(next) => seen.push(next)}
        options={[
          { value: 'ops', label: 'Ops', description: 'Pages the on-call' },
          { value: 'dev', label: 'Dev', description: 'Writes code' },
        ]}
      />,
    )
    fireEvent.click(getByText('Dev'))
    expect(getByRole('checkbox', { name: 'Dev' }).getAttribute('aria-checked')).toBe('true')
    expect(seen).toEqual([['ops', 'dev']])
  })
})

describe('checkbox read-only look', () => {
  test('a read-only checkbox carries the read-only look and the data-readonly attribute', () => {
    const { getByRole } = render(<Checkbox aria-label="Agree" readOnly defaultChecked />)
    const box = getByRole('checkbox', { name: 'Agree' })
    expect(box.getAttribute('data-readonly')).not.toBeNull()
    expect(box.className).toContain('data-readonly:bg-transparent')
    expect(box.className).toContain('data-readonly:text-muted-foreground')
    expect(box.className).toContain('data-readonly:data-checked:bg-transparent')
  })
})
