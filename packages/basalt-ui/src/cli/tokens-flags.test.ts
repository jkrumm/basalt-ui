import { afterEach, describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { seriesFindings } from './doctor/series'
import type { Project } from './lint/engine'
import { extraNames } from './lint/engine'
import type { Manifest } from './manifest'
import { splitFlags } from './manifest'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** A temp install root holding `files`, each a path relative to it. */
function fixture(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-tokens-flags-'))
  dirs.push(dir)
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), content)
  }
  return dir
}

const manifestWith = (tokens: Manifest['tokens']): Manifest => ({ tokens }) as Manifest

const SERIES = `export default {
  series: {
    app: {
      sessions: { light: '#2871c7', dark: '#5190f7' },
      churn: { light: '#af293e', dark: '#e46360' },
    },
  },
} as const
`

const DESIGN = `# Design

## Series

| Key | Role |
|-|-|
| \`app.sessions\` | the sessions line |
`

describe('splitFlags', () => {
  it('splits a --flag=value into the flag and its value, and leaves other argv alone', () => {
    expect(splitFlags(['--vibrancy=-2', '--out', 'a.css', '--check'])).toEqual([
      '--vibrancy',
      '-2',
      '--out',
      'a.css',
      '--check',
    ])
  })
})

describe('a row spelled --extra=<file>', () => {
  it.each([
    ['the = spelling', ['--extra=src/series.tokens.ts']],
    ['the bare spelling', ['--extra', 'src/series.tokens.ts']],
  ])('doctor reads the series file under %s', (_, flags) => {
    const root = fixture({ 'DESIGN.md': DESIGN, 'src/series.tokens.ts': SERIES })
    const findings = seriesFindings(
      root,
      manifestWith([{ out: 'src/app.tokens.css', format: 'css', flags }]),
    )
    expect(findings).toHaveLength(1)
    expect(findings[0]).toContain('`app.churn`')
  })

  it('lint reads its --basalt-* names as it does for the bare spelling', () => {
    const root = fixture({ 'src/app.tokens.css': ':root {\n  --basalt-ink-app: #000;\n}\n' })
    const project: Project = {
      root,
      manifest: manifestWith([
        { out: 'src/app.tokens.css', format: 'css', flags: ['--extra=src/app.tokens.ts'] },
      ]),
      roots: [],
    }
    expect(extraNames(project)).toEqual(['--basalt-ink-app'])
  })
})
