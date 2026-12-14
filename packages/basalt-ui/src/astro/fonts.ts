type BasaltFont = {
  name: string
  cssVariable: `--${string}`
  weights: readonly [string]
  fallbacks: readonly string[]
  /** The width axis: a face that declares no range clamps every `font-stretch` to 100%. */
  stretch?: string
}

/**
 * The Fontsource families behind the three font tokens. Variable faces: one weight axis each, the
 * heading face a width axis too (the range `fonts.css` declares; the provider writes none). Astro
 * writes each token from the face and its fallbacks, so the Han faces of a Chinese page are named here
 * ahead of the generic family, as `tokens.css` names them in its own stacks.
 */
export const BASALT_FONTS: readonly BasaltFont[] = [
  {
    name: 'Nunito Sans',
    cssVariable: '--basalt-font-sans',
    weights: ['200 1000'],
    fallbacks: ['var(--basalt-font-han)', 'sans-serif'],
  },
  {
    name: 'Hubot Sans',
    cssVariable: '--font-basalt-head',
    weights: ['200 900'],
    stretch: '75% 125%',
    fallbacks: ['var(--basalt-font-han)', 'sans-serif'],
  },
  {
    name: 'JetBrains Mono',
    cssVariable: '--basalt-font-mono',
    weights: ['100 800'],
    fallbacks: ['var(--basalt-font-han)', 'monospace'],
  },
]
