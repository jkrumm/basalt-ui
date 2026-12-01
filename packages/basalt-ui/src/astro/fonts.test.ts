import { expect, it } from 'bun:test'
import { BASALT_FONTS } from './fonts'

// Astro writes each `--basalt-font*` variable as the face and these fallbacks, over the token sheet's.
it('names the Han faces ahead of the generic family in every font token Astro writes', () => {
  for (const font of BASALT_FONTS) {
    expect(font.fallbacks.slice(0, -1)).toEqual(['var(--basalt-font-han)'])
    expect(['sans-serif', 'monospace']).toContain(font.fallbacks.at(-1) ?? '')
  }
})
