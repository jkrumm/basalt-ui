/** Vitest Browser Mode on the Playwright provider: the playground's built dist, the Tailwind plugin, the headless shell of chrome.ts. */
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import { executablePath } from './chrome.ts'

const DIST = join(import.meta.dirname, '../../../../apps/playground/dist')
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
}

/** The built playground on the tests' own origin: `page-bar-tabs` reads inside the frame that shows it. */
const playgroundDist: Plugin = {
  name: 'playground-dist',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const path = new URL(request.url ?? '/', 'http://localhost').pathname
      if (!path.startsWith('/ref/') && !path.startsWith('/assets/')) return next()
      const asset = join(DIST, path)
      const file =
        path.startsWith('/assets/') && existsSync(asset) && statSync(asset).isFile()
          ? asset
          : join(DIST, 'index.html')
      response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
      createReadStream(file).pipe(response)
    })
  },
}

// oxlint-disable-next-line import/no-default-export -- Vitest reads a config's default export
export default defineConfig({
  root: import.meta.dirname,
  plugins: [tailwindcss(), playgroundDist],
  define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  // Every fixture's dependencies before the first test, so a cold run never reloads mid-test.
  optimizeDeps: { entries: ['gallery.html', 'parts.browser.test.tsx'] },
  test: {
    include: ['parts.browser.test.tsx'],
    testTimeout: 60_000,
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      viewport: { width: 1440, height: 900 },
      provider: playwright({
        launchOptions: { executablePath },
        contextOptions: { deviceScaleFactor: 2, reducedMotion: 'reduce' },
        actionTimeout: 10_000,
      }),
      instances: [{ browser: 'chromium' }],
    },
  },
})
