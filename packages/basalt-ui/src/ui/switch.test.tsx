import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Switch, switchParts, switchVariants } from './switch'

afterEach(cleanup)

describe('switch module', () => {
  test('renders with no provider; the root carries data-slot and switchParts lists it', () => {
    const { container } = render(<Switch aria-label="Notifications" />)
    const slots = [...container.querySelectorAll('[data-slot]')].map((el) =>
      el.getAttribute('data-slot'),
    )
    // The thumb and the form input carry UI SDK's own slots.
    expect(slots).toEqual([...Object.values(switchParts), 'switch-thumb', 'switch-input'])
    expect(container.querySelector('[role="switch"]')?.getAttribute('data-slot')).toBe('switch')
  })

  test('server render keeps the slot', () => {
    expect(renderToString(<Switch aria-label="On" />)).toContain('data-slot="switch"')
  })

  test('a press toggles it and reports the next value', () => {
    const seen: boolean[] = []
    const { getByRole } = render(
      <Switch aria-label="On" onCheckedChange={(next) => seen.push(next)} />,
    )
    const el = getByRole('switch')
    expect(el.getAttribute('aria-checked')).toBe('false')
    // A native button: the browser turns Space into this click.
    expect(el.tagName).toBe('BUTTON')
    fireEvent.click(el)
    expect(seen).toEqual([true])
    expect(el.getAttribute('aria-checked')).toBe('true')
  })

  test('a click toggles it and a disabled switch ignores one', () => {
    const seen: boolean[] = []
    const { getByRole, rerender } = render(
      <Switch aria-label="On" onCheckedChange={(next) => seen.push(next)} />,
    )
    fireEvent.click(getByRole('switch'))
    rerender(<Switch aria-label="On" disabled onCheckedChange={(next) => seen.push(next)} />)
    fireEvent.click(getByRole('switch'))
    expect(seen).toEqual([true])
  })
})

describe('switch track under forced colors', () => {
  test('the thumb has a border in the system color and fills when on', () => {
    const { container } = render(<Switch aria-label="On" defaultChecked />)
    const thumb = container.querySelector('[data-slot="switch"] > span')?.className
    expect(thumb).toContain('forced-colors:border-current')
    expect(thumb).toContain('forced-colors:data-checked:bg-[CanvasText]')
  })

  test('the track has a 1px transparent border that forced colors paint, with a 1px inset so the thumb stays put', () => {
    const tokens = switchVariants().split(' ')
    expect(tokens).toContain('border')
    expect(tokens).toContain('border-transparent')
    expect(tokens).toContain('p-px')
    const { container } = render(<Switch aria-label="On" />)
    const track = container.querySelector('[data-slot="switch"]')
    expect(track?.className).toContain('border-transparent')
  })
})
