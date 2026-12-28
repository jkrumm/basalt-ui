import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * `factory land` takes the base's side of a `merge=generated` file on a rebase and trusts `make merge-regenerate` to
 * write it again. A marked path that was renamed or deleted would leave its successor to conflict.
 */
const ROOT = new URL('..', import.meta.url).pathname

const git = (args: string[]): string =>
  spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout

const marked = readFileSync(join(ROOT, '.gitattributes'), 'utf8')
  .split('\n')
  .filter((line) => /\smerge=generated(-blocks)?$/.test(line))
  .map((line) => line.split(/\s/)[0]!)

describe('generated files', () => {
  test('every marked path is a tracked file', () => {
    const tracked = new Set(git(['ls-files']).split('\n'))
    expect(marked).toContain('packages/basalt-ui/MIGRATING.md')
    expect(marked.filter((path) => !tracked.has(path))).toEqual([])
  })
})
