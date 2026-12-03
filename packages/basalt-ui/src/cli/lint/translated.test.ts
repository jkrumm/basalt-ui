/**
 * A translatable app end to end, on the preset `sync` renders for its manifest: the three seeded
 * offenders fail `lint`, the edit hook reports them, a reasoned waiver of either guard is a line of
 * the record and a bare one fails, and one language alone is held to no literal rule. Needs the built
 * plugin (dist).
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { run } from '../index'
import { parseManifest } from '../manifest'
import { renderOxlintPreset } from '../presets'
import { loadProject } from './engine'
import { runHookEvent } from './hook'
import { weakeningDenial } from '../../lint/weakening-edit'

const PKG = fileURLToPath(new URL('../../../', import.meta.url))
const OXLINT = join(PKG, '../../node_modules/.bin/oxlint')

/** One literal in JSX, one in a nav label, one bare `toLocaleString`. */
const OFFENDERS = {
  'src/title.tsx': 'export const Title = () => <p>Runs</p>\n',
  'src/nav.ts':
    "import { defineNav } from 'basalt-ui/router'\nexport const nav = defineNav({ sections: [{ id: 'main', label: 'Main', items: [] }] })\n",
  'src/when.ts': 'export const when = (at: Date): string => at.toLocaleString()\n',
}

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function put(dir: string, rel: string, text: string): void {
  mkdirSync(dirname(join(dir, rel)), { recursive: true })
  writeFileSync(join(dir, rel), text)
}

const manifestText = (locales: readonly string[], over: object = {}): string =>
  JSON.stringify({
    format: 1,
    profile: 'app',
    version: '3.0.0',
    roots: { src: 'app' },
    locales,
    ...over,
  })

function app(
  files: Record<string, string>,
  locales: readonly string[] = ['en', 'de'],
  over: object = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-translated-'))
  dirs.push(dir)
  spawnSync('git', ['init', '-q'], { cwd: dir })
  put(dir, 'package.json', '{"name":"app","private":true}\n')
  put(dir, '.basalt/manifest.json', manifestText(locales, over))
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
  const parsed = parseManifest(manifestText(locales, over))
  if ('error' in parsed) throw new Error(parsed.error)
  const preset = renderOxlintPreset(parsed.manifest, PKG, dir) ?? ''
  put(dir, '.oxlintrc.basalt.json', preset)
  put(dir, '.oxlintrc.json', '{ "extends": ["./.oxlintrc.basalt.json"] }\n')
  for (const [rel, text] of Object.entries(files)) put(dir, rel, text)
  return dir
}

async function cli(dir: string, ...argv: string[]): Promise<{ code: number; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  console.log = console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
  try {
    return { code: await run(argv, dir), log }
  } finally {
    Object.assign(console, saved)
  }
}

/** The ids a plain-output lint run reports, one per finding. */
const ids = (log: string): string[] =>
  [...log.matchAll(/^(src\/\S+?):\d+ ([\w/-]+)/gm)]
    .map(([, file, id]) => `${file} ${id}`)
    .toSorted()

describe('a translatable app', () => {
  it('fails lint three times on the three seeded offenders', async () => {
    const out = await cli(app(OFFENDERS), 'lint')
    expect(out.code, out.log).toBe(1)
    expect(ids(out.log)).toEqual([
      'src/nav.ts basalt/label-literal',
      'src/title.tsx react/jsx-no-literals',
      'src/when.ts basalt/format-home',
    ])
  })

  it('holds an app of one language to the format guard alone', async () => {
    const out = await cli(app(OFFENDERS, ['en']), 'lint')
    expect(ids(out.log)).toEqual(['src/when.ts basalt/format-home'])
  })

  it('passes the words modules a site root names, and still holds its pages and the app', async () => {
    const words = "export const nav = [{ title: 'Guide' }]\n"
    const title = 'export const Title = () => <p>Runs</p>\n'
    const dir = app(
      {
        'site/src/strings.en.ts': words,
        'site/src/data/next.ts': words,
        'site/src/title.tsx': title,
        'src/strings.en.ts': words,
      },
      ['en', 'de'],
      {
        roots: { src: 'app', 'site/src': 'site' },
        wordModules: ['site/src/strings.*.ts', 'site/src/data/**/*.ts'],
      },
    )
    const out = await cli(dir, 'lint')
    const found = [...out.log.matchAll(/^(\S+?):\d+ ([\w/-]+)/gm)]
    expect(found.map(([, file, id]) => `${file} ${id}`).toSorted(), out.log).toEqual([
      'site/src/title.tsx react/jsx-no-literals',
      'src/strings.en.ts basalt/label-literal',
    ])
  })

  it('records a reasoned waiver of either guard, and refuses a bare one', async () => {
    const waived = app({
      'src/title.tsx':
        '// oxlint-disable-next-line react/jsx-no-literals -- the product name is never translated\nexport const Title = () => <p>Basalt</p>\n',
      'src/nav.ts': OFFENDERS['src/nav.ts'].replace(
        'export const nav',
        '// oxlint-disable-next-line basalt/label-literal -- the section is a product name\nexport const nav',
      ),
      'src/when.ts':
        '// oxlint-disable-next-line basalt/format-home -- a log line for operators, never shown\nexport const when = (at: Date): string => at.toLocaleString()\n',
    })
    const out = await cli(waived, 'lint', '--stats')
    expect(out.code, out.log).toBe(0)
    const record = readFileSync(join(waived, '.basalt/record.txt'), 'utf8')
    expect(record.split('\n').filter((line) => line.startsWith('waiver '))).toEqual([
      'waiver basalt/format-home src/when.ts -- a log line for operators, never shown',
      'waiver basalt/label-literal src/nav.ts -- the section is a product name',
      'waiver react/jsx-no-literals src/title.tsx -- the product name is never translated',
    ])

    const bare = await cli(
      app({
        'src/title.tsx':
          '// oxlint-disable-next-line react/jsx-no-literals\nexport const Title = () => <p>Basalt</p>\n',
      }),
      'lint',
    )
    expect(ids(bare.log)).toEqual(['src/title.tsx basalt/waiver-needs-reason'])
  })

  it('reports the findings through the edit hook', () => {
    const dir = app(OFFENDERS)
    const project = loadProject(dir)
    if ('error' in project) throw new Error(project.error)
    const saved = console.error
    let log = ''
    console.error = (...args: unknown[]) => void (log += `${args.join(' ')}\n`)
    try {
      for (const file of Object.keys(OFFENDERS)) {
        const code = runHookEvent('post-edit', project, {
          cwd: dir,
          tool_input: { file_path: join(dir, file) },
        })
        expect(code, file).toBe(2)
      }
      expect(
        runHookEvent('pre-edit', project, {
          cwd: dir,
          tool_input: {
            file_path: join(dir, '.basalt/manifest.json'),
            content: manifestText(['en']),
          },
        }),
      ).toBe(2)
    } finally {
      console.error = saved
    }
    expect(log).toContain('react/jsx-no-literals')
    expect(log).toContain('basalt/label-literal')
    expect(log).toContain('basalt/format-home')
    expect(log).toContain('switches the literal-text guards off')
    expect(weakeningDenial(project, 'src/title.tsx', '', 'export {}\n')).toBeNull()
  })
})
