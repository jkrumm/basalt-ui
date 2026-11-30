/**
 * A waiver in an app, on the real app preset: a first reasoned waiver passes `lint` (no ceiling),
 * `lint --stats` writes it into the record, and an unreasoned one is a `waiver-needs-reason`
 * finding and fails. Needs the built plugin (dist).
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { run } from '../index'

const PKG = fileURLToPath(new URL('../../../', import.meta.url))
const OXLINT = join(PKG, '../../node_modules/.bin/oxlint')

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function put(dir: string, rel: string, text: string): void {
  mkdirSync(dirname(join(dir, rel)), { recursive: true })
  writeFileSync(join(dir, rel), text)
}

/** An app install on the shipped app preset with the seeded budget. */
function app(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-waiver-'))
  dirs.push(dir)
  spawnSync('git', ['init', '-q'], { cwd: dir })
  put(dir, 'package.json', '{"name":"app","private":true}\n')
  put(
    dir,
    '.basalt/manifest.json',
    JSON.stringify({ format: 1, profile: 'app', version: '3.0.0', roots: { src: 'app' } }),
  )
  put(
    dir,
    '.basalt/budget.json',
    JSON.stringify({ format: 2, ejects: 3, adopted: 0, profileFloor: 'app', raises: [] }),
  )
  mkdirSync(join(dir, 'node_modules/@shadcn'), { recursive: true })
  mkdirSync(join(dir, 'node_modules/.bin'))
  symlinkSync(PKG, join(dir, 'node_modules/basalt-ui'))
  symlinkSync(join(PKG, 'node_modules/@shadcn/lint'), join(dir, 'node_modules/@shadcn/lint'))
  symlinkSync(OXLINT, join(dir, 'node_modules/.bin/oxlint'))
  put(dir, '.oxlintrc.json', readFileSync(join(PKG, 'configs/oxlint-app.json'), 'utf8'))
  for (const [rel, text] of Object.entries(files)) put(dir, rel, text)
  return dir
}

async function lint(dir: string, ...flags: string[]): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
  try {
    return { code: await run(['lint', ...flags], dir), log }
  } finally {
    console.log = saved.log
    console.error = saved.error
  }
}

describe('a waiver in an app', () => {
  it('passes a first reasoned waiver and records its line', async () => {
    const dir = app({
      'src/brand.ts':
        "// oxlint-disable-next-line basalt/color-literal -- the brand mark keeps its print hex\nexport const BRAND_MARK = '#ff0000'\n",
    })
    const first = await lint(dir)
    expect(first.code, first.log).toBe(0)
    expect((await lint(dir, '--stats')).code).toBe(0)
    expect(readFileSync(join(dir, '.basalt/record.txt'), 'utf8')).toContain(
      'waiver basalt/color-literal src/brand.ts -- the brand mark keeps its print hex',
    )
  })

  it('records each template waiver the class scanner honours', async () => {
    const dir = app({
      'src/a.astro':
        '<div>\n  {/* oxlint-disable-next-line basalt/tw-off-law -- the JSX comment */}\n  <p class="ml-4"></p>\n  <!-- oxlint-disable-next-line basalt/app-spacing -- the markup is fixed -->\n  <p></p>\n  <!--\n    oxlint-disable-next-line basalt/color-literal -- a comment over lines -->\n  <p></p>\n</div>\n',
      'src/b.mdx':
        '```html\n<!-- oxlint-disable-next-line basalt/tw-off-law -- an example in a fence -->\n```\n',
    })
    const out = await lint(dir, '--stats')
    expect(out.code, out.log).toBe(0)
    const record = readFileSync(join(dir, '.basalt/record.txt'), 'utf8')
    expect(record.split('\n').filter((line) => line.startsWith('waiver '))).toEqual([
      'waiver basalt/app-spacing src/a.astro -- the markup is fixed',
      'waiver basalt/color-literal src/a.astro -- a comment over lines',
      'waiver basalt/tw-off-law src/a.astro -- the JSX comment',
    ])
  })

  it('fails a bare template waiver', async () => {
    const dir = app({
      '.oxlintrc.basalt.json': readFileSync(join(PKG, 'configs/oxlint-app.json'), 'utf8'),
      'src/bare.astro':
        '<div>\n  <!-- oxlint-disable-next-line basalt/app-spacing -->\n  <p class="ml-4"></p>\n</div>\n',
    })
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('src/bare.astro:2 basalt/waiver-needs-reason')
  })

  it('reads a prose mention of the directive as no waiver', async () => {
    const dir = app({
      '.oxlintrc.basalt.json': readFileSync(join(PKG, 'configs/oxlint-app.json'), 'utf8'),
      'src/notes.mdx':
        'Waive a line with `oxlint-disable-next-line basalt/color-literal` and a reason.\n',
    })
    const out = await lint(dir)
    expect(out.code, out.log).toBe(0)
  })

  it('fails a template waiver whose reason is a placeholder', async () => {
    const dir = app({
      '.oxlintrc.basalt.json': readFileSync(join(PKG, 'configs/oxlint-app.json'), 'utf8'),
      'src/todo.astro':
        '<div>\n  <!-- oxlint-disable-next-line basalt/app-spacing -- TODO -->\n  <p class="ml-4"></p>\n</div>\n',
    })
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('src/todo.astro:2 basalt/waiver-needs-reason')
  })

  it('honours a waiver opened mid-line', async () => {
    const dir = app({
      '.oxlintrc.basalt.json': readFileSync(join(PKG, 'configs/oxlint-app.json'), 'utf8'),
      'src/inline.astro':
        '<p class="x"><!-- oxlint-disable-next-line basalt/app-spacing -- the markup is fixed --></p>\n<p class="ml-4"></p>\n',
    })
    const out = await lint(dir)
    expect(out.code, out.log).toBe(0)
  })

  it('fails an unreasoned waiver', async () => {
    const dir = app({
      'src/bare.ts':
        "// oxlint-disable-next-line basalt/color-literal\nexport const BARE = '#00ff00'\n",
    })
    const out = await lint(dir)
    expect(out.code).toBe(1)
    expect(out.log).toContain('src/bare.ts:1 basalt/waiver-needs-reason')
  })
})
