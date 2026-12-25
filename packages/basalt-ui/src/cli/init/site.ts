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

/** The starter page that replaces create-astro's untouched `index.astro`: it uses the layout above. */
export const SITE_INDEX_TEMPLATE = 'agent/templates/site-index.astro.tpl'
export const SITE_INDEX = 'src/pages/index.astro'

/** The config `init` writes over create-astro's untouched one. */
export const renderAstroConfig = (): string => `// @ts-check
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'
import { basaltAstro } from 'basalt-ui/astro'

// https://astro.build/config
export default defineConfig({
  integrations: [react(), basaltAstro(), sitemap()],
})
`

/** True when the config sets `site`: without it `SiteHead` writes no canonical URL. */
export const hasSiteUrl = (text: string): boolean => /(?:^|[{,])\s*site\s*(?:[:,}]|$)/m.test(text)

/** True when the config already adds `basaltAstro()` after `react()`: it is left as it is. */
export function hasBasaltAstro(text: string): boolean {
  const react = text.search(/\breact\s*\(/)
  const basalt = text.search(/\bbasaltAstro\s*\(/)
  return react !== -1 && basalt > react
}
