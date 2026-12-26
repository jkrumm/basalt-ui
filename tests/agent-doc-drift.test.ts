/**
 * Agent-doc drift guard.
 *
 * A fixture doc naming a removed API fails Check B, one citing a deleted doc fails Check D, the
 * denylist's own self-consistency guard fires when a denylisted name looks live again, and the
 * comment mask does not read a URL as a comment. The real tree is checked by the gate itself.
 */
import { describe, expect, it } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

import {
  checkB,
  checkD,
  checkDenylistIsGenuinelyRemoved,
  collectValidNames,
  DELETED_DOCS,
  findRepoMdFiles,
  maskToComments,
  REMOVED_APIS,
} from '../packages/basalt-ui/scripts/check-agent-doc-drift'

function withFixture(content: string, run: (file: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'agent-doc-drift-'))
  const file = join(dir, 'fixture.md')
  writeFileSync(file, content)
  try {
    run(file)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

describe('agent-doc-drift guard', () => {
  const validNames = collectValidNames()

  it('collects a non-trivial valid-name surface (value exports ∪ barrel type exports)', () => {
    expect(validNames.size).toBeGreaterThan(100)
    expect(validNames.has('ChartTooltipConfig')).toBe(true)
    expect(validNames.has('CartesianChart')).toBe(true)
    expect(validNames.has('Lines')).toBe(true)
  })

  // ── Check B: plain-backtick denylist ────────────────────────────────────────

  it('Check B fails a fixture doc naming a removed API in plain backticks', () => {
    withFixture('Tooltip = `ChartCard` / `ChartTooltip` primitives.\n', (file) => {
      const failures = checkB([file])
      expect(failures).toHaveLength(1)
      expect(failures[0]?.line).toBe(1)
      expect(failures[0]?.name).toBe('ChartTooltip')
      expect(failures[0]?.replacement).toBe('the `tooltip` prop (ChartTooltipConfig)')
    })
  })

  it('Check B passes a fixture using only the live replacement name', () => {
    withFixture('Tooltip = `ChartCard` / `ChartTooltipConfig` primitives.\n', (file) => {
      expect(checkB([file])).toEqual([])
    })
  })

  it('Check B sees through HTML entities and tags — the guard claims "in any form"', () => {
    // Not an adversarial threat model: these docs are written by us and by agents, and nobody
    // drifts a doc by entity-encoding a letter. This exists because a gate whose stated invariant
    // is wider than its implementation earns trust it has not got.
    withFixture('See ChartTool&#116;ip for details.\n', (file) => {
      expect(checkB([file])[0]?.name).toBe('ChartTooltip')
    })
    withFixture('See ChartTool<span></span>tip for details.\n', (file) => {
      expect(checkB([file])[0]?.name).toBe('ChartTooltip')
    })
  })

  // ── Check D: deleted-doc citations ──────────────────────────────────────────

  it('Check D fails a fixture doc citing a deleted doc path', () => {
    withFixture('The law is in docs/waves/RESPONSIVE-SPEC.md §4.\n', (file) => {
      const failures = checkD([file], [])
      expect(failures).toHaveLength(1)
      expect(failures[0]?.line).toBe(1)
      expect(failures[0]?.doc).toBe('RESPONSIVE-SPEC.md')
    })
  })

  it('Check D passes a fixture naming the current home instead', () => {
    withFixture('The law is in docs/DESIGN-CORE.md §9.\n', (file) => {
      expect(checkD([file], [])).toEqual([])
    })
  })

  it('findRepoMdFiles prunes node_modules/.git/dist/.claude at any depth and finds deep docs elsewhere', () => {
    const root = mkdtempSync(join(tmpdir(), 'agent-doc-drift-walk-'))
    const files = [
      'README.md',
      'docs/a/b/c/deep.md',
      'packages/x/node_modules/dep/README.md',
      '.git/info/notes.md',
      'packages/x/dist/bundled.md',
      '.claude/worktrees/w/AGENTS.md',
      'apps/y/.claude/scratch.md',
      'docs/notes.txt',
    ]
    try {
      for (const file of files) {
        mkdirSync(join(root, file, '..'), { recursive: true })
        writeFileSync(join(root, file), '# x\n')
      }
      const found = findRepoMdFiles(root)
        .map((file) => relative(root, file))
        .toSorted()
      expect(found).toEqual(['README.md', 'docs/a/b/c/deep.md'])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('DELETED_DOCS still names a replacement for every entry', () => {
    for (const [doc, replacement] of Object.entries(DELETED_DOCS)) {
      expect([doc, replacement.length > 0]).toEqual([doc, true])
    }
  })

  // ── denylist self-consistency ────────────────────────────────────────────────

  it('fires when a denylisted name looks live again', () => {
    const [firstRemoved] = Object.keys(REMOVED_APIS)
    expect(firstRemoved).toBeDefined()
    const reintroduced = new Set([firstRemoved as string])
    const failures = checkDenylistIsGenuinelyRemoved(reintroduced)
    expect(failures).toHaveLength(1)
    expect(failures[0]).toContain(firstRemoved)
  })

  // ── the comment mask ──────────────────────────────────────────────────────

  it('reads the // of a URL as no comment start, and keeps a later comment on the line', () => {
    const masked = maskToComments(
      "const DOC_URL = 'https://example.com/removed-info' // real note\n",
    )
    expect(masked).not.toContain('example.com/removed-info')
    expect(masked).toContain('real note')
  })
})
