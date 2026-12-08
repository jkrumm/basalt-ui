import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { FactRow, FactsProps } from './index'
import { Facts } from './facts'

afterEach(cleanup)

const ROWS = [
  { label: 'Version', value: '1.4.0' },
  { label: 'Outcome', value: <b>Succeeded</b> },
  { label: 'Duration', value: '42 s' },
]

describe('Facts', () => {
  test('renders a dl with one term and one description per row, in order', () => {
    const { container } = render(<Facts rows={ROWS} />)
    const list = container.querySelector('dl')
    expect(list).not.toBeNull()
    expect([...list!.querySelectorAll('dt')].map((el) => el.textContent)).toEqual([
      'Version',
      'Outcome',
      'Duration',
    ])
    expect([...list!.querySelectorAll('dd')].map((el) => el.textContent)).toEqual([
      '1.4.0',
      'Succeeded',
      '42 s',
    ])
  })

  test('a value may be a node', () => {
    const { container } = render(<Facts rows={ROWS} />)
    expect(container.querySelector('dd b')?.textContent).toBe('Succeeded')
  })

  test('stacked puts each label above its value, in at most the asked columns', () => {
    const { container, rerender } = render(<Facts rows={ROWS} layout="stacked" />)
    const row = (): Element => container.querySelector('[data-slot="facts-row"]')!
    expect(row().className).toContain('flex-col')
    expect(container.querySelector('dl')?.className).toContain('@regular:grid-cols-3')
    rerender(<Facts rows={ROWS} layout="stacked" columns={2} />)
    expect(container.querySelector('dl')?.className).not.toContain('grid-cols-3')
  })

  test('no rows renders an empty list', () => {
    const { container } = render(<Facts rows={[]} />)
    expect(container.querySelector('dl')?.children).toHaveLength(0)
  })

  test('the columns key on the container: one column, two from the regular tier, no viewport query', () => {
    const { container } = render(<Facts rows={ROWS} />)
    expect(container.querySelector('[data-slot="facts"]')?.className).toContain('@container')
    const grid = container.querySelector('dl')!.className
    expect(grid).toContain('grid-cols-[auto_minmax(0,1fr)]')
    expect(grid).toContain('@regular:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]')
    expect(grid).not.toMatch(/(^|\s)(sm|md|lg|xl):/)
  })
})

test('the row and props types come from the page barrel', () => {
  const row = { label: 'Version', value: '1.4.0' } satisfies FactRow
  const props = { rows: [row] } satisfies FactsProps
  expect(props.rows).toHaveLength(1)
})

test('figures sizes itself to its figures: no containment, no grid, right-aligned mono values', () => {
  const { container } = render(<Facts rows={ROWS} layout="figures" />)
  const root = container.querySelector('[data-slot="facts"]')!
  expect(root.className).not.toContain('@container')
  expect(root.className).toContain('w-max')
  expect(container.querySelector('dl')?.className).toContain('text-end')
  expect(container.querySelector('dd')?.className).toContain('font-mono')
  expect(container.querySelector('[data-slot="facts-row"]')?.className).toContain('flex-col')
})

test('inline is one wrapping line, each value running on from its label', () => {
  const { container } = render(<Facts rows={ROWS} layout="inline" />)
  expect(container.querySelector('dl')?.className).toContain('flex-wrap')
  const row = container.querySelector('[data-slot="facts-row"]')!
  expect(row.className).toContain('items-baseline')
  expect(row.className).not.toContain('flex-col')
})
