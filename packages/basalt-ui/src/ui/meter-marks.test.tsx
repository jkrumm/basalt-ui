import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Meter } from './meter'

afterEach(cleanup)

const bands = (el: ParentNode): (string | null)[] =>
  [...el.querySelectorAll('[data-meter-band]')].map((rect) => rect.getAttribute('width'))

describe('Meter marks', () => {
  test('an outlined part has the tone as its border and no fill, in the track and the key', () => {
    const { container } = render(
      <Meter
        sentence="Plan"
        legend
        parts={[
          { label: 'In work', value: 1, tone: 'accent' },
          { label: 'Ready', value: 1, tone: 'accent', outline: true },
        ]}
      />,
    )
    const ready = container.querySelector('[data-part="Ready"]')!
    expect(ready.hasAttribute('data-outline')).toBe(true)
    expect(ready.className).toContain('border-brand')
    expect(ready.className).not.toContain('bg-brand')
    const dots = container.querySelectorAll('[data-meter-legend] .rounded-full')
    expect(dots[0]!.className).toContain('bg-brand')
    expect(dots[1]!.className).toContain('border-brand')
  })

  test('bands split the track at their ends, behind the bar and the target', () => {
    const { container } = render(
      <Meter sentence="Supply" value={10} max={40} bands={[10, 20]} target={20} />,
    )
    expect(bands(container)).toEqual(['25%', '25%', '50%'])
    expect(container.querySelector('[data-fill]')).not.toBeNull()
    expect(container.querySelector('[data-meter-target]')).not.toBeNull()
    expect(container.querySelector('[data-meter-over]')).toBeNull()
  })

  test('a value past max adds the caret and keeps the true number', () => {
    const { container, getByRole, rerender } = render(
      <Meter sentence="Supply" value={45} max={30} bands={[10]} />,
    )
    expect(container.querySelector('[data-meter-over]')).not.toBeNull()
    expect(getByRole('meter').getAttribute('aria-valuetext')).toBe('45')
    rerender(<Meter bare sentence="Supply" value={31} max={30} />)
    expect(container.querySelector('[data-meter-over]')).not.toBeNull()
    rerender(<Meter sentence="Supply" value={30} max={30} />)
    expect(container.querySelector('[data-meter-over]')).toBeNull()
  })
})
