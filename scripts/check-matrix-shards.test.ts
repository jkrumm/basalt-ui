import { describe, expect, test } from 'bun:test'
import { checkShards, parseShardLog } from './check-matrix-shards'

const waivers = (declared: string[], matched: string[]) =>
  `matrix-waivers ${JSON.stringify({ declared, matched })}\n`

const log = (index: number, count: number, ran: number, total: number, files = 6) =>
  ` ${ran} pass\n 0 fail\nmatrix-shard ${index}/${count} ran=${ran} total=${total}\n${waivers([], [])}Ran ${ran} tests across ${files} files. [41.00s]\n`

const good = [log(1, 4, 51, 200), log(2, 4, 50, 200), log(3, 4, 50, 200), log(4, 4, 49, 200)]

describe('parseShardLog', () => {
  test('reads the shard line and the file count', () => {
    expect(parseShardLog(log(2, 4, 50, 200))).toEqual({
      index: 2,
      count: 4,
      ran: 50,
      total: 200,
      files: 6,
      waivers: { declared: [], matched: [] },
    })
  })
  test('is null without the summary or without the shard line', () => {
    expect(parseShardLog('error: browser launch failed')).toBeNull()
    expect(parseShardLog('Ran 5 tests across 6 files.')).toBeNull()
  })
})

describe('checkShards', () => {
  test('passes when the shards add up to the matrix', () => {
    expect(checkShards(good, 4, 6).ok).toBe(true)
  })
  test('fails when a shard ran less than its share', () => {
    const r = checkShards([good[0]!, good[1]!, log(3, 4, 40, 200), good[3]!], 4, 6)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('190')
  })
  test('fails on a missing shard log, a crashed shard or a repeated index', () => {
    expect(checkShards(good.slice(1), 4, 6).ok).toBe(false)
    expect(checkShards([good[0]!, good[1]!, 'crashed', good[3]!], 4, 6).ok).toBe(false)
    expect(checkShards([good[0]!, good[1]!, good[1]!, good[3]!], 4, 6).ok).toBe(false)
  })
  test('fails when a shard ran fewer files than the matrix has', () => {
    const r = checkShards([good[0]!, log(2, 4, 50, 200, 5), good[2]!, good[3]!], 4, 6)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('files')
  })
  test('fails when the shards disagree on the cell count or were cut for another n', () => {
    expect(checkShards([good[0]!, log(2, 4, 50, 199), good[2]!, good[3]!], 4, 6).ok).toBe(false)
    expect(checkShards(good, 5, 6).ok).toBe(false)
    expect(
      checkShards(
        good.map((_, i) => log(i + 1, 3, 1, 4)),
        4,
        6,
      ).ok,
    ).toBe(false)
  })
  test('a selection of routes: the matrix must hold the cells the plan counted', () => {
    const one = [log(1, 1, 6, 6)]
    expect(checkShards(one, 1, 6, 6).ok).toBe(true)
    const r = checkShards(one, 1, 6, 8)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('plan counted 8')
  })
  test('a selection that ran fewer cells than the matrix has for it still fails', () => {
    const r = checkShards([log(1, 1, 5, 6)], 1, 6, 6)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('shards ran 5 cells')
  })
  test('a whole run: a waiver one shard matched passes, a made-up one that none matched fails', () => {
    const real = '/charts axe /contrast/'
    const madeUp = '/charts axe /never there/'
    const shardsWith = (declared: string[]) =>
      good.map((text, i) => text.replace(waivers([], []), waivers(declared, i === 2 ? [real] : [])))
    expect(checkShards(shardsWith([real]), 4, 6).ok).toBe(true)
    const r = checkShards(shardsWith([real, madeUp]), 4, 6)
    expect(r.ok).toBe(false)
    expect(r.message).toContain(madeUp)
    expect(r.message).not.toContain(real)
  })
  test('a whole run without a waiver line fails; a selection needs none', () => {
    const bare = [log(1, 1, 6, 6).replace(waivers([], []), '')]
    expect(checkShards(bare, 1, 6).ok).toBe(false)
    expect(checkShards(bare, 1, 6, 6).ok).toBe(true)
  })
})
