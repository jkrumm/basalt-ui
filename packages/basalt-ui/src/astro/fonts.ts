type BasaltFont = {
  name: string
  cssVariable: `--${string}`
  weights: readonly [string]
  fallbacks: readonly string[]
  /** `false` drops Astro's metric fallback, for a face whose own one is in `fallbacks`. */
  optimizedFallbacks?: boolean
  /**
   * The width the face declares: the axis range of a face with one, `100%` for a face without. A face that
   * declares none is not held at 100%: Chrome draws it at the element's `font-stretch`.
   */
  stretch?: string
}

/**
 * The Fontsource families behind the three font tokens. Variable faces: one weight axis each, the
 * heading face a width axis too (the range `fonts.css` declares; the provider writes none). Astro
 * writes each variable from the face and these fallbacks (the metric-matched ones included); `BasaltFonts.astro`
 * maps the `--basalt-font-*` tokens onto them, so the Han faces of a Chinese page are named here
 * ahead of the generic family, as `tokens.css` names them in its own stacks.
 */
export const BASALT_FONTS: readonly BasaltFont[] = [
  {
    name: 'Nunito Sans',
    cssVariable: '--font-basalt-sans',
    weights: ['200 1000'],
    stretch: '100%',
    // Astro's fallback sets Arial 3% narrower than Nunito runs, enough to wrap a paragraph one line later.
    optimizedFallbacks: false,
    fallbacks: [
      'BasaltBodyFallback',
      'BasaltBodyFallbackRoboto',
      'var(--basalt-font-han)',
      'sans-serif',
    ],
  },
  {
    name: 'Hubot Sans',
    cssVariable: '--font-basalt-head',
    weights: ['200 900'],
    stretch: '75% 125%',
    // Astro sizes its fallback from the normal width, so headings at 88% width would wrap later in the
    // fallback and jump when the face arrives: `BasaltFonts.astro` writes a measured one.
    optimizedFallbacks: false,
    fallbacks: [
      'BasaltHeadFallback',
      'BasaltHeadFallbackRoboto',
      'var(--basalt-font-han)',
      'sans-serif',
    ],
  },
  {
    name: 'JetBrains Mono',
    cssVariable: '--font-basalt-mono',
    weights: ['100 800'],
    fallbacks: ['var(--basalt-font-han)', 'monospace'],
  },
]
