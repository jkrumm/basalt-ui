/**
 * `basalt-ui lint` runs `bun lint` on Bun 1.5 and the project's oxlint before it, so the two must
 * report the same thing over the shipped presets. The whole comparison skips below Bun 1.5.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { bunLints, lintCommand } from './bin'

const PKG_ROOT = fileURLToPath(new URL('../../', import.meta.url))
const OXLINT = resolve(PKG_ROOT, '../../node_modules/.bin/oxlint')
const PROFILES = ['app', 'bridge', 'parts', 'site'] as const

/** A waiver with a reason, one without, a directive that disables nothing, plugin ids and a clean file. */
const FIXTURE: Readonly<Record<string, string>> = {
  'src/clean.ts': 'export const ok = 1\n',
  'src/offender.tsx': `export const A = () => <div style={{ color: '#ff0000' }}>x</div>
export function b() {
  debugger
}
`,
  'src/waived.ts': `// oxlint-disable-next-line basalt/color-literal -- a brand mark, no basalt-ui gap
export const brand = '#00ff00'
// oxlint-disable-next-line basalt/color-literal
export const bare = '#0000ff'
// oxlint-disable-next-line no-debugger -- nothing to waive
export const unused = 1
`,
}

let dir: string

/**
 * A consumer the way an install lays it out: `basalt-config` beside `basalt-ui`, the package's configs a
 * real directory (oxlint walks `../../basalt-config` on disk, `bun lint` as written).
 */
function consumer(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'basalt-parity-')))
  const pkg = join(root, 'node_modules/basalt-ui')
  mkdirSync(pkg, { recursive: true })
  cpSync(join(PKG_ROOT, 'configs'), join(pkg, 'configs'), { recursive: true })
  symlinkSync(join(PKG_ROOT, 'dist'), join(pkg, 'dist'))
  symlinkSync(join(PKG_ROOT, 'package.json'), join(pkg, 'package.json'))
  symlinkSync(
    realpathSync(join(PKG_ROOT, 'node_modules/basalt-config')),
    join(root, 'node_modules/basalt-config'),
  )
  mkdirSync(join(root, 'src'))
  for (const [file, text] of Object.entries(FIXTURE)) writeFileSync(join(root, file), text)
  return root
}

const extending = (profile: string): void =>
  writeFileSync(
    join(dir, '.oxlintrc.json'),
    JSON.stringify({ extends: [`./node_modules/basalt-ui/configs/oxlint-${profile}.json`] }),
  )

type Diagnostic = {
  code?: string
  severity: string
  filename: string
  labels?: { span?: { line?: number } }[]
}

function lint(bin: string, prefix: readonly string[]): { rows: string[]; output: string } {
  const run = spawnSync(
    bin,
    [...prefix, '--format', 'json', '--report-unused-disable-directives', 'src'],
    { cwd: dir, encoding: 'utf8' },
  )
  const { diagnostics } = JSON.parse(run.stdout) as { diagnostics: Diagnostic[] }
  const rows = diagnostics.map(
    (d) =>
      `${relative(dir, resolve(dir, d.filename))}:${d.labels?.[0]?.span?.line} ${d.code ?? 'unused-directive'} ${d.severity}`,
  )
  return { rows: rows.toSorted(), output: `${run.stdout}${run.stderr}` }
}

describe('bunLints', () => {
  it.each([
    ['1.4.5', false],
    ['1.5.0', true],
    ['1.5.1-canary.3', true],
    ['2.0.0', true],
    [null, false],
    ['', false],
  ] as const)('%s', (version, expected) => {
    expect(bunLints(version)).toBe(expected)
  })
})

describe('lintCommand', () => {
  it('runs bun lint past any project script from Bun 1.5 on', () => {
    const project = { root: '/nowhere', roots: [] }
    expect(lintCommand(project, '1.5.0')).toEqual({
      tool: 'bun',
      bin: 'bun',
      args: ['lint', '--no-script'],
    })
    expect(lintCommand(project, '1.4.5')).toBeNull()
  })
})

describe.skipIf(!bunLints())('bun lint against oxlint', () => {
  beforeAll(() => {
    dir = consumer()
  })
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it('reports the same file, line, code and severity', () => {
    extending('app')
    const oxlint = lint(OXLINT, [])
    const bun = lint('bun', ['lint', '--no-script'])
    expect(oxlint.rows.length).toBeGreaterThan(4)
    expect(bun.rows).toEqual(oxlint.rows)
  })

  it.each(PROFILES)('loads the shipped %s preset with nothing unsupported', (profile) => {
    extending(profile)
    const run = spawnSync('bun', ['lint', '--no-script', '--format', 'json', 'src/clean.ts'], {
      cwd: dir,
      encoding: 'utf8',
    })
    expect(run.stderr).not.toMatch(/Failed to|unsupported|not supported/i)
    expect(run.status).toBe(0)
  })
})
