/**
 * A page of plain HTML and CSS, no Tailwind and no React, passes `basalt-ui lint` on the
 * `--basalt-*` names alone, and each of four raw values fails with a message that names its fix.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { shippedPresetText } from '../../../scripts/shipped-preset'
import { renderStylelintConfig } from '../../lint/stylelint/render'
import { run } from '../index'

const PACKAGE = resolve(import.meta.dirname, '..', '..', '..')
const FIXTURE = join(PACKAGE, 'test/fixtures/static-page')
const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** The fixture as a `site` install with the shipped presets and stylelint linked. */
function install(): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-static-'))
  dirs.push(dir)
  cpSync(FIXTURE, dir, { recursive: true })
  writeFileSync(join(dir, 'package.json'), '{ "name": "static-page", "private": true }\n')
  mkdirSync(join(dir, '.basalt'))
  const manifest = {
    format: 1,
    profile: 'site',
    version: '3.0.0',
    roots: { '.': 'site' },
    ejected: {},
    managed: {},
    deepRender: [],
    authoredContent: [],
    viewports: [],
    tokens: [],
  }
  writeFileSync(join(dir, '.basalt/manifest.json'), JSON.stringify(manifest))
  cpSync(
    join(PACKAGE, 'test/fixtures/hook/single/.basalt/budget.json'),
    join(dir, '.basalt/budget.json'),
  )
  writeFileSync(join(dir, '.oxlintrc.basalt.json'), shippedPresetText('site'))
  writeFileSync(join(dir, '.stylelintrc.basalt.json'), renderStylelintConfig())
  const modules = resolve(PACKAGE, '..', '..', 'node_modules')
  mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
  for (const [name, from] of [
    ['.bin/stylelint', join(PACKAGE, 'node_modules/.bin/stylelint')],
    ['postcss-html', join(PACKAGE, 'node_modules/postcss-html')],
  ] as const) {
    symlinkSync(existsSync(from) ? from : join(modules, name), join(dir, 'node_modules', name))
  }
  return dir
}

async function lint(dir: string): Promise<{ code: number; findings: string[]; log: string }> {
  const saved = { log: console.log, error: console.error }
  let log = ''
  const sink = (...args: unknown[]): void => void (log += `${args.join(' ')}\n`)
  console.log = sink
  console.error = sink
  try {
    const code = await run(['lint'], dir)
    return { code, log, findings: log.split('\n').filter((line) => /^\S+:\d+ /.test(line)) }
  } finally {
    Object.assign(console, saved)
  }
}

describe('basalt-ui lint on a plain HTML and CSS page', () => {
  it('passes a page that pads, gaps and stacks through --basalt-* alone', async () => {
    const result = await lint(install())
    expect(result.findings).toEqual([])
    expect({ code: result.code, log: result.log }).toMatchObject({ code: 0 })
  }, 60_000)

  it('fails a raw padding, a raw layer, a misspelt name and a surface used as text, each with its fix', async () => {
    const dir = install()
    const page = join(dir, 'index.html')
    const css = join(dir, 'page.css')
    writeFileSync(
      page,
      readFileSync(page, 'utf8')
        .replace('var(--basalt-ink)', 'var(--basalt-inc)')
        .replace('class="note"', 'class="note text-muted"'),
    )
    writeFileSync(
      css,
      readFileSync(css, 'utf8')
        .replace('padding: calc(var(--basalt-space) * 6);', 'padding: 12px;')
        .replace('z-index: calc(var(--basalt-z-overlay) + 1);', 'z-index: 50;'),
    )
    const result = await lint(dir)
    expect(result.code).toBe(1)
    expect(result.findings).toHaveLength(4)
    const finding = (part: string): string =>
      result.findings.find((line) => line.includes(part)) ??
      `no finding names ${part}\n${result.log}`
    expect(finding('padding: 12px')).toContain('calc(var(--basalt-space) * n)')
    expect(finding('z-index: 50')).toContain('--basalt-z-overlay')
    expect(finding('--basalt-inc')).toContain('Did you mean --basalt-ink?')
    expect(finding('basalt/tw-off-law')).toContain('text-muted-foreground')
  }, 60_000)
})
