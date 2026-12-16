import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { contrastRatio } from '../tokens/hct'
import { DEFAULT_DERIVE_CONFIG, INK_MIX_PCT, deriveTokens, mixHex } from '../tokens/derive'
import { StatCell } from './stat-cell'

afterEach(cleanup)

const HOVER = 'hover:bg-accent/60'

const cellClass = (container: HTMLElement): string =>
  container.querySelector<HTMLElement>('[data-slot="stat-cell"]')?.className ?? ''

describe('StatCell hover surface', () => {
  test('a linked cell lifts its surface on hover', () => {
    const { container } = render(
      <StatCell title="Recovery" value={82} href="https://example.com/recovery" />,
    )
    expect(cellClass(container).split(' ')).toContain(HOVER)
  })

  test('a pressable cell lifts its surface on hover', () => {
    const { container } = render(<StatCell title="Recovery" value={82} onClick={() => undefined} />)
    expect(cellClass(container).split(' ')).toContain(HOVER)
  })

  test('an inert cell keeps no hover surface', () => {
    const { container } = render(<StatCell title="Recovery" value={82} />)
    expect(cellClass(container)).not.toContain('hover:bg-accent')
  })
})

describe('card hover is quieter than the table row hover', () => {
  const data = deriveTokens(DEFAULT_DERIVE_CONFIG)
  // `bg-accent/60` is 60% of the pre-mixed `--basalt-hover` (an ink mix), so its ink share is 0.6 of it.
  const share = Number(HOVER.split('/')[1]) / 100

  for (const side of ['light', 'dark'] as const) {
    test(`${side}: resting-to-hover contrast is at most the DataTable row's`, () => {
      const panel = data.surface.panel[side]
      const ink = data.ink.ink[side]
      const rowHover = mixHex(panel, ink, INK_MIX_PCT.hover[side] / 100)
      const cardHover = mixHex(panel, ink, (INK_MIX_PCT.hover[side] * share) / 100)
      const row = contrastRatio(rowHover, panel)
      const card = contrastRatio(cardHover, panel)
      expect(card).toBeLessThanOrEqual(row)
      expect(card).toBeLessThan(row)
      expect(card).toBeGreaterThan(1)
    })
  }
})
