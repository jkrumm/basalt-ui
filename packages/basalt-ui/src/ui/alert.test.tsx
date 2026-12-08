import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Alert, alertParts } from './alert'

afterEach(cleanup)

describe('alert module', () => {
  test('the part carries data-slot and alertParts lists it', () => {
    const { container } = render(<Alert>Saved</Alert>)
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    expect(slots).toEqual([...alertParts])
  })

  test('server render keeps the slot', () => {
    expect(renderToString(<Alert tone="bad">Failed</Alert>)).toContain('data-slot="alert"')
  })

  const roles = [
    ['bad', 'alert'],
    ['warn', 'alert'],
    ['good', 'status'],
    ['info', 'status'],
    ['accent', 'status'],
    ['neutral', 'status'],
  ] as const
  for (const [tone, role] of roles) {
    test(`${tone} is announced as ${role}`, () => {
      const { getByRole } = render(<Alert tone={tone}>Body</Alert>)
      expect(getByRole(role).getAttribute('data-slot')).toBe('alert')
    })
  }

  test('no tone reads as neutral', () => {
    const { getByRole } = render(<Alert>Body</Alert>)
    expect(getByRole('status').className).toContain('bg-selected')
  })

  test('floating is an opaque card over the page: no tint, card radius, overlay shadow', () => {
    const { getByRole } = render(
      <Alert tone="warn" floating>
        Body
      </Alert>,
    )
    const classes = getByRole('alert').className
    expect(classes).toContain('bg-popover')
    expect(classes).toContain('rounded-card')
    expect(classes).toContain('shadow-overlay')
    expect(classes).not.toContain('bg-warn-tint')
    expect(classes).not.toContain('rounded-inset')
  })

  test('inline keeps the tint and the inset radius, with no shadow', () => {
    const { getByRole } = render(<Alert tone="warn">Body</Alert>)
    const classes = getByRole('alert').className
    expect(classes).toContain('bg-warn-tint')
    expect(classes).toContain('rounded-inset')
    expect(classes).not.toContain('shadow-overlay')
  })

  test('title and body are both printed', () => {
    const { getByText } = render(
      <Alert tone="warn" title="Heads up">
        Disk is nearly full
      </Alert>,
    )
    expect(getByText('Heads up')).toBeTruthy()
    expect(getByText('Disk is nearly full')).toBeTruthy()
  })
})
