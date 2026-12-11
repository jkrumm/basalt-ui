import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

import {
  readTestBrowser,
  testBrowserOptions,
} from '../../../packages/basalt-ui/tests/support/test-browser'

// The client:interaction check, run by the astro-matrix job (Makefile, astro-matrix-run). A browser suite stays out of the
// unit lane: `apps/` tests always run there. It builds astro.interaction.config.mjs into dist-interaction/, then checks
// that the page's only island sleeps until a visitor reaches it, and that one press lands once it is awake.
const ROOT = join(import.meta.dir, '..')
const OUT = join(ROOT, 'dist-interaction')

async function build(): Promise<void> {
  const proc = Bun.spawn(['bunx', 'astro', 'build', '--config', 'astro.interaction.config.mjs'], {
    cwd: ROOT,
    stdout: 'inherit',
    stderr: 'inherit',
  })
  const code = await proc.exited
  if (code !== 0) throw new Error(`astro build exited ${code}`)
}

function serve(): { base: string; stop: () => void } {
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const { pathname } = new URL(req.url)
      const file = Bun.file(join(OUT, pathname === '/' ? 'index.html' : pathname))
      return (await file.exists()) ? new Response(file) : new Response('not found', { status: 404 })
    },
  })
  return { base: `http://localhost:${server.port}`, stop: () => server.stop(true) }
}

await build()
const server = serve()
const browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
try {
  const page = await browser.newPage()
  const scripts: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/_astro/') && req.url().endsWith('.js')) scripts.push(req.url())
  })
  await page.goto(`${server.base}/`, { waitUntil: 'load' })
  const button = page.getByRole('button', { name: 'Pressed 0 times' })
  await button.waitFor()
  assert.deepEqual(scripts, [], 'an island script loaded before a visitor reached the island')

  await button.click()
  await page.waitForFunction(
    () => document.querySelector('button')?.textContent === 'Pressed 1 times',
  )
  assert.ok(scripts.length > 0, 'the island script did not load once it was reached')
  assert.equal(await page.locator('button').textContent(), 'Pressed 1 times')
} finally {
  await browser.close()
  server.stop()
}
console.log('client:interaction: the island slept until reached; one press landed once awake')
