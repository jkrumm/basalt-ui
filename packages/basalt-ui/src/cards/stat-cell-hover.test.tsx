import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { StatCell } from './stat-cell'

afterEach(cleanup)

const cellClass = (container: HTMLElement): string =>
  container.querySelector<HTMLElement>('[data-slot="stat-cell"]')?.className ?? ''

describe('StatCell hover surface', () => {
  test('a linked cell lifts its surface on hover', () => {
    const { container } = render(
      <StatCell title="Recovery" value={82} href="https://example.com/recovery" />,
    )
    expect(cellClass(container)).toContain('hover:bg-accent')
  })

  test('a pressable cell lifts its surface on hover', () => {
    const { container } = render(<StatCell title="Recovery" value={82} onClick={() => undefined} />)
    expect(cellClass(container)).toContain('hover:bg-accent')
  })

  test('an inert cell keeps no hover surface', () => {
    const { container } = render(<StatCell title="Recovery" value={82} />)
    expect(cellClass(container)).not.toContain('hover:bg-accent')
  })
})
