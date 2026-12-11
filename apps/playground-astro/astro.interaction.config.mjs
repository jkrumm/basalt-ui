import react from '@astrojs/react'
import { defineConfig } from 'astro/config'
import { basaltAstro } from 'basalt-ui/astro'

// The `client:interaction` page: one island and nothing else, so scripts/interaction-check.ts can read that no island
// loads before a visitor reaches it. `bun apps/playground-astro/scripts/interaction-check.ts` builds it into dist-interaction/.
// oxlint-disable-next-line import/no-default-export -- Astro loads its config from the default export
export default defineConfig({
  output: 'static',
  srcDir: './interaction',
  outDir: './dist-interaction',
  cacheDir: './.astro-interaction',
  integrations: [react(), basaltAstro({ fonts: false, sources: false })],
  devToolbar: { enabled: false },
})
