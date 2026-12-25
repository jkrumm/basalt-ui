import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  appsToBuild,
  fileSeconds,
  laneCount,
  localLanes,
  parseLanes,
  workspacesToBuild,
} from './ci-lanes'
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

describe('laneCount', () => {
  it("is CI's three, or what a step host's grant holds, or what LAYOUT_LANES asks", () => {
    expect(laneCount({})).toBe(3)
    expect(laneCount({ FACTORY_STEP_CORES: '8', FACTORY_STEP_MEM_MIB: '16384' })).toBe(3)
    expect(laneCount({ FACTORY_STEP_CORES: '2', FACTORY_STEP_MEM_MIB: '16384' })).toBe(2)
    expect(laneCount({ FACTORY_STEP_CORES: '8', FACTORY_STEP_MEM_MIB: '1500' })).toBe(1)
    expect(laneCount({ LAYOUT_LANES: '1', FACTORY_STEP_CORES: '8' })).toBe(1)
  })
})

describe('localLanes', () => {
  const files = ['./d', './a', './b', './c']
  const weights = { a: 60, b: 30, c: 30, d: 1 }

  it('packs by weight and keeps each shard in the order given, so an earlier failure stays first', () => {
    const lanes = localLanes(files, weights, 2)
    expect(lanes.flatMap((lane) => lane.files).toSorted()).toEqual(files.toSorted())
    for (const lane of lanes)
      expect(lane.files).toEqual(files.filter((file) => lane.files.includes(file)))
    expect(lanes).toHaveLength(2)
  })

  it('runs the shard of the first file first, so an earlier failure leads the whole run', () => {
    expect(localLanes(['./b', './a'], weights, 2).map((lane) => lane.files)).toEqual([
      ['./b'],
      ['./a'],
    ])
  })

  it('starts no shard for less than twenty seconds of tests', () => {
    expect(localLanes(['./b', './c'], { b: 12, c: 12 }, 3)).toHaveLength(1)
    expect(localLanes(['./a'], weights, 3)).toHaveLength(1)
  })
})

describe('workspacesToBuild', () => {
  it('builds the package before the apps for the file that packs the built dist', () => {
    const packs = readFileSync(
      join(
        import.meta.dir,
        '../packages/basalt-ui/tests/layout/one-look/tokens-install.layout.test.ts',
      ),
      'utf8',
    )
    const serves = "join(ROOT, 'apps/expression/dist')"
    expect(workspacesToBuild([serves, packs], () => false)).toEqual([
      'basalt-ui',
      '@basalt-ui/expression',
    ])
    expect(workspacesToBuild(["import { initLayoutSuite } from './harness'"], () => false)).toEqual(
      [],
    )
  })
})

describe('appsToBuild', () => {
  const none = () => false

  it('names the apps a file serves and nobody built', () => {
    expect(appsToBuild(["import { servePlayground } from './playground-dist'"], none)).toEqual([
      'playground',
    ])
    expect(appsToBuild(["join(ROOT, 'apps/expression/dist')"], none)).toEqual(['expression'])
    expect(appsToBuild(["join(ROOT, 'apps/expression/dist')"], () => true)).toEqual([])
    expect(appsToBuild(["import { initLayoutSuite } from './harness'"], none)).toEqual([])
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
