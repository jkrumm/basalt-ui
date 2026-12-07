/**
 * The `tokens` install, packed and frozen: "no framework to add" and "a static page reads the same
 * atoms" are claims until a real tarball is installed in an empty directory.
 * Contract: docs/v3/concepts/static-framework-free.md section 8 (P5, P6) and section 10 (DPO S1/S4).
 *
 * Lives under tests/layout because it packs (`bun pm pack` runs the build) and installs from the
 * registry, and drives Chrome for the no-bundler page; the fast unit loop runs none of that.
 *
 * One claim is not true of the package yet, and is recorded as `todo` instead of passing a weaker
 * test: `init` has no `--profile` flag until `v3-sk-3-init-doctor`. The faces are files inside the
 * package (`fonts.css` names them relative to itself), so the install carries no font package.
 *
 * Chrome only. Firefox and Safari are NOT run: they are unverified here (row U of the concept).
 */
import { afterAll, describe, expect, test } from 'bun:test'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  closeLayoutSuite,
  DESKTOP_1440,
  initLayoutSuite,
  openDocument,
} from '../harness'
import { PACKAGE_DIR } from './pages'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

/**
 * Measured on the four entry sheets (tokens + typography + prose + fonts): 17705 bytes at 3.0.0,
 * 19332 with the motion scale (Issue 2529: two spring curves, the reduced-motion zeros, the enter keyframes),
 * 20349 with the prose surface reset (Issue 3488: a card in a reading column keeps its own element styles);
 * 21462 at Issue 4835: the 20349 above had drifted (the base sheets sum to 21262 raw), and the
 * data-motion="reduced" subtree selector adds 200 B on top;
 * 22722 at Issue 5436: typography.css carries the rules that stop every animation under that attribute.
 */
const CSS_BYTES_MEASURED = 22_722
const CSS_BYTES_CEILING = Math.ceil(CSS_BYTES_MEASURED * 1.05)

const ENTRIES = ['tokens.css', 'typography.css', 'prose.css', 'fonts.css'] as const
/** What an app writes against or configures itself: none arrives with a bare install. */
const FRAMEWORKS = [
  '@astrojs/react',
  '@tailwindcss/vite',
  '@tanstack/react-form',
  '@tanstack/react-query',
  '@tanstack/react-router',
  'ai',
  'astro',
  'motion',
  'tailwindcss',
  'vite',
]

interface Run {
  readonly code: number
  readonly out: string
}

function run(cmd: string[], cwd: string): Run {
  const result = Bun.spawnSync(cmd, {
    cwd,
    env: { ...process.env, BUN_TMPDIR: bunTmp },
    stdout: 'pipe',
    stderr: 'pipe',
  })
  return { code: result.exitCode, out: `${result.stdout}${result.stderr}` }
}

function must(cmd: string[], cwd: string): Run {
  const result = run(cmd, cwd)
  if (result.code !== 0) throw new Error(`${cmd.join(' ')} failed (${result.code}):\n${result.out}`)
  return result
}

const scratch: string[] = []
const mkTmp = (label: string): string => {
  const dir = mkdtempSync(join(tmpdir(), `basalt-${label}-`))
  scratch.push(dir)
  return dir
}
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true })
})
// bun extracts each warm install into $TMPDIR and never removes it: the suite's installs keep theirs here, removed in afterAll.
const bunTmp = mkTmp('bun-tmp')

/**
 * Packs the working tree. `bun pm pack` runs `prepack` (the build), so the tarball is never stale. Not where
 * shards run side by side (`BASALT_LAYOUT_PREPARED`, scripts/ci-lanes.ts): the build empties `dist` while another
 * shard bundles from it, and the job built the package from this head just before.
 */
function pack(): string {
  const dir = mkTmp('pack')
  const prepared = process.env['BASALT_LAYOUT_PREPARED'] === '1' ? ['--ignore-scripts'] : []
  must(['bun', 'pm', 'pack', ...prepared, '--destination', dir], PACKAGE_DIR)
  const tgz = readdirSync(dir).find((f) => f.endsWith('.tgz'))
  if (!tgz) throw new Error('bun pm pack wrote no tarball')
  return join(dir, tgz)
}

interface Manifest {
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
}

function manifestOf(tgz: string): Manifest {
  const dir = mkTmp('manifest')
  must(['tar', '-xzf', tgz, '-C', dir, 'package/package.json'], dir)
  return JSON.parse(readFileSync(join(dir, 'package/package.json'), 'utf8')) as Manifest
}

interface Install {
  readonly dir: string
  readonly output: string
}

/** `bun add` the tarball, then throw node_modules away and reinstall from the lockfile, frozen. */
function frozenInstall(tgz: string): Install {
  const dir = mkTmp('install')
  writeFileSync(
    join(dir, 'package.json'),
    '{ "name": "tokens-consumer", "private": true, "type": "module" }\n',
  )
  const added = must(['bun', 'add', tgz], dir)
  rmSync(join(dir, 'node_modules'), { recursive: true, force: true })
  const frozen = must(['bun', 'install', '--frozen-lockfile'], dir)
  return { dir, output: `${added.out}\n${frozen.out}` }
}

function topLevelPackages(dir: string): string[] {
  const root = join(dir, 'node_modules')
  const names: string[] = []
  for (const entry of readdirSync(root)) {
    if (entry.startsWith('.')) continue
    if (entry.startsWith('@')) {
      for (const inner of readdirSync(join(root, entry))) names.push(`${entry}/${inner}`)
    } else names.push(entry)
  }
  return names.toSorted()
}

/** Every file the entry sheets reach through `@import` and `url()`; bare specifiers resolve from node_modules. */
function cssGraph(dir: string): string[] {
  const seen = new Set<string>()
  const queue = ENTRIES.map((entry) => join(dir, 'node_modules/basalt-ui/dist/css', entry))
  while (queue.length > 0) {
    const file = queue.pop() as string
    if (seen.has(file)) continue
    seen.add(file)
    if (extname(file) !== '.css') continue
    const css = readFileSync(file, 'utf8')
    for (const m of css.matchAll(/(?:@import\s+(?:url\()?|url\()\s*['"]?([^'")\s]+)/g)) {
      const ref = m[1] ?? ''
      if (ref.startsWith('data:') || ref.startsWith('#')) continue
      queue.push(
        ref.startsWith('.') || ref.startsWith('/')
          ? resolve(dirname(file), ref)
          : join(dir, 'node_modules', ref),
      )
    }
  }
  return [...seen].toSorted()
}

const tarball = ready ? pack() : ''
const manifest = ready ? manifestOf(tarball) : {}
const install = ready ? frozenInstall(tarball) : { dir: '', output: '' }
const installed = ready ? topLevelPackages(install.dir) : []
const sheet = (name: string): string => join(install.dir, 'node_modules/basalt-ui/dist/css', name)

// `init --profile tokens` runs LAST and mutates the install; everything above has already been read.
const initRun = ready
  ? (() => {
      const before = JSON.parse(readFileSync(join(install.dir, 'package.json'), 'utf8')) as {
        dependencies?: Record<string, string>
        devDependencies?: Record<string, string>
      }
      const result = run(
        [
          'node',
          join(install.dir, 'node_modules/basalt-ui/bin/basalt-ui.mjs'),
          'init',
          '--profile',
          'tokens',
        ],
        install.dir,
      )
      const after = JSON.parse(
        readFileSync(join(install.dir, 'package.json'), 'utf8'),
      ) as typeof before
      const names = (p: typeof before): string[] => [
        ...Object.keys(p.dependencies ?? {}),
        ...Object.keys(p.devDependencies ?? {}),
      ]
      const known = new Set(names(before))
      return {
        result,
        added: names(after)
          .filter((n) => !known.has(n))
          .toSorted(),
      }
    })()
  : { result: { code: 0, out: '' }, added: [] as string[] }
const initHasProfiles = !/unrecognized flag '--profile'/.test(initRun.result.out)

layout('tokens install (packed tarball, frozen)', () => {
  test('a bare frozen install brings every engine and no framework', () => {
    const engines = Object.keys(manifest.dependencies ?? {})
    expect(engines.length).toBeGreaterThan(0)
    expect(engines.filter((name) => !installed.includes(name))).toEqual([])
    expect(FRAMEWORKS.filter((name) => installed.includes(name))).toEqual([])
  })

  test('the real tarball declares no required peer', () => {
    const required = Object.keys(manifest.peerDependencies ?? {}).filter(
      (name) => manifest.peerDependenciesMeta?.[name]?.optional !== true,
    )
    expect(required).toEqual([])
  })

  test('the frozen install prints no peer warning', () => {
    const peerLines = install.output
      .split('\n')
      .filter((line) => /peer/i.test(line) && /warn/i.test(line))
    expect(peerLines).toEqual([])
  })

  test('zero JS files in the CSS graph', () => {
    const files = cssGraph(install.dir)
    expect(files.length).toBeGreaterThan(ENTRIES.length)
    for (const file of files) {
      expect(existsSync(file)).toBe(true)
      expect(['.css', '.woff2', '.woff']).toContain(extname(file))
    }
  })

  test(`CSS bytes stay under ${CSS_BYTES_CEILING} (measured ${CSS_BYTES_MEASURED} + 5%)`, () => {
    const total = ENTRIES.reduce((sum, name) => sum + statSync(sheet(name)).size, 0)
    expect(total).toBeLessThanOrEqual(CSS_BYTES_CEILING)
  })

  test('the installed sheets are the source sheets', () => {
    for (const name of ENTRIES) {
      expect(readFileSync(sheet(name), 'utf8')).toBe(
        readFileSync(join(PACKAGE_DIR, 'src/css', name), 'utf8'),
      )
    }
  })

  test('a no-bundler page importing the four entries and the boot script paints, with no module script', async () => {
    const themeScriptFile = join(install.dir, 'node_modules/basalt-ui/dist/css/theme-script.js')
    const { themeScript } = (await import(themeScriptFile)) as { themeScript: () => string }
    const sheets = ENTRIES.map(
      (name) => `<style>${readFileSync(sheet(name), 'utf8')}</style>`,
    ).join('')
    const page = await openDocument(
      `<!doctype html><html lang="en" data-density="dense"><head><meta charset="utf-8" />${sheets}<script>${themeScript()}</script></head>` +
        '<body><div class="canvas" style="background:var(--basalt-canvas);color:var(--basalt-ink)"><article class="basalt-prose"><h2>Tokens only</h2><p>Plain CSS.</p></article></div></body></html>',
      DESKTOP_1440,
    )
    expect(await page.raw.evaluate(() => document.scripts.length)).toBe(1)
    expect(
      await page.raw.evaluate(() => document.querySelectorAll('script[type=module]').length),
    ).toBe(0)
    await page.raw.emulateMedia({ colorScheme: 'light' })
    const light = await page.raw.evaluate(() => ({
      canvas: getComputedStyle(document.querySelector('.canvas') as Element).backgroundColor,
      token: getComputedStyle(document.documentElement).getPropertyValue('--basalt-canvas').trim(),
      h2: parseFloat(
        getComputedStyle(document.querySelector('.basalt-prose h2') as Element).fontSize,
      ),
    }))
    expect(light.token).not.toBe('')
    expect(light.canvas).not.toBe('rgba(0, 0, 0, 0)')
    expect(light.h2).toBeGreaterThan(0)
    await page.raw.emulateMedia({ colorScheme: 'dark' })
    await page.raw.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    await page.raw.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))),
    )
    const dark = await page.raw.evaluate(
      () => getComputedStyle(document.querySelector('.canvas') as Element).backgroundColor,
    )
    expect(dark).not.toBe(light.canvas)
  })

  const initTest = initHasProfiles ? test : test.todo
  initTest(
    `init --profile tokens adds only the tools it writes config for: stylelint, postcss-html and oxfmt${
      initHasProfiles ? '' : ' (blocked until v3-sk-3-init-doctor ships the --profile flag)'
    }`,
    () => {
      expect(initRun.result.code).toBe(0)
      expect(initRun.added).toEqual(['oxfmt', 'postcss-html', 'stylelint'])
    },
  )
})
