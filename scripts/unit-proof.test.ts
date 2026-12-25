import { afterAll, describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'

import { begin, commit } from './build-stamp'
import { prove, readProof, recordPick, snapshot } from './unit-proof'

describe('recordPick', () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'unit-proof-')))
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  const put = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  const green = () => {
    const tree = snapshot(root) as string
    recordPick(root, { tree, tests: ['a.test.ts'] }, {})
    prove(root)
    return tree
  }

  spawnSync('git', ['init', '-q'], { cwd: root })
  put('.gitignore', 'node_modules/\ndist/\nllms.txt\n')
  put('packages/basalt-ui/src/a.ts', 'export const a = 1')

  test('a run on a stale dist leaves the earlier proof, one on a fresh dist replaces it', () => {
    begin(root)
    put('packages/basalt-ui/dist/a.js', 'built')
    put('packages/basalt-ui/llms.txt', 'llms')
    commit(root)
    const built = green()
    expect(readProof(root)?.tree).toBe(built)

    put('packages/basalt-ui/src/a.ts', 'export const a = 2')
    const stale = green()
    expect(stale).not.toBe(built)
    expect(readProof(root)?.tree).toBe(built)

    begin(root)
    commit(root)
    // a relative root, as scripts/unit-test.ts passes it
    recordPick(relative(process.cwd(), root), { tree: stale, tests: [] }, {})
    prove(root)
    expect(readProof(root)?.tree).toBe(stale)
  }, 60_000)
})
