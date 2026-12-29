import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Meter } from './meter'

afterEach(cleanup)

const meter = (value: number) => (
  <Meter sentence={`mini at ${value}`} name="mini" value={value} max={100} ticks={[80]} />
)

describe('meter with a name', () => {
  test('is one inline line: name, track with the tick, value, no number row', () => {
    const { container } = render(meter(54))
    const root = container.querySelector('[data-name="meter"]')!
    expect(root.getAttribute('data-layout')).toBe('inline')
    expect(root.querySelector('[data-meter-name]')?.textContent).toBe('mini')
    expect(root.querySelector('[data-meter-tick]')).not.toBeNull()
    expect(root.querySelector('[data-meter-tick-label]')).toBeNull()
    expect(root.hasAttribute('data-over-limit')).toBe(false)
  })

  test('says it is past its limit', () => {
    const { container } = render(meter(91))
    expect(container.querySelector('[data-over-limit]')).not.toBeNull()
  })
})
