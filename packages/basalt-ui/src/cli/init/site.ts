/**
 * `init --profile site`: the Astro wiring of a stock project. `basaltAstro()` goes after `react()` in
 * `astro.config.*`, so the integration owns Tailwind, the sheet with the site's `@source` lines
 * (`.basalt/sources.css`) and the head scripts; the layout template gives the pages the faces.
 */

/** The config files Astro reads, in its own order. */
export const ASTRO_CONFIGS = [
  'astro.config.mjs',
  'astro.config.ts',
  'astro.config.mts',
  'astro.config.js',
  'astro.config.cjs',
] as const

export const SITE_LAYOUT_TEMPLATE = 'agent/templates/site-layout.astro.tpl'
export const SITE_LAYOUT = 'src/layouts/Layout.astro'

/** The config `init` writes over create-astro's untouched one. */
export const renderAstroConfig = (): string => `import react from '@astrojs/react'
import { defineConfig } from 'astro/config'
import { basaltAstro } from 'basalt-ui/astro'

// https://astro.build/config
export default defineConfig({
  integrations: [react(), basaltAstro()],
})
`

/** True when the config already adds `basaltAstro()` after `react()`: it is left as it is. */
export function hasBasaltAstro(text: string): boolean {
  const react = text.search(/\breact\s*\(/)
  const basalt = text.search(/\bbasaltAstro\s*\(/)
  return react !== -1 && basalt > react
}
