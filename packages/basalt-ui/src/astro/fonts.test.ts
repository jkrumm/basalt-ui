import { expect, it } from 'bun:test'
import { BASALT_FONTS } from './fonts'

it('declares the width range on the heading face alone', () => {
  expect(BASALT_FONTS.map((font) => [font.name, font.stretch])).toEqual([
    ['Nunito Sans', undefined],
    ['Hubot Sans', '75% 125%'],
    ['JetBrains Mono', undefined],
  ])
})

// Astro writes each `--basalt-font*` variable as the face and these fallbacks, over the token sheet's.
it('names the Han faces ahead of the generic family in every font token Astro writes', () => {
  for (const font of BASALT_FONTS) {
    expect(font.fallbacks.slice(0, -1)).toEqual(['var(--basalt-font-han)'])
    expect(['sans-serif', 'monospace']).toContain(font.fallbacks.at(-1) ?? '')
  }
})
