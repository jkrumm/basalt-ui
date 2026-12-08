/** Twenty dated items over ninety days draw on the shipped axis seam: a dot each, ticks at dates. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { DatedAxis } from './dated-axis'

afterEach(cleanup)

const NOW = new Date('2026-12-08T12:00:00Z')
const ITEMS = Array.from({ length: 20 }, (_, i) => ({
  id: `i${i}`,
  title: `Item ${i + 1}`,
  at: new Date(NOW.getTime() + (i + 1) * 4.5 * 86_400_000),
}))

describe('dated-axis recipe', () => {
  test('a dot per item and ticks at dates from now to the end', () => {
    const { container } = render(<DatedAxis items={ITEMS} now={NOW} label="Schedule" />)
    const dots = [...container.querySelectorAll<HTMLElement>('.rounded-full')]
    expect(dots).toHaveLength(20)
    const at = dots.map((d) => Number.parseFloat(d.style.getPropertyValue('--at')))
    expect(Math.max(...at)).toBeCloseTo(100, 5)
    const ticks = [...(container.querySelector('.border-t')?.children ?? [])].map(
      (t) => t.textContent,
    )
    expect(ticks.length).toBeGreaterThan(3)
    expect(ticks[0]).toBe('Dec 8')
    expect(ticks.at(-1)).toBe('Mar 8')
  })
})
