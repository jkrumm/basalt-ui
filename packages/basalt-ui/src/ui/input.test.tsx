import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { Input, inputParts } from './input'
import { PasswordInput } from './password-input'

afterEach(cleanup)

const slots = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

function Mark(props: {
  className?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}): ReactElement {
  return <svg data-testid="mark" className={props.className} aria-hidden={props['aria-hidden']} />
}

describe('input module', () => {
  test('renders with no provider; the bare input carries its slot and no wrapper', () => {
    const { container } = render(<Input aria-label="Name" />)
    expect(slots(container)).toEqual(['input'])
    const input = container.querySelector('input')
    expect(input?.getAttribute('data-slot')).toBe('input')
    expect(input?.parentElement).toBe(container)
  })

  test('with an adornment the wrapper and the input carry their slots; inputParts lists both', () => {
    const { container } = render(<Input aria-label="Name" start={Mark} />)
    expect(slots(container)).toEqual([...inputParts])
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<Input aria-label="Name" />)
    expect(html).toContain('data-slot="input"')
    const adorned = renderToString(<Input aria-label="Name" end="ms" />)
    for (const part of inputParts) expect(adorned).toContain(`data-slot="${part}"`)
  })

  test('size drives the height and does not reach the native size attribute', () => {
    const { getByLabelText } = render(<Input size="sm" aria-label="Qty" />)
    const el = getByLabelText('Qty')
    expect(el.className).toContain('h-6')
    expect(el.hasAttribute('size')).toBe(false)
  })

  test('the heading size draws title type and no field border at rest', () => {
    const { getByLabelText } = render(<Input size="heading" aria-label="Title" />)
    const classes = getByLabelText('Title').className.split(' ')
    expect(classes).toContain('text-lg')
    expect(classes).toContain('word-head')
    expect(classes).toContain('border-transparent')
    expect(classes).not.toContain('border-input')
    expect(classes).not.toContain('bg-field')
  })

  test('mono sets the mono face, bare and inside the group, and stays off the DOM', () => {
    const { getByLabelText } = render(
      <>
        <Input mono aria-label="Bare" />
        <Input mono aria-label="Grouped" end="ms" />
        <Input aria-label="Plain" />
      </>,
    )
    expect(getByLabelText('Bare').className).toContain('font-mono')
    expect(getByLabelText('Grouped').className).toContain('font-mono')
    expect(getByLabelText('Plain').className).not.toContain('font-mono')
    expect(getByLabelText('Bare').hasAttribute('mono')).toBe(false)
  })

  test('PasswordInput takes mono too, and it stays off the DOM', () => {
    const { getByLabelText } = render(<PasswordInput mono aria-label="Token" />)
    expect(getByLabelText('Token').className).toContain('font-mono')
    expect(getByLabelText('Token').hasAttribute('mono')).toBe(false)
  })

  test('is controlled through onValueChange', () => {
    let value = ''
    const { getByLabelText } = render(
      <Input aria-label="Q" onValueChange={(next) => (value = next)} />,
    )
    fireEvent.change(getByLabelText('Q'), { target: { value: 'abc' } })
    expect(value).toBe('abc')
  })

  test('without adornments the className lands on the input and no padding is added', () => {
    const { container } = render(<Input aria-label="Q" className="max-w-xs" />)
    const input = container.querySelector('input')
    expect(input?.className).toContain('max-w-xs')
    expect(input?.className).not.toContain('ps-8')
    expect(input?.className).not.toContain('pe-8')
    expect(container.querySelector('[data-input-group]')).toBeNull()
  })

  test('a start icon is aria-hidden in a non-interactive overlay, and the input is padded for it', () => {
    const { getByTestId, getByLabelText } = render(<Input aria-label="Search" start={Mark} />)
    const icon = getByTestId('mark')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')).toContain('size-icon')
    expect(icon.parentElement?.className).toContain('pointer-events-none')
    expect(icon.parentElement?.className).toContain('start-0')
    expect(getByLabelText('Search').className).toContain('ps-8')
  })

  test('an end adornment sits at the end and the input is padded for it', () => {
    const { getByText, getByLabelText } = render(<Input aria-label="Timeout" end="ms" />)
    expect(getByText('ms').className).toContain('end-0')
    expect(getByLabelText('Timeout').className).toContain('pe-8')
  })

  test('the measured end padding goes away with the end slot', () => {
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get: () => 60,
    })
    try {
      const { getByLabelText, rerender } = render(<Input aria-label="Q" start={Mark} end="ms" />)
      expect(getByLabelText('Q').style.paddingInlineEnd).toBe('60px')
      rerender(<Input aria-label="Q" start={Mark} />)
      expect(getByLabelText('Q').style.paddingInlineEnd).toBe('')
    } finally {
      if (width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width)
      else Reflect.deleteProperty(HTMLElement.prototype, 'offsetWidth')
    }
  })

  test('with an adornment the className moves to the wrapper, not the input', () => {
    const { container, getByLabelText } = render(
      <Input aria-label="Search" start={Mark} className="max-w-xs" />,
    )
    expect(container.querySelector('[data-input-group]')?.className).toContain('max-w-xs')
    expect(getByLabelText('Search').className).not.toContain('max-w-xs')
  })

  test('a read-only input carries the read-only look on the input itself', () => {
    const { getByLabelText } = render(<Input aria-label="Code" readOnly defaultValue="abc" />)
    const el = getByLabelText('Code')
    expect(el.hasAttribute('readonly')).toBe(true)
    expect(el.className).toContain('[&[readonly]]:bg-transparent')
    expect(el.className).toContain('[&[readonly]]:border-border')
    expect(el.className).toContain('[&[readonly]]:cursor-default')
  })
})

test('an end that appears while typing keeps the same focused field', () => {
  const field = (end?: string) => <Input aria-label="Q" end={end} />
  const { getByLabelText, rerender } = render(field(undefined))
  const input = getByLabelText('Q')
  input.focus()
  rerender(field('ms'))
  expect(getByLabelText('Q')).toBe(input)
  expect(document.activeElement).toBe(input)
})
