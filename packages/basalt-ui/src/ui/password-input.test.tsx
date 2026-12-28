import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Field } from './field'
import { PasswordInput, passwordInputParts } from './password-input'

afterEach(cleanup)

const input = (root: ParentNode): HTMLInputElement =>
  root.querySelector('[data-slot="password-input-control"]') as HTMLInputElement

describe('password-input', () => {
  test('server render keeps the slots', () => {
    const html = renderToString(<PasswordInput aria-label="Password" />)
    for (const part of Object.values(passwordInputParts)) {
      expect(html).toContain(`data-slot="${part}"`)
    }
  })

  test('the toggle shows the text and hides it again', () => {
    const { container, getByRole } = render(<PasswordInput aria-label="Password" />)
    expect(input(container).type).toBe('password')
    fireEvent.click(getByRole('button'))
    expect(input(container).type).toBe('text')
    fireEvent.click(getByRole('button'))
    expect(input(container).type).toBe('password')
  })

  test('takes the name, description and error of a Field', () => {
    const { getByLabelText } = render(
      <Field label="Secret" description="Eight or more." error="Too short" name="secret">
        <PasswordInput autoComplete="new-password" />
      </Field>,
    )
    const control = getByLabelText('Secret') as HTMLInputElement
    expect(control.name).toBe('secret')
    expect(control.getAttribute('aria-invalid')).toBe('true')
    const described = (control.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(['Eight or more.', 'Too short'])
  })

  test('reports the typed text', () => {
    const seen: string[] = []
    const { container } = render(
      <PasswordInput aria-label="Password" onValueChange={(next) => seen.push(next)} />,
    )
    fireEvent.input(input(container), { target: { value: 'abc' } })
    expect(seen).toEqual(['abc'])
  })
})
