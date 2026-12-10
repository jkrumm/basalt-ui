import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { runOxlint } from './engine'
import type { Project } from './engine'

const OXLINT = resolve(
  fileURLToPath(new URL('../../../../../node_modules/.bin/oxlint', import.meta.url)),
)

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

/** An app with one source file and the repo's oxlint on its own `node_modules/.bin`. */
function app(source: string): Project {
  const root = mkdtempSync(join(tmpdir(), 'basalt-engine-'))
  dirs.push(root)
  mkdirSync(join(root, 'src'))
  mkdirSync(join(root, 'node_modules', '.bin'), { recursive: true })
  symlinkSync(OXLINT, join(root, 'node_modules', '.bin', 'oxlint'))
  writeFileSync(join(root, '.oxlintrc.json'), '{ "rules": { "no-console": "error" } }\n')
  writeFileSync(join(root, 'src', 'x.ts'), source)
  return { root, manifest: null, roots: [['src', 'app']] }
}

/** Runs `fn` with TERMINAL_EMULATOR set to `value`, or unset when `value` is undefined. */
function inTerminal<T>(value: string | undefined, fn: () => T): T {
  const before = process.env['TERMINAL_EMULATOR']
  if (value === undefined) delete process.env['TERMINAL_EMULATOR']
  else process.env['TERMINAL_EMULATOR'] = value
  try {
    return fn()
  } finally {
    if (before === undefined) delete process.env['TERMINAL_EMULATOR']
    else process.env['TERMINAL_EMULATOR'] = before
  }
}

describe('runOxlint', () => {
  it('reports the same findings in a JetBrains terminal, where oxlint names files as file URLs', () => {
    const project = app('console.log(1)\n')
    const plain = inTerminal(undefined, () => runOxlint(project, ['src/x.ts']))
    const jetbrains = inTerminal('JetBrains-JediTerm', () => runOxlint(project, ['src/x.ts']))
    expect(plain).toHaveLength(1)
    expect(plain[0]?.file).toBe('src/x.ts')
    expect(jetbrains).toEqual(plain)
  })
})
