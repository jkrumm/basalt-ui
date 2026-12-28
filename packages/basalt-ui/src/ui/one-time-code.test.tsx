import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { OneTimeCode, oneTimeCodeParts } from './one-time-code'

afterEach(cleanup)

function Code(props: {
  onComplete?: (v: string) => void
  invalid?: boolean
  onBlur?: () => void
  length?: number
}): ReactElement {
  const [value, setValue] = useState('')
  return (
    <>
      <OneTimeCode
        aria-label="Verification code"
        value={value}
        onValueChange={setValue}
        {...(props.onComplete !== undefined && { onComplete: props.onComplete })}
        {...(props.onBlur !== undefined && { onBlur: props.onBlur })}
        {...(props.length !== undefined && { length: props.length })}
        aria-invalid={props.invalid ?? false}
      />
      <output>{value}</output>
    </>
  )
}

const codeInput = (root: ParentNode): HTMLInputElement =>
  root.querySelector<HTMLInputElement>('[data-slot="otp-input-control"]') as HTMLInputElement

const boxes = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot="otp-input-slot"]')].map((el) => el.textContent ?? '')

describe('one-time-code', () => {
  test('renders one named input over a box per character', () => {
    const { container, getByRole } = render(<Code />)
    expect(boxes(container)).toHaveLength(6)
    expect(getByRole('textbox', { name: 'Verification code' })).toBe(codeInput(container))
  })

  test('the input asks the platform for the code and opens the digit keypad', () => {
    const { container } = render(<Code />)
    expect(codeInput(container).getAttribute('autocomplete')).toBe('one-time-code')
    expect(codeInput(container).getAttribute('inputmode')).toBe('numeric')
  })

  test('autoFocus focuses the input on mount', () => {
    const { container } = render(
      <OneTimeCode
        aria-label="Verification code"
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- exercises the opt-in focus contract
        autoFocus
      />,
    )
    expect(document.activeElement === codeInput(container)).toBe(true)
  })

  test('does not take focus by default', () => {
    const { container } = render(<OneTimeCode aria-label="Verification code" />)
    expect(document.activeElement === codeInput(container)).toBe(false)
  })

  test('a whole code arrives as one change, fills every box and completes once', () => {
    const done: string[] = []
    const { container } = render(<Code onComplete={(v) => done.push(v)} />)
    fireEvent.input(codeInput(container), { target: { value: '123456' } })
    expect(boxes(container).join('')).toBe('123456')
    expect(done).toEqual(['123456'])
  })

  test('length sets the boxes, and letters are rejected by the numeric default', () => {
    const { container } = render(<Code length={4} />)
    fireEvent.input(codeInput(container), { target: { value: 'ab' } })
    expect(boxes(container).join('')).toBe('')
    fireEvent.input(codeInput(container), { target: { value: '98' } })
    expect(boxes(container)).toHaveLength(4)
    expect(boxes(container).join('')).toBe('98')
  })

  test('mask hides the characters', () => {
    const { container } = render(<OneTimeCode aria-label="PIN" mask defaultValue="12" />)
    expect(boxes(container).join('')).toBe('••')
  })

  test('aria-invalid marks the input', () => {
    const { container } = render(<Code invalid />)
    expect(codeInput(container).getAttribute('aria-invalid')).toBe('true')
  })

  test('onBlur fires when focus leaves the code', () => {
    let blurs = 0
    const { container } = render(<Code onBlur={() => blurs++} />)
    fireEvent.blur(codeInput(container), { relatedTarget: document.body })
    expect(blurs).toBe(1)
  })

  test('server render keeps the slots', () => {
    const html = renderToString(<Code />)
    for (const part of Object.values(oneTimeCodeParts)) {
      expect(html).toContain(`data-slot="${part}"`)
    }
  })
})
