import { describe, expect, it } from 'bun:test'

import { fileSeconds, parseLanes } from './ci-lanes'
import { parseLayoutJobLog } from './ci-plan'

describe('parseLanes', () => {
  it('reads the shards of a job', () => {
    expect(parseLanes('[{"n":4,"files":["./a.layout.test.ts"]}]')).toEqual([
      { n: 4, files: ['./a.layout.test.ts'] },
    ])
  })

  it('refuses no shard, and a shard without a file: bun test with no path runs the whole repo', () => {
    expect(() => parseLanes(undefined)).toThrow('names no shard')
    expect(() => parseLanes('[{"n":2,"files":[]}]')).toThrow('shard 2 names no file')
  })
})

describe('fileSeconds', () => {
  const lines = [
    { at: 100, line: 'bun test v1.4.2' },
    { at: 100.5, line: '::group::packages/x/a.layout.test.ts:' },
    { at: 101, line: '(pass) a > one [500.00ms]' },
    { at: 102, line: '::endgroup::' },
    // outside GitHub the header has no group prefix
    { at: 103.5, line: 'packages/x/b.layout.test.ts:' },
    { at: 107.75, line: 'Ran 2 tests across 2 files. [7.25s]' },
  ]

  it('takes each file from its group line to the next, the last to the Ran line', () => {
    expect(fileSeconds(lines)).toEqual({
      'packages/x/a.layout.test.ts': 3,
      'packages/x/b.layout.test.ts': 4.25,
    })
  })

  it('is what the weights read back from a job log', () => {
    const log = Object.entries(fileSeconds(lines))
      .map(([file, s]) => `2026-11-29T10:00:00.000Z layout-seconds ${file} ${s.toFixed(1)}`)
      .join('\n')
    expect(parseLayoutJobLog(log)).toEqual({
      'packages/x/a.layout.test.ts': 3,
      'packages/x/b.layout.test.ts': 4.3,
    })
  })
})
