/**
 * The unnumbered carried guard (docs/v3/concepts/skills-agent-layer.md section 6, "Rules"): no
 * shipped agent asset names a basalt version npm never served. Ported from
 * `shipped-versions.test.ts`, re-pointed at the v3 shipped tree under `agent/`.
 */
import { describe, expect, it } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { filesUnder, PKG_ROOT, versionGuardText } from './support'

const read = (file: string): string => readFileSync(file, 'utf8')

/** Every version CHANGELOG.md records, plus the one package.json declares. */
const RELEASED = new Set<string>([
  ...(read(join(PKG_ROOT, 'CHANGELOG.md')).match(/^#+\s*\[?(\d+\.\d+\.\d+)/gm) ?? []).map((h) =>
    h.replace(/^#+\s*\[?/, ''),
  ),
  (JSON.parse(read(join(PKG_ROOT, 'package.json'))) as { version: string }).version,
])

/** A bare literal on basalt's own majors; ranges (`^`, `~`, `@`) and peers' majors are not claims. */
const BASALT_VERSION = /(^|[^-~^@\w.])([0-9]+\.\d+\.\d+)(?![\w.])/g

describe('carried guard', () => {
  it('inv x-versions: shipped agent assets name only versions the changelog records', () => {
    expect(RELEASED.size).toBeGreaterThan(1)
    for (const dir of ['agent/rules', 'agent/reviewer', 'agent/skills']) {
      expect(existsSync(join(PKG_ROOT, dir))).toBe(true)
    }
    expect(readdirSync(join(PKG_ROOT, 'agent/rules')).toSorted()).toEqual([
      'basalt-charts.md',
      'basalt-page.md',
      'basalt-site.md',
      'basalt-state.md',
      'basalt-tauri.md',
      'basalt-tokens.md',
      'basalt-ui.md',
    ])
    const phantoms: string[] = []
    for (const file of filesUnder(join(PKG_ROOT, 'agent'))) {
      for (const match of versionGuardText(file).matchAll(BASALT_VERSION)) {
        const version = match[2] as string
        const major = Number(version.split('.')[0])
        if (major >= 1 && major <= 3 && !RELEASED.has(version)) {
          phantoms.push(`${relative(PKG_ROOT, file)}: ${version}`)
        }
      }
    }
    expect(phantoms).toEqual([])
  })
})
