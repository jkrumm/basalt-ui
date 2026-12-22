/**
 * `BASALT.surface.rowHover` / `rowSelected` (argo UPSTREAM Wave 25): a row surface that reads in BOTH
 * schemes. `panelHover` is a LIGHTER step than `panel` in light, so a hovered row on a panel was
 * invisible there. The law: a row surface is the panel mixed toward the ink, and it differs from
 * the panel by at least as much contrast as the `panelHover` step does.
 */
import { describe, expect, test } from 'bun:test'
import { buildPaletteCss } from './index'
import { contrastRatio } from './hct'
import { DEFAULT_DERIVE_CONFIG, deriveTokens } from './derive'
import { STATUS_TEXT_CONTRAST_MIN, STATUS_TEXT_SURFACES } from './status-text'

const data = deriveTokens(DEFAULT_DERIVE_CONFIG)
const SIDES = ['light', 'dark'] as const

describe('row surfaces', () => {
  for (const side of SIDES) {
    test(`${side}: rowHover and rowSelected differ from panel at least as much as panelHover`, () => {
      const panel = data.surface.panel[side]
      const floor = contrastRatio(data.surface.panelHover[side], panel)
      expect(contrastRatio(data.surface.rowHover[side], panel)).toBeGreaterThanOrEqual(floor)
      expect(contrastRatio(data.surface.rowSelected[side], panel)).toBeGreaterThanOrEqual(floor)
    })

    test(`${side}: selected reads stronger than hover`, () => {
      const panel = data.surface.panel[side]
      expect(contrastRatio(data.surface.rowSelected[side], panel)).toBeGreaterThan(
        contrastRatio(data.surface.rowHover[side], panel),
      )
    })

    test(`${side}: every text color clears AA on both row surfaces`, () => {
      for (const surface of ['rowHover', 'rowSelected'] as const) {
        const bg = data.surface[surface][side]
        // Dark faint (tone 66.5) is under 4.5 on the deepest 2.x row mix. A selected v3 table row reads faint as muted (table.css).
        const inks = Object.entries(data.ink).filter(
          ([key]) => !(key === 'faint' && side === 'dark' && surface === 'rowSelected'),
        )
        const text = [
          ...inks.map(([, pair]) => pair[side]),
          ...Object.values(data.status).map((pair) => pair[side]),
        ]
        for (const hex of text) {
          expect(contrastRatio(hex, bg)).toBeGreaterThanOrEqual(STATUS_TEXT_CONTRAST_MIN)
        }
      }
    })
  }

  test('status text is solved against the row surfaces', () => {
    expect(STATUS_TEXT_SURFACES.rowHover).toBe(true)
    expect(STATUS_TEXT_SURFACES.rowSelected).toBe(true)
  })

  test('emitted as --basalt-surface-row-hover / --basalt-surface-row-selected', () => {
    const css = buildPaletteCss()
    expect(css).toContain('--basalt-surface-row-hover:')
    expect(css).toContain('--basalt-surface-row-selected:')
  })
})
