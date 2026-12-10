import { describe, expect, test } from 'bun:test'
import { cn, cnCacheStats } from './cn'

const LIMIT = 512

describe('cn: merge cache', () => {
  test('a repeated input is merged once', () => {
    const before = cnCacheStats().misses
    const first = cn('p-2 px-4', 'text-red-500', 'text-display')
    for (let i = 0; i < 100; i++) {
      expect(cn('p-2 px-4', 'text-red-500', 'text-display')).toBe(first)
    }
    expect(cnCacheStats().misses - before).toBe(1)
  })

  test('the cache is bounded', () => {
    for (let i = 0; i < LIMIT * 4; i++) cn(`m-${i}`)
    expect(cnCacheStats().size).toBeLessThanOrEqual(LIMIT)
  })

  test('eviction drops the least recently used input', () => {
    cn('w-1')
    for (let i = 0; i < LIMIT * 2; i++) {
      cn(`h-${i}`)
      cn('w-1')
    }
    const before = cnCacheStats().misses
    expect(cn('w-1')).toBe('w-1')
    expect(cnCacheStats().misses - before).toBe(0)
  })
})
