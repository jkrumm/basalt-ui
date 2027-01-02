import { afterEach, describe, expect, it } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { DEFAULT_OFFENDER, SEEDED_FILE } from '../../lint/weakened'
import { ARG_BYTES, batches, isScanned, rootFiles, runOxlint } from './engine'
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

describe('what git ignores', () => {
  const rows = (project: Project) => ({
    files: rootFiles(project),
    ignored: isScanned(project, 'out/a.css'),
  })

  it('is left out of a scan in a repository, a tracked file excepted, and read outside one', () => {
    const root = mkdtempSync(join(tmpdir(), 'basalt-engine-'))
    dirs.push(root)
    mkdirSync(join(root, 'out'))
    writeFileSync(join(root, '.gitignore'), 'out/\n')
    writeFileSync(join(root, 'out', 'a.css'), 'a {}\n')
    writeFileSync(join(root, 'out', 'kept.css'), 'a {}\n')
    writeFileSync(join(root, 'b.css'), 'a {}\n')
    const project: Project = { root, manifest: null, roots: [['.', 'app']] }
    expect(rows(project)).toEqual({ files: ['b.css', 'out/a.css', 'out/kept.css'], ignored: true })

    const git = (...args: string[]) => execFileSync('git', args, { cwd: root })
    git('init', '-q')
    git('add', '-f', 'out/kept.css')
    expect(rows(project)).toEqual({ files: ['b.css', 'out/kept.css'], ignored: false })
  })
})

describe('the seeded offender of a doctor run beside the scan', () => {
  it('is not listed, so a file that is removed mid-run is never read', () => {
    const project = app('export const x = 1\n')
    writeFileSync(join(project.root, 'src', SEEDED_FILE), DEFAULT_OFFENDER.content)
    expect(rootFiles(project)).toEqual(['src/x.ts'])
  })

  it('is named in the ignore pattern of both app lint passes of the repo', () => {
    const pkg = readFileSync(new URL('../../../../../package.json', import.meta.url), 'utf8')
    const script = (JSON.parse(pkg) as { scripts: Record<string, string> }).scripts[
      'lint:playground'
    ]
    expect(script?.split(`--ignore-pattern '**/${SEEDED_FILE}'`)).toHaveLength(3)
  })
})

describe('batches', () => {
  it('starts the linter once for 700 short paths', () => {
    const files = Array.from({ length: 700 }, (_, i) => `src/features/f${i}.tsx`)
    expect(batches(files, ['--format', 'json'])).toEqual([files])
  })

  it('splits a list over the argument limit, in order, each batch under it', () => {
    const files = Array.from({ length: 3000 }, (_, i) => `src/${'d'.repeat(120)}/f${i}.ts`)
    const out = batches(files, ['--format', 'json'])
    expect(out.length).toBeGreaterThan(1)
    expect(out.flat()).toEqual(files)
    for (const batch of out) {
      expect(batch.reduce((sum, f) => sum + f.length + 1, 0)).toBeLessThanOrEqual(ARG_BYTES)
    }
  })

  it('gives an over-long path a batch of its own', () => {
    const long = 'x'.repeat(ARG_BYTES + 1)
    expect(batches(['a.ts', long, 'b.ts'], [])).toEqual([['a.ts'], [long], ['b.ts']])
  })
})

describe('runOxlint', () => {
  it('reports every finding when one of them quotes "No files found"', () => {
    const project = app("import 'left'\nconsole.log(1)\n")
    writeFileSync(
      join(project.root, '.oxlintrc.json'),
      JSON.stringify({
        rules: {
          'no-console': 'error',
          'no-restricted-imports': [
            'error',
            { paths: [{ name: 'left', message: 'No files found' }] },
          ],
        },
      }),
    )
    expect(runOxlint(project, ['src/x.ts'])).toHaveLength(2)
  })

  it('reads a run over ignored files only as clean', () => {
    const project = app('console.log(1)\n')
    writeFileSync(join(project.root, '.oxlintignore'), 'src/x.ts\n')
    expect(runOxlint(project, ['src/x.ts'])).toEqual([])
  })

  it('reports the same findings in a JetBrains terminal, where oxlint names files as file URLs', () => {
    const project = app('console.log(1)\n')
    const plain = inTerminal(undefined, () => runOxlint(project, ['src/x.ts']))
    const jetbrains = inTerminal('JetBrains-JediTerm', () => runOxlint(project, ['src/x.ts']))
    expect(plain).toHaveLength(1)
    expect(plain[0]?.file).toBe('src/x.ts')
    expect(jetbrains).toEqual(plain)
  })
})
