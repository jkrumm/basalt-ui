import { describe, expect, it } from 'bun:test'

import { checkShards } from './check-astro-shards'
import type { ShardResults } from './check-astro-shards'

const REGISTRY = ['a', 'b', 'c']
const shard = (name: string, ids: string[], registry = REGISTRY): ShardResults => ({
  shard: name,
  registry,
  parts: ids.map((id) => ({ id })),
})

describe('checkShards', () => {
  it('passes when the shards measured every part once', () => {
    const result = checkShards([shard('1/2', ['a', 'c']), shard('2/2', ['b'])], 2, REGISTRY)
    expect(result).toEqual({
      ok: true,
      message: '2 shards measured 3 parts, the registry has 3, the record 3',
    })
  })

  it('fails on a shard that left no results', () => {
    expect(checkShards([shard('1/2', ['a', 'c'])], 2, REGISTRY).ok).toBe(false)
  })

  it('fails on a registry or recorded part no shard measured', () => {
    const short = [shard('1/2', ['a']), shard('2/2', ['b'])]
    expect(checkShards(short, 2, REGISTRY).message).toBe('not measured: c')
    const all = [shard('1/2', ['a', 'c']), shard('2/2', ['b'])]
    expect(checkShards(all, 2, [...REGISTRY, 'gone']).message).toBe('not measured: gone')
  })

  it('fails on a part measured twice, and on shards of different registries', () => {
    expect(checkShards([shard('1/2', ['a', 'c']), shard('2/2', ['b', 'a'])], 2, REGISTRY).ok).toBe(
      false,
    )
    expect(
      checkShards([shard('1/2', ['a', 'c']), shard('2/2', ['b'], ['a', 'b'])], 2, REGISTRY).ok,
    ).toBe(false)
  })
})
