import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { StatCell } from './stat-cell'
import type { StatCellProps } from './stat-cell'
import { StatGroup } from './stat-group'

afterEach(cleanup)

const THREE: StatCellProps[] = [
  { title: 'Open', value: 4 },
  { title: 'Done', value: 12 },
  { title: 'Late', value: 1 },
]

const tiles = (cells: readonly StatCellProps[]): HTMLElement =>
  render(
    <StatGroup variant="tiles" label="Numbers">
      {cells.map((cell) => (
        <StatCell key={cell.title} {...cell} />
      ))}
    </StatGroup>,
  ).getByRole('group', { name: 'Numbers' })

const rowOf = (cells: readonly StatCellProps[]): number =>
  Number.parseFloat(tiles(cells).style.getPropertyValue('--basalt-tiles-row') || 'NaN')

describe('three tiles', () => {
  test('name the width that holds them in one row, wider for longer figures', () => {
    const short = rowOf(THREE)
    cleanup()
    const long = rowOf(THREE.map((cell) => ({ ...cell, value: 1_234_567, unit: 'ms' })))
    expect(short).toBeGreaterThan(0)
    expect(long).toBeGreaterThan(short)
  })

  test('leave two, four and metered cells on the two-track grid', () => {
    const others: StatCellProps[][] = [
      THREE.slice(0, 2),
      [...THREE, { title: 'New', value: 2 }],
      THREE.map((cell) => ({ ...cell, meter: { sentence: 'Of 20', value: 4, max: 20 } })),
    ]
    for (const cells of others) {
      expect(rowOf(cells)).toBeNaN()
      cleanup()
    }
  })
})

describe('a status with a hidden label', () => {
  const status = { tone: 'good', label: 'Success', labelHidden: true } as const

  test('draws the tone dot and keeps the word for a screen reader', () => {
    const { container } = render(<StatCell title="Runs" value={12} status={status} />)
    const mark = container.querySelector('[data-slot="stat-status"]')
    expect(mark?.getAttribute('data-tone')).toBe('good')
    expect(mark?.querySelector('.sr-only')?.textContent).toBe('Success')
    expect(mark?.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })
})
