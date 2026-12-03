import { afterEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { parseManifest } from '../manifest'
import { buildContext, runChecks } from './index'
import {
  compilesStrictly,
  extractsBeforeCompile,
  providerTags,
  readJsonCatalog,
  readPo,
} from './translations'

const PO = (entries: Record<string, string>): string =>
  [
    'msgid ""\nmsgstr ""\n"Language: de\\n"',
    ...Object.entries(entries).map(([id, text]) => `#: src/a.tsx\nmsgid "${id}"\nmsgstr "${text}"`),
  ].join('\n\n') + '\n'

const made: string[] = []
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** A translated fixture app; `files` replaces or adds to the complete one. */
function app(files: Record<string, string | null> = {}, manifest: object = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-translations-'))
  made.push(dir)
  const all: Record<string, string | null> = {
    '.basalt/manifest.json': JSON.stringify({
      format: 1,
      profile: 'app',
      roots: { src: 'app' },
      locales: ['en', 'de'],
      ...manifest,
    }),
    'package.json': JSON.stringify({
      scripts: {
        check: 'bun run i18n && tsc',
        i18n: 'lingui extract --clean && lingui compile --strict',
      },
    }),
    'src/main.tsx': 'export const A = () => <BasaltProvider locale={i18n.locale} theme={t} />\n',
    'src/locales/en.po': PO({ Revenue: 'Revenue', Runs: 'Runs' }),
    'src/locales/de.po': PO({ Revenue: 'Umsatz', Runs: 'Läufe' }),
    ...files,
  }
  for (const [path, text] of Object.entries(all)) {
    if (text === null) continue
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  return dir
}

const check = async (dir: string) => (await runChecks(buildContext(dir, {}), [14]))[0]

describe('doctor check 14, translations', () => {
  test('finds the provider between strings that look like comment marks', () => {
    const source =
      'const a = <input accept="image/*" />\nexport const A = () => <BasaltProvider locale="de" />\n/* end */\n'
    expect(providerTags(source)).toHaveLength(1)
  })

  test('passes a complete, wired two-language app', async () => {
    expect(await check(app())).toMatchObject({ status: 'pass' })
  })

  test('passes an app with one language or none, and reads no catalogue', async () => {
    expect(await check(app({ 'src/locales/de.po': null }, { locales: ['en'] }))).toMatchObject({
      status: 'pass',
    })
  })

  test('fails when the second language misses a message', async () => {
    const result = await check(app({ 'src/locales/de.po': PO({ Revenue: 'Umsatz', Runs: '' }) }))
    expect(result?.status).toBe('fail')
    expect(result?.detail).toContain('src/locales/de.po: 1 message missing ("Runs")')
  })

  test('fails when a message is absent from a language, not only empty', async () => {
    const result = await check(app({ 'src/locales/de.po': PO({ Revenue: 'Umsatz' }) }))
    expect(result?.detail).toContain('de.po: 1 message missing ("Runs")')
  })

  test('passes a partial language whose catalogue is empty, and names it', async () => {
    const result = await check(
      app(
        { 'src/locales/es.po': PO({ Revenue: '', Runs: '' }) },
        { locales: ['en', 'de', 'es'], partialLocales: ['es'] },
      ),
    )
    expect(result?.status).toBe('pass')
    expect(result?.detail).toContain('es may be partial')
  })

  test('still holds the complete languages and the partial catalogue file', async () => {
    const manifest = { locales: ['en', 'de', 'es'], partialLocales: ['es'] }
    const result = await check(app({ 'src/locales/de.po': PO({ Revenue: 'Umsatz' }) }, manifest))
    expect(result?.detail).toContain('de.po: 1 message missing')
    expect(result?.detail).toContain('es has no catalogue src/locales/es.po')
  })

  test('refuses a partial language that is the source or not shipped', async () => {
    for (const partialLocales of [['en'], ['fr']]) {
      const read = parseManifest(
        JSON.stringify({ profile: 'app', locales: ['en', 'de'], partialLocales }),
      )
      expect('error' in read && read.error).toContain('partialLocales')
    }
  })

  test('fails when a language has no catalogue', async () => {
    const result = await check(app({ 'src/locales/de.po': null }))
    expect(result?.detail).toContain('de has no catalogue src/locales/de.po')
  })

  test('reads split catalogues through * and names the one a language lacks', async () => {
    const dir = app(
      {
        'src/locales/en.po': null,
        'src/locales/de.po': null,
        'i18n/room/en.json': '{"a":"A"}',
        'i18n/room/de.json': '{"a":""}',
        'i18n/app/en.json': '{"b":{"translation":"B"}}',
      },
      { catalogs: ['i18n/*/{locale}.json'] },
    )
    const detail = (await check(dir))?.detail
    expect(detail).toContain('de has no catalogue i18n/app/de.json')
    expect(detail).toContain('i18n/room/de.json: 1 message missing ("a")')
  })

  test('reads a nested json catalogue whose keys include message, and a Lingui entry', () => {
    const nested = readJsonCatalog('{"error":{"message":"Oops","title":"Error"}}')
    expect([...(nested ?? [])]).toEqual([
      ['error.message', true],
      ['error.title', true],
    ])
    const lingui = readJsonCatalog('{"a1":{"translation":"","message":"Hi","origin":[]}}')
    expect([...(lingui ?? [])]).toEqual([['a1', false]])
  })

  test("accepts a gate in the app's package of a workspace, as check 5 does", async () => {
    const result = await check(
      app({
        'package.json': '{"basalt":{"app":"apps/web"}}',
        'apps/web/package.json':
          '{"scripts":{"check":"lingui extract && lingui compile --strict && tsc"}}',
      }),
    )
    expect(result?.status).toBe('pass')
  })

  test('fails without a strict compile in check', async () => {
    const result = await check(app({ 'package.json': '{"scripts":{"check":"tsc"}}' }))
    expect(result?.detail).toContain('no strict catalogue compile')
  })

  test('fails a gate that compiles strictly without extracting first, so an unextracted message passes', async () => {
    const result = await check(
      app({
        'package.json': JSON.stringify({
          scripts: { check: 'lingui compile --strict && tsc' },
        }),
      }),
    )
    expect(result?.status).toBe('fail')
    expect(result?.detail).toContain('no `lingui extract` before the strict compile')
    const after = await check(
      app({
        'package.json': JSON.stringify({
          scripts: { check: 'lingui compile --strict && lingui extract' },
        }),
      }),
    )
    expect(after?.detail).toContain('no `lingui extract` before the strict compile')
  })

  test.each([
    '<BasaltProvider locale="de" />',
    "<BasaltProvider locale={'de'} />",
    '<BasaltProvider {...PAGE_FORMAT}>x</BasaltProvider>',
  ])('fails a provider not fed from a source: %s', async (tag) => {
    const result = await check(app({ 'src/main.tsx': `export const A = () => ${tag}\n` }))
    expect(result?.detail).toContain('needs locale={…}')
  })
})

describe('the readers', () => {
  test('readPo joins continued lines, keeps context apart and skips obsolete entries', () => {
    const messages = readPo(
      'msgctxt "verb"\nmsgid "Save"\nmsgstr ""\n"Spei"\n"chern"\n\n#~ msgid "Gone"\n#~ msgstr ""\n\nmsgid "n"\nmsgid_plural "ns"\nmsgstr[0] "eins"\nmsgstr[1] ""\n',
    )
    expect([...messages]).toEqual([
      ['verb | Save', true],
      ['n', false],
    ])
  })

  test('compilesStrictly follows the scripts check runs, and no cycle', () => {
    expect(
      compilesStrictly({
        check: 'npm run a',
        a: 'pnpm b',
        b: 'lingui compile --typescript --strict',
      }),
    ).toBe(true)
    expect(compilesStrictly({ check: 'bun run check', i18n: 'lingui compile --strict' })).toBe(
      false,
    )
  })

  test('extractsBeforeCompile reads the extract in order, through the scripts check runs', () => {
    expect(
      extractsBeforeCompile({
        check: 'bun run i18n && tsc',
        i18n: 'lingui extract --clean && lingui compile --strict',
      }),
    ).toBe(true)
    expect(extractsBeforeCompile({ check: 'lingui compile --strict' })).toBe(false)
    expect(extractsBeforeCompile({ check: 'lingui compile --strict && lingui extract' })).toBe(
      false,
    )
    expect(
      extractsBeforeCompile({
        check: 'bun run check',
        i18n: 'lingui extract && lingui compile --strict',
      }),
    ).toBe(false)
  })

  test('providerTags reads a tag past a > inside braces and skips comments', () => {
    expect(providerTags('// <BasaltProvider />\n<BasaltProvider on={() => 1} locale={l}>')).toEqual(
      [' on={() => 1} locale={l}'],
    )
  })
})
