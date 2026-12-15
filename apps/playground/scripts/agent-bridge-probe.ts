/**
 * Spike probe (Issue 7189, branch spike/ui-sdk): drives /kit/agent-bridge from the built playground
 * (served from dist by request interception, no server) through UI SDK's agent bridge, then the
 * same task through browser-tool-style calls (accessibility snapshot, click, type), and counts both.
 * Run: bun run build in apps/playground, then bun apps/playground/scripts/agent-bridge-probe.ts [snapshot]
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import type { Page } from 'playwright-core'
import {
  readTestBrowser,
  testBrowserOptions,
} from '../../../packages/basalt-ui/tests/support/test-browser'

const DIST = join(import.meta.dirname, '..', 'dist')
const ORIGIN = 'http://bridge.test'
const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
}

async function open(page: Page): Promise<string[]> {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname)
    let file = join(DIST, path)
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html')
    return route.fulfill({
      body: readFileSync(file),
      contentType: TYPES[extname(file)] ?? 'application/octet-stream',
    })
  })
  await page.goto(`${ORIGIN}/kit/agent-bridge`)
  await page.waitForFunction(() => 'basaltAgent' in globalThis, undefined, { timeout: 20000 })
  await page.getByRole('combobox', { name: 'Owner' }).waitFor()
  return errors
}

type Bridge = {
  snapshot(): unknown
  act(input: { steps: unknown[] }): Promise<unknown>
  query(input: unknown): Promise<unknown>
}

const browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
try {
  const page = await browser.newPage()
  const errors = await open(page)
  let bridgeCalls = 0
  const bridge = async (method: 'snapshot' | 'act' | 'query', arg?: unknown): Promise<unknown> => {
    bridgeCalls += 1
    return page.evaluate(
      async ([m, a]) => {
        const agent = (globalThis as unknown as { basaltAgent: Bridge }).basaltAgent
        return m === 'snapshot' ? agent.snapshot() : await agent[m as 'act' | 'query'](a as never)
      },
      [method, arg] as const,
    )
  }
  const log = async (): Promise<string> => (await page.getByTestId('agent-log').textContent()) ?? ''
  if (process.argv[2] === 'snapshot') {
    console.log(JSON.stringify(await bridge('snapshot'), null, 2))
    process.exit(0)
  }
  const steps = JSON.parse(process.argv[2] ?? '[]') as { name: string; steps: unknown[] }[]
  const results: Record<string, unknown> = { snapshot: await bridge('snapshot') }
  for (const step of steps) {
    const r = await bridge('act', { steps: step.steps })
    results[step.name] = r
    await page.waitForTimeout(400)
  }
  console.log(JSON.stringify({ bridgeCalls, results, log: await log(), errors }, null, 2))

  // the same task with browser tools: read the tree, click, read again
  const tools = await browser.newPage()
  await open(tools)
  let toolCalls = 0
  const tool = async <T>(run: () => Promise<T>): Promise<T> => {
    toolCalls += 1
    return run()
  }
  await tool(() => tools.locator('body').ariaSnapshot())
  await tool(() => tools.getByRole('button', { name: 'Rename project' }).click())
  await tool(() => tools.locator('body').ariaSnapshot())
  await tool(() => tools.getByRole('button', { name: 'Done' }).click())
  await tool(() => tools.getByRole('button', { name: 'Actions' }).click())
  await tool(() => tools.locator('body').ariaSnapshot())
  await tool(() => tools.getByRole('menuitem', { name: 'Archive' }).click())
  await tool(() => tools.getByRole('combobox', { name: 'Owner' }).click())
  await tool(() => tools.locator('body').ariaSnapshot())
  await tool(() => tools.getByRole('option', { name: 'Grace Hopper' }).click())
  await tool(() => tools.locator('body').ariaSnapshot())
  await tool(() => tools.getByRole('button', { name: 'Actions' }).click())
  await tool(() => tools.getByRole('menuitem', { name: 'Delete' }).click())
  console.log(
    JSON.stringify({
      toolCalls,
      toolLog: (await tools.getByTestId('agent-log').textContent()) ?? '',
    }),
  )
} finally {
  await browser.close()
}
