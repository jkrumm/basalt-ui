/**
 * The files an `app` install adds or removes beyond the router scaffold: create-vite's demo assets
 * once nothing imports them, the pages lane (`playwright.config.ts`, one spec, a `test` script) and the
 * closing formatter pass over what the run wrote. Each is safe to run twice.
 */
import { existsSync, readdirSync, readFileSync, rmdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

import { addCommand, execCommand, packageManager } from '../package-manager'
import { BUN_FMT_ARGS } from '../../lint/bin'
import { routerSeedDest } from '../router-wiring'
import { resolveAppDir } from '../project'
import { readIfExists } from '../source-text'
import {
  addScript,
  formatsWithPrettier,
  ignoreGenerated,
  readPackage,
  say,
  writeText,
  writtenPaths,
} from './steps'
import { isStock, removeStockAsset, STOCK_ASSETS } from './stock'
import type { Ctx } from './steps'

/** The demo assets `index.html` does not link: the favicon goes with its link (`placeViewportMeta`). */
const DEMO_ASSETS = Object.keys(STOCK_ASSETS).filter((path) => path !== 'public/favicon.svg')

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|css|html)$/

/** Every source file under `dir` that could name an asset. */
function sourceTexts(dir: string): string[] {
  if (!existsSync(dir)) return []
  // A directory that cannot be read throws: the step is recorded as a problem and deletes nothing.
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCE_FILE.test(entry.name))
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'))
}

/**
 * After the stock `App.tsx` is gone, create-vite's logos, hero image and sprite sheet are referenced
 * by nothing. Each one whose bytes are create-vite's and that no source file names is deleted; one
 * the app changed or still uses is its own.
 */
export function dropStockAssets(ctx: Ctx): void {
  if (ctx.args.profile !== 'app') return
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return
  const texts = [
    ...sourceTexts(join(app.dir, 'src')),
    readIfExists(join(app.dir, 'index.html')) ?? '',
  ]
  for (const path of DEMO_ASSETS) {
    if (texts.some((text) => text.includes(basename(path)))) continue
    if (removeStockAsset(ctx.root, app.rel, path)) {
      say(`removed ${join(app.rel, path)}: create-vite's demo asset, nothing references it`)
    }
  }
  const assets = join(app.dir, 'src/assets')
  if (existsSync(assets) && readdirSync(assets).length === 0) rmdirSync(assets)
}

const PLAYWRIGHT_CONFIGS = ['ts', 'mts', 'js', 'mjs'].map((ext) => `playwright.config.${ext}`)
const SPEC = 'e2e/app.spec.ts'
const RESULT_DIRS = ['test-results/', 'playwright-report/']

/**
 * The pages lane (`/basalt-app`, `references/testing.md`): a Playwright config that builds and serves the
 * app, one spec that holds `/` to the accessibility and shell checks, and a `test` script. It is seeded
 * where the `_app` layout is (the spec asserts the shell frame) and never over a Playwright config the
 * app has. Nothing is installed: the packages and the browser go in one line, printed as a to do.
 */
export function seedTestLane(ctx: Ctx): void {
  if (ctx.args.profile !== 'app' || ctx.args.start) return
  const app = resolveAppDir(ctx.root)
  if ('error' in app) return
  if (!existsSync(resolve(ctx.root, routerSeedDest(app.rel, 'app')))) {
    return say(
      'skipped the test lane: the app has no _app layout, and the spec asserts the shell frame',
    )
  }
  if (PLAYWRIGHT_CONFIGS.some((f) => existsSync(resolve(app.dir, f)))) return
  const config = readIfExists(resolve(ctx.pkgRoot, 'agent/templates/playwright.config.ts.tpl'))
  const spec = readIfExists(resolve(ctx.pkgRoot, 'agent/templates/e2e-app.spec.ts.tpl'))
  if (config === null || spec === null) {
    return void ctx.problems.push(`${ctx.pkgRoot} ships no pages lane templates`)
  }
  const pm = packageManager(app.dir)
  const text = config
    .replaceAll('{{RUN}}', () => `${pm} run`)
    .replaceAll('{{EXEC}}', () => execCommand(app.dir))
  for (const [file, content] of [
    ['playwright.config.ts', text],
    [SPEC, spec],
  ] as const) {
    const dest = join(app.rel, file)
    if (!existsSync(resolve(ctx.root, dest)) && writeText(ctx.root, dest, content)) {
      say(`wrote ${dest}`)
    }
  }
  if (addScript(ctx, join(app.rel, 'package.json'), 'test', 'playwright test')) {
    say(`${join(app.rel, 'package.json')}: the test script runs playwright test`)
  }
  ignoreGenerated(ctx, app.rel === '' ? '.' : app.rel, RESULT_DIRS)
  const axe = readPackage(ctx.pkgRoot)?.peerDependencies?.['@axe-core/playwright']
  const add = addCommand(app.dir, ['@playwright/test', `@axe-core/playwright@${axe ?? 'latest'}`])
  ctx.todo.push(
    `install the pages lane (it needs a browser): ${add.join(' ')} && ${execCommand(app.dir)} playwright install chromium`,
  )
}

/** Files the formatter reads; a markdown, JSON or source file init wrote. */
const FORMATTED = /\.(?:[cm]?[jt]sx?|jsonc?|md|css|html)$/

/**
 * The closing pass: `bun fmt` (oxfmt before Bun 1.5) over what this run wrote (and create-vite's
 * untouched `tsconfig.json`), so a fresh app passes the format check. Only where that is the repo's
 * formatter and installed (a `--no-install` run formats nothing), and only the files `init` touched,
 * never the app's own code.
 */
export function formatWritten(ctx: Ctx): void {
  if (ctx.run === undefined || formatsWithPrettier(ctx.root)) return
  const app = resolveAppDir(ctx.root)
  const tsconfig = 'error' in app ? 'tsconfig.json' : join(app.rel, 'tsconfig.json')
  const stock = readIfExists(resolve(ctx.root, tsconfig))
  const files = [
    ...new Set([
      ...writtenPaths(),
      ...(stock !== null && isStock('tsconfig.json', stock) ? [tsconfig] : []),
    ]),
  ].filter((rel) => FORMATTED.test(rel) && existsSync(resolve(ctx.root, rel)))
  if (files.length === 0) return
  const tool = ctx.bunLint
    ? ['bun', ...BUN_FMT_ARGS]
    : [...execCommand(ctx.root).split(' '), 'oxfmt']
  const command = [...tool, ...files]
  if (!ctx.run(command, ctx.root)) ctx.todo.push(`format what init wrote: ${command.join(' ')}`)
}
