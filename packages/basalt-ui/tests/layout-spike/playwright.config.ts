/** Playwright's component gallery: a plain test run against the gallery page served by our own Vite. */
import { defineConfig } from '@playwright/test'
import { executablePath } from './chrome'
import { GALLERY_PORT, PLAYGROUND_PORT } from './shared'

const gallery = `http://127.0.0.1:${GALLERY_PORT}/gallery.html`
const vite = '../../node_modules/.bin/vite'

// oxlint-disable-next-line import/no-default-export -- Playwright reads a config's default export
export default defineConfig({
  testDir: '.',
  testMatch: 'parts.spec.ts',
  // One worker, as today's runner is one process: the comparison is runner against runner.
  workers: 1,
  timeout: 60_000,
  reporter: [['line'], ['json']],
  outputDir: '../../node_modules/.cache/layout-spike-results',
  use: {
    baseURL: gallery,
    deviceScaleFactor: 2,
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { executablePath },
    serviceWorkers: 'block',
    // The documented component-test setup: one context per worker, reset between tests.
    reuseContext: true,
  },
  webServer: [
    {
      command: `bun ../layout/fixture/tailwind-precompile.ts && ${vite} build -c gallery.vite.config.ts && ${vite} preview -c gallery.vite.config.ts`,
      url: gallery,
      timeout: 120_000,
    },
    {
      command: 'bun serve-playground.ts',
      url: `http://127.0.0.1:${PLAYGROUND_PORT}/`,
      timeout: 360_000,
    },
  ],
})
