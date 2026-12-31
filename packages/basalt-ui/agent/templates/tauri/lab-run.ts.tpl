/**
 * The app's screen states, opened against its built frontend with the answers of lab/states/. 'state <name>'
 * opens one at 1280x800, light, and prints its failures and picture. 'all' opens every state at 1280x800 and
 * 1440x900, light and dark, into lab/out/ and writes lab/out/index.html. dist/ is built first when it is missing
 * or older than src/. Exits 1 on a failure. Run by 'make state S=<name>' and 'make ui-states'; the first run
 * needs a browser: 'npx playwright install chromium'.
 */
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'
import { checkState, quality, serveStates, writeStateIndex } from 'basalt-ui/testing'
import type { StateResult } from 'basalt-ui/testing'

import { states } from './states/home'

/** The app's own build command, written by init with its package manager. */
const BUILD = '__BUILD__'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const out = join(root, 'lab', 'out')
const SIZES = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
] as const
const SCHEMES = ['light', 'dark'] as const

/** The newest modification time of a file under dir, in ms. */
function newest(dir: string): number {
  let latest = 0
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile())
      latest = Math.max(latest, statSync(join(entry.parentPath, entry.name)).mtimeMs)
  }
  return latest
}

/** Builds dist/ when it is missing or older than src/. */
function ensureBuilt(): void {
  const index = join(dist, 'index.html')
  if (existsSync(index) && statSync(index).mtimeMs >= newest(join(root, 'src'))) return
  console.log('lab: building the app with ' + BUILD)
  execSync(BUILD, { cwd: root, stdio: 'inherit' })
}

const [mode, only] = process.argv.slice(2)
const names =
  mode === 'all' ? Object.keys(states) : mode === 'state' && only !== undefined ? [only] : null
if (names === null) {
  console.error('usage: lab/run.ts state <name> | all, or make state S=<name> and make ui-states')
  process.exit(2)
}
const unknown = names.find((name) => !Object.hasOwn(states, name))
if (unknown !== undefined) {
  console.error('unknown state "' + unknown + '". States: ' + Object.keys(states).join(', '))
  process.exit(2)
}

ensureBuilt()
mkdirSync(out, { recursive: true })
const combos =
  mode === 'all'
    ? SIZES.flatMap((size) => SCHEMES.map((scheme) => ({ size, scheme })))
    : [{ size: SIZES[0], scheme: 'light' as const }]

const server = await serveStates({ dist, states })
const browser = await chromium.launch()
const results: StateResult[] = []
try {
  for (const name of names) {
    for (const { size, scheme } of combos) {
      const picture =
        mode === 'all'
          ? name + '-' + size.width + 'x' + size.height + '-' + scheme + '.png'
          : name + '.png'
      const context = await browser.newContext({ viewport: size })
      try {
        const page = await context.newPage()
        await quality.setScheme(page, scheme)
        const failures = await checkState(page, { server, name, picture: join(out, picture) })
        results.push({ name, route: states[name].route, picture, failures })
      } finally {
        await context.close()
      }
    }
  }
} finally {
  await browser.close()
  await server.close()
}

let failed = 0
for (const result of results) {
  if (result.failures.length > 0) failed++
  const verdict = result.failures.length === 0 ? 'ok' : 'FAILED'
  console.log(verdict + ' ' + result.name + ' ' + relative(root, join(out, result.picture ?? '')))
  for (const failure of result.failures) console.log('  ' + failure)
}
if (mode === 'all') console.log('index: ' + relative(root, await writeStateIndex(out, results)))
process.exit(failed === 0 ? 0 : 1)
