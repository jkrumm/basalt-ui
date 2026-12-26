/** Vitest Browser Mode on the Playwright provider: the playground's built dist, the Tailwind plugin, the headless shell of chrome.ts. */
import { spawnSync } from 'node:child_process'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'
import type { Plugin } from 'vite'
import { playgroundLingui } from '../../../../apps/playground/scripts/lingui-vite.ts'
import { executablePath } from './chrome.ts'
import { story } from './commands.ts'

const DIST = join(import.meta.dirname, '../../../../apps/playground/dist')
/** The page-bar-tabs tests read the built playground: build it when no run has, as the layout tier does. */
function ensurePlaygroundBuilt(): void {
  if (existsSync(join(DIST, 'index.html'))) return
  const build = spawnSync('bun', ['--filter', '@basalt-ui/playground', 'build'], {
    cwd: join(DIST, '../../..'),
    encoding: 'utf8',
  })
  if (build.status !== 0 || !existsSync(join(DIST, 'index.html')))
    throw new Error(`browser tier: the playground did not build:\n${build.stderr}`)
}
ensurePlaygroundBuilt()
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
  // Lingui: the `kit-marks` and `kit-projects` stories bundle playground source.
  plugins: [playgroundLingui(), tailwindcss(), playgroundDist],
  // MARKS_FRAMES=<dir> makes `kit-marks` write its frames there.
  define: {
    'process.env': JSON.stringify({
      NODE_ENV: 'production',
      MARKS_FRAMES: process.env['MARKS_FRAMES'],
    }),
  },
  // The playground recipes a fixture mounts as written, as the layout tier's bundler resolved them.
  resolve: {
    alias: [
      {
        find: /^@recipe\/(.*)$/,
        replacement: join(import.meta.dirname, '../../../../apps/playground/src/recipes/$1.tsx'),
      },
    ],
  },
  // Every fixture's dependencies before the first test, so a cold run never reloads mid-test.
  optimizeDeps: { entries: ['gallery.html', '*.browser.test.{ts,tsx}'] },
  test: {
    include: ['*.browser.test.{ts,tsx}'],
    // One file at a time: they share the page's keyboard, mouse and media emulation.
    fileParallelism: false,
    testTimeout: 60_000,
    browser: {
      enabled: true,
      commands: { story },
      headless: true,
      screenshotFailures: false,
      viewport: { width: 1440, height: 900 },
      provider: playwright({
        // `--optimize-for-size` holds the renderer's heap down under the layout steps' 2048 MiB budget: without it one file
        // (`charts-canvas`) took the renderer to 1400 MiB, and it stays that large for the rest of its shard.
        launchOptions: { executablePath, args: ['--js-flags=--expose-gc --optimize-for-size'] },
        contextOptions: { deviceScaleFactor: 2, reducedMotion: 'reduce' },
        actionTimeout: 10_000,
      }),
      instances: [{ browser: 'chromium' }],
    },
  },
})
