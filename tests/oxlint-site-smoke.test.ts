/**
 * Site preset smoke: a content site has no stylesheet of its own that imports Tailwind (`basaltAstro()`
 * injects the sheet), so `shadcn/no-unknown-classes` reads its bundled grammar. The real oxlint, through the
 * SHIPPED `oxlint-site.json`, must still pass what `static.css` declares (a package `@utility`, a theme
 * name, the site type steps) in an island's `.tsx` and still call a misspelling unknown.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const PKG = join(ROOT, 'packages/basalt-ui')
const OXLINT = join(ROOT, 'node_modules/.bin/oxlint')

let tmp: string

function put(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

type Diagnostic = { message: string; code: string; filename: string }

function lint(file: string): Diagnostic[] {
  const run = Bun.spawnSync([OXLINT, '--format=json', '-c', '.oxlintrc.json', file], { cwd: tmp })
  expect(run.stderr.toString()).toBe('')
  return (JSON.parse(run.stdout.toString()) as { diagnostics: Diagnostic[] }).diagnostics
}

const island = (classes: string): string =>
  `export function Island() {\n  return <input className="${classes}" aria-label="x" />\n}\n`

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'basalt-site-smoke-'))
  const nm = join(tmp, 'node_modules')
  mkdirSync(join(nm, 'basalt-ui/configs'), { recursive: true })
  mkdirSync(join(nm, '@shadcn'), { recursive: true })
  const build = await Bun.build({
    entrypoints: [join(PKG, 'src/lint/index.ts')],
    outdir: join(nm, 'basalt-ui'),
    target: 'node',
    format: 'esm',
    naming: 'lint.mjs',
  })
  if (!build.success) throw new Error(`plugin bundle failed: ${build.logs.join('\n')}`)
  // The bought rules' wrapper: `@shadcn/lint` stays external and resolves through the symlink below.
  const wrapper = await Bun.build({
    entrypoints: [join(PKG, 'src/lint/shadcn.ts')],
    outdir: join(nm, 'basalt-ui'),
    target: 'node',
    format: 'esm',
    naming: 'shadcn.mjs',
    external: ['@shadcn/lint'],
  })
  if (!wrapper.success) throw new Error(`wrapper bundle failed: ${wrapper.logs.join('\n')}`)
  put(
    join(nm, 'basalt-ui/package.json'),
    JSON.stringify({
      name: 'basalt-ui',
      type: 'module',
      exports: { './lint': './lint.mjs', './lint/shadcn': './shadcn.mjs' },
    }),
  )
  copyFileSync(
    join(PKG, 'configs/oxlint-site.json'),
    join(nm, 'basalt-ui/configs/oxlint-site.json'),
  )
  symlinkSync(join(PKG, 'node_modules/@shadcn/lint'), join(nm, '@shadcn/lint'))
  symlinkSync(join(PKG, 'node_modules/basalt-config'), join(nm, 'basalt-config'))
  put(join(tmp, 'package.json'), JSON.stringify({ name: 'site-fixture', private: true }))
  // The token sheet a site has: no Tailwind import, as `tokens:css` writes it.
  put(join(tmp, 'src/tokens.css'), ':root {\n  --basalt-ink: #262629;\n}\n')
  put(
    join(tmp, '.oxlintrc.json'),
    JSON.stringify({ extends: ['./node_modules/basalt-ui/configs/oxlint-site.json'] }),
  )
})

afterAll(() => rmSync(tmp, { recursive: true, force: true }))

const unknown = (found: Diagnostic[]): string[] =>
  found
    .filter((d) => d.code === 'shadcn(no-unknown-classes)')
    .map((d) => d.message.split('"')[1] ?? '')

describe('the site preset in an island', () => {
  it('passes the package utilities, theme names and site type steps', () => {
    put(
      join(tmp, 'src/islands/ok.tsx'),
      island(
        'focus-ring min-h-ctl rounded-ctrl duration-fast text-title text-headline text-hero @wide:text-masthead shadow-raised max-w-wide font-head tracking-head bg-brand-fill',
      ),
    )
    expect(lint('src/islands/ok.tsx')).toEqual([])
  })

  it('still calls a misspelling unknown and a raw size arbitrary', () => {
    put(join(tmp, 'src/islands/bad.tsx'), island('focus-ringg text-[3.25rem]'))
    const found = lint('src/islands/bad.tsx')
    expect(unknown(found)).toEqual(['focus-ringg'])
    expect(found.some((d) => d.code === 'shadcn(no-arbitrary-values)')).toBe(true)
  })
})
