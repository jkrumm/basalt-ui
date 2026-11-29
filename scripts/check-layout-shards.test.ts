import { describe, expect, test } from 'bun:test'
import { checkPlanned, checkShards, shardFiles, shardSeconds, spread } from './check-layout-shards'

const log = (files: number) => ` 100 pass\n 0 fail\nRan 100 tests across ${files} files. [41.00s]\n`

describe('shardFiles', () => {
  test('reads the file count of the summary line', () => {
    expect(shardFiles(log(22))).toBe(22)
    expect(shardFiles('Ran 1 test across 1 file.')).toBe(1)
  })
  test('is null without a summary line', () => {
    expect(shardFiles('error: browser launch failed')).toBeNull()
  })
})

describe('checkShards', () => {
  test('passes when the shards add up to the suite', () => {
    expect(checkShards([log(22), log(21), log(21), log(21)], 4, 85).ok).toBe(true)
  })
  test('fails when a shard ran less than its share', () => {
    const r = checkShards([log(22), log(21), log(20), log(21)], 4, 85)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('84')
  })
  test('fails on a missing shard log or a log with no summary', () => {
    expect(checkShards([log(85)], 4, 85).ok).toBe(false)
    expect(checkShards([log(22), log(21), 'crashed', log(21)], 4, 64).ok).toBe(false)
  })
})

describe('checkPlanned', () => {
  test('passes when every shard ran the files the plan gave it', () => {
    expect(checkPlanned([log(47), log(47), log(46), log(46)], [47, 47, 46, 46], 186).ok).toBe(true)
  })
  test('passes a partial plan of one shard', () => {
    expect(checkPlanned([log(3)], [3]).ok).toBe(true)
  })
  test('fails when a shard ran fewer files than planned, naming the shard', () => {
    const r = checkPlanned([log(3), log(1)], [3, 2])
    expect(r.ok).toBe(false)
    expect(r.message).toContain('shard 2 ran 1, planned 2')
  })
  test('fails when a shard ran more files than planned (a filter that matched a neighbour)', () => {
    expect(checkPlanned([log(4)], [3]).ok).toBe(false)
  })
  test('fails on a shard log without a summary line', () => {
    const r = checkPlanned(['crashed'], [3])
    expect(r.ok).toBe(false)
    expect(r.message).toContain('no summary line')
  })
  test('fails on a missing shard log', () => {
    expect(checkPlanned([log(3)], [3, 2]).ok).toBe(false)
  })
  test('on a whole run the plan must add up to the suite', () => {
    const r = checkPlanned([log(47), log(46)], [47, 46], 94)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('the suite has 94')
  })
})

describe('shardSeconds and spread', () => {
  test('reads seconds and milliseconds', () => {
    expect(shardSeconds(log(1))).toBe(41)
    expect(shardSeconds('Ran 1 test across 1 file. [250.00ms]')).toBe(0.25)
    expect(shardSeconds('Ran 1 test across 1 file.')).toBeNull()
  })
  test('is the slowest over the fastest, a warning past 20 percent', () => {
    const at = (s: number) => `Ran 1 test across 1 file. [${s}.00s]`
    expect(spread([at(100), at(110), at(105)])).toMatchObject({ over: false })
    expect(spread([at(100), at(130)])).toMatchObject({ over: true })
  })
  test('is null when a shard has no time', () => {
    expect(spread(['crashed', log(1)])).toBeNull()
  })
})
