/**
 * The Fontsource families behind the three font tokens. Variable faces: one weight axis each. Astro
 * writes each token from the face and its fallbacks, so the Han faces of a Chinese page are named here
 * ahead of the generic family, as `tokens.css` names them in its own stacks.
 */
export const BASALT_FONTS = [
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
    fallbacks: ['var(--basalt-font-han)', 'sans-serif'],
  },
  {
    name: 'JetBrains Mono',
    cssVariable: '--basalt-font-mono',
    weights: ['100 800'],
    fallbacks: ['var(--basalt-font-han)', 'monospace'],
  },
] as const
