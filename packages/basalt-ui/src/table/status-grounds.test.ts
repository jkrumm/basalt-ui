/**
 * Status grounds in the table (reach-table-types): a cell's `tint`, a header's `tone` and an
 * `error` row paint the tone's `-tint` mix (`--basalt-tint-pct` of the ink over the surface). The
 * ground is opaque over the surface, so a row's hover never compounds it. The text a cell holds
 * stays AA on it, in both schemes, on every surface a table sits on: the body ink, the muted ink of
 * a muted row or a replaced value, and the tone's own ink for its marks.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { contrastRatio } from '../tokens/hct'
import { TINT_PCT, deriveV3, mixHex } from '../tokens/derive'

const { colors } = deriveV3()
const SIDES = ['light', 'dark'] as const
const TONES = ['good', 'warn', 'bad', 'info'] as const
const SURFACES = ['canvas', 'inset', 'card'] as const
const AA = 4.5

describe('table status grounds', () => {
  test('the ground is opaque over the surface, so a hovered row never compounds it', () => {
    const sheet = readFileSync(new URL('./table.css', import.meta.url), 'utf8')
    const opaque =
      /background:\s+linear-gradient\(var\(--table-ground\), var\(--table-ground\)\),\s+var\(--basalt-surface, var\(--basalt-canvas\)\);/
    expect(opaque.test(sheet)).toBe(true)
  })

  for (const side of SIDES) {
    for (const tone of TONES) {
      test(`${side} ${tone}: body ink, muted ink and the tone's ink clear AA on its tint`, () => {
        const ink = colors.ink[side]
        const texts = [ink, colors['ink-muted'][side], colors[tone][side]]
        for (const surface of SURFACES) {
          const tint = mixHex(colors[surface][side], colors[tone][side], TINT_PCT[side] / 100)
          for (const text of texts) expect(contrastRatio(text, tint)).toBeGreaterThanOrEqual(AA)
        }
      })
    }
  }
})
