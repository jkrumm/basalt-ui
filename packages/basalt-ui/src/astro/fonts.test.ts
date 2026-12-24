import { expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { BASALT_FONTS } from './fonts'

it('declares the width of the two faces a heading is drawn with', () => {
  expect(BASALT_FONTS.map((font) => [font.name, font.stretch])).toEqual([
    ['Nunito Sans', '100%'],
    ['Hubot Sans', '75% 125%'],
    ['JetBrains Mono', undefined],
  ])
})

// A digit in a heading is Nunito's: a face that declares no width is squeezed to the heading's 88%.
it('holds the Head Digits face at its own width', () => {
  const component = readFileSync(new URL('./BasaltFonts.astro', import.meta.url), 'utf8')
  expect(component).toMatch(/font-family:'Head Digits';[^}]*font-stretch:100%;/)
})

// Astro writes each `--basalt-font*` variable as the face and these fallbacks, over the token sheet's.
it('names the Han faces ahead of the generic family in every font token Astro writes', () => {
  for (const font of BASALT_FONTS) {
    expect(font.fallbacks.at(-2)).toBe('var(--basalt-font-han)')
    expect(['sans-serif', 'monospace']).toContain(font.fallbacks.at(-1) ?? '')
  }
})

// A misspelled name is skipped without an error, and the text moves again when the face arrives.
it('declares every fallback face the font lists name', () => {
  const component = readFileSync(new URL('./BasaltFonts.astro', import.meta.url), 'utf8')
  const named = BASALT_FONTS.flatMap((font) => font.fallbacks.slice(0, -2))
  expect(named.length).toBeGreaterThan(0)
  for (const name of named) expect(component).toContain(`font-family: '${name}';`)
})
