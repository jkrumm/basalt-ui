/**
 * Status grounds in the table (reach-table-types): a cell's `tint`, a header's `tone` and an
 * `error` row paint the tone's `-tint` mix (`--basalt-tint-pct` of the ink over the surface),
 * opaque over the surface, with the row's hover or selection layered over it. In both schemes, on
 * every surface a table sits on: the body ink and the muted ink of a muted row or a replaced value
 * clear AA at rest, hovered and selected; the tone's own ink, which a cell draws only as a mark (status
 * is a fill, never text), clears AA at rest and the 3:1 of a mark under the row's tint.
 */
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { contrastRatio } from '../tokens/hct'
import { INK_MIX_PCT, TINT_PCT, deriveV3, mixHex } from '../tokens/derive'

const { colors } = deriveV3()
const SIDES = ['light', 'dark'] as const
const TONES = ['good', 'warn', 'bad', 'info'] as const
const SURFACES = ['canvas', 'inset', 'card'] as const
const AA = 4.5
const MARK = 3

describe('table status grounds', () => {
  test("the ground is opaque over the surface, the row's tint layered over it", () => {
    // The formatter wraps a long declaration, so the match reads it on one line.
    const sheet = readFileSync(new URL('./table.css', import.meta.url), 'utf8')
      .replace(/\s+/g, ' ')
      .replace(/\(\s+/g, '(')
      .replace(/\s+\)/g, ')')
    const layers =
      /background:\s+linear-gradient\(var\(--basalt-table-row-wash, transparent\), var\(--basalt-table-row-wash, transparent\)\),\s+linear-gradient\(var\(--basalt-table-ground\), var\(--basalt-table-ground\)\),\s+var\(--basalt-surface, var\(--basalt-canvas\)\);/
    expect(layers.test(sheet)).toBe(true)
  })

  // The reason row-surfaces.test.ts and invariants.test.ts may skip dark faint on a selected row.
  test('a selected row reads faint text as muted', () => {
    const sheet = readFileSync(new URL('./table.css', import.meta.url), 'utf8')
    const rule =
      /\[data-slot='table-row'\]\[data-selected\] \{[^}]*--basalt-ink-faint: var\(--basalt-ink-muted\);/
    expect(rule.test(sheet)).toBe(true)
  })

  test('a tinted ground reads muted text in the body ink', () => {
    const sheet = readFileSync(new URL('./table.css', import.meta.url), 'utf8')
    const tinted = sheet.match(
      /--basalt-table-ground: color-mix\([^;]*;\s*(?:\/\*[^*]*\*\/\s*)?[^}]*--basalt-ink-muted: var\(--basalt-ink\);/g,
    )
    expect(tinted?.length).toBe(TONES.length)
  })

  for (const side of SIDES) {
    for (const tone of TONES) {
      test(`${side} ${tone}: the inks clear their floor on its tint, at rest, hovered and selected`, () => {
        // The sheet points the muted ink at the body ink on a tinted ground, so muted text is this ink.
        const ink = colors.ink[side]
        const toneInk = colors[tone][side]
        for (const surface of SURFACES) {
          const tint = mixHex(colors[surface][side], toneInk, TINT_PCT[side] / 100)
          for (const text of [ink, toneInk])
            expect(contrastRatio(text, tint)).toBeGreaterThanOrEqual(AA)
          for (const row of ['hover', 'selected'] as const) {
            const ground = mixHex(tint, ink, INK_MIX_PCT[row][side] / 100)
            expect(contrastRatio(ink, ground)).toBeGreaterThanOrEqual(AA)
            expect(contrastRatio(toneInk, ground)).toBeGreaterThanOrEqual(MARK)
          }
        }
      })
    }
  }
})
