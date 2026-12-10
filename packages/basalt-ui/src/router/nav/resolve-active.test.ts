import { describe, expect, test } from 'bun:test'
import { decodePath, navItemPath, resolveActive } from './resolve-active'
import type { ReadNavConfig, ReadNavItem } from './types'

const item = (id: string, to: string, extra: Partial<ReadNavItem> = {}): ReadNavItem => ({
  id,
  label: id,
  link: { to },
  ...extra,
})
const navOf = (...items: ReadNavItem[]): ReadNavConfig => ({
  sections: [{ id: 's', label: 'S', items }],
})
const scenario = (name: string): ReadNavItem => ({
  id: name,
  label: name,
  link: { to: '/scenarios/$name', params: { name } },
})
const activeOf = (nav: ReadNavConfig, pathname: string) => resolveActive(nav, pathname).activeId

describe('resolveActive examples', () => {
  test("'/' matches only '/'", () => {
    const nav = navOf(item('home', '/'), item('a', '/a'))
    expect(activeOf(nav, '/')).toBe('home')
    expect(activeOf(nav, '/a')).toBe('a')
    expect(activeOf(nav, '/zzz')).toBeUndefined()
  })

  test('prefix matches on a segment boundary only', () => {
    const nav = navOf(item('a', '/a'))
    expect(activeOf(nav, '/a')).toBe('a')
    expect(activeOf(nav, '/a/b')).toBe('a')
    expect(activeOf(nav, '/ab')).toBeUndefined()
  })

  test('exact: true matches equality only', () => {
    const nav = navOf(item('a', '/a', { exact: true }))
    expect(activeOf(nav, '/a')).toBe('a')
    expect(activeOf(nav, '/a/b')).toBeUndefined()
  })

  test('the most specific item wins', () => {
    const nav = navOf(item('reports', '/reports'), item('daily', '/reports/daily'))
    expect(activeOf(nav, '/reports/daily')).toBe('daily')
    expect(activeOf(nav, '/reports/weekly')).toBe('reports')
  })

  test('a tie keeps the first item in definition order', () => {
    const nav = navOf(item('first', '/a'), item('second', '/a'))
    expect(activeOf(nav, '/a')).toBe('first')
  })

  test('a tie between an item and one below it goes to the one below', () => {
    const nav = navOf(
      item('top', '/a', { children: [item('mid', '/a', { children: [item('leaf', '/a')] })] }),
      item('other', '/a'),
    )
    expect(activeOf(nav, '/a')).toBe('leaf')
    expect(activeOf(nav, '/a/b')).toBe('leaf')
  })

  test('an equality hit beats a prefix hit of equal specificity', () => {
    const nav = navOf(item('prefix', '/a/b'), item('splat', '/a/$'))
    expect(activeOf(nav, '/a/b/c')).toBe('splat')
  })

  test('items sharing one param template are told apart by link.params', () => {
    const nav = navOf(scenario('c10'), scenario('c13'), item('any', '/scenarios/$name'))
    expect(activeOf(nav, '/scenarios/c13')).toBe('c13')
    expect(activeOf(nav, '/scenarios/c10')).toBe('c10')
    expect(activeOf(nav, '/scenarios/c99')).toBe('any')
    expect(activeOf(nav, '/scenarios/c13/detail')).toBe('c13')
    expect(activeOf(navOf(scenario('a b')), '/scenarios/a%20b')).toBe('a b')
  })

  test('$param matches one non-empty segment, a trailing $ the rest', () => {
    const nav = navOf(item('month', '/finance/$month', { exact: true }), item('files', '/files/$'))
    expect(activeOf(nav, '/finance/2026-11')).toBe('month')
    expect(activeOf(nav, '/finance')).toBeUndefined()
    expect(activeOf(nav, '/finance/a/b')).toBeUndefined()
    expect(activeOf(nav, '/files/a/b/c')).toBe('files')
  })

  test('activeWhen replaces path matching', () => {
    const nav = navOf(
      item('jobs', '/jobs', { activeWhen: ({ pathname }) => pathname.startsWith('/runs') }),
    )
    expect(activeOf(nav, '/runs/1')).toBe('jobs')
    expect(activeOf(nav, '/jobs')).toBeUndefined()
  })

  test('children and pinned items resolve; ancestors are the path above the winner', () => {
    const nav: ReadNavConfig = {
      sections: [
        {
          id: 's',
          label: 'S',
          items: [
            item('top', '/top', {
              children: [item('mid', '/top/mid', { children: [item('leaf', '/top/mid/leaf')] })],
            }),
          ],
        },
      ],
      pinned: [item('settings', '/settings')],
    }
    const leaf = resolveActive(nav, '/top/mid/leaf')
    expect(leaf.activeId).toBe('leaf')
    expect([...leaf.ancestorIds].toSorted()).toEqual(['mid', 'top'])
    const pinned = resolveActive(nav, '/settings')
    expect(pinned.activeId).toBe('settings')
    expect(pinned.ancestorIds.size).toBe(0)
    expect(resolveActive(nav, '/nowhere')).toEqual({
      activeId: undefined,
      ancestorIds: new Set(),
    })
  })
})

// ── seeded property test ─────────────────────────────────────────────────────────────────────────

/** mulberry32: a tiny seeded PRNG, so a failing case is reproducible from its seed. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rng = () => number
const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!

const PATH_SEGS = ['a', 'b', 'c', 'x', 'ab'] as const
const TEMPLATE_SEGS = ['a', 'b', 'c', '$id'] as const

function genTemplate(rng: Rng, allowSplat: boolean): string {
  const n = Math.floor(rng() * 4)
  const segs: string[] = Array.from({ length: n }, () => pick(rng, TEMPLATE_SEGS))
  if (allowSplat && n > 0 && rng() < 0.2) segs.push('$')
  return `/${segs.join('/')}`
}

function genTree(rng: Rng, allowSplat: boolean, allowActiveWhen: boolean) {
  let counter = 0
  const parentOf = new Map<string, string | undefined>()
  const genItem = (depth: number, parent: string | undefined): ReadNavItem => {
    const id = `i${counter++}`
    parentOf.set(id, parent)
    const children =
      depth < 2 && rng() < 0.35
        ? Array.from({ length: 1 + Math.floor(rng() * 2) }, () => genItem(depth + 1, id))
        : undefined
    return {
      id,
      label: id,
      link: { to: genTemplate(rng, allowSplat) },
      ...(rng() < 0.2 && { exact: true }),
      ...(allowActiveWhen &&
        rng() < 0.1 && { activeWhen: ({ pathname }: { pathname: string }) => pathname === '/a/x' }),
      ...(children && { children }),
    }
  }
  const genItems = (): ReadNavItem[] =>
    Array.from({ length: 1 + Math.floor(rng() * 4) }, () => genItem(0, undefined))
  const nav: ReadNavConfig = {
    sections: Array.from({ length: 1 + Math.floor(rng() * 3) }, (_, i) => ({
      id: `sec${i}`,
      label: `Sec ${i}`,
      items: genItems(),
    })),
    ...(rng() < 0.5 && { pinned: genItems() }),
  }
  return { nav, parentOf }
}

const genPath = (rng: Rng): string => {
  const n = Math.floor(rng() * 5)
  return `/${Array.from({ length: n }, () => pick(rng, PATH_SEGS)).join('/')}`
}

function* walkItems(items: ReadonlyArray<ReadNavItem>): Generator<ReadNavItem> {
  for (const it of items) {
    yield it
    if (it.children) yield* walkItems(it.children)
  }
}

function* allItems(nav: ReadNavConfig): Generator<ReadNavItem> {
  for (const s of nav.sections) yield* walkItems(s.items)
  if (nav.pinned) yield* walkItems(nav.pinned)
}

const segs = (p: string): string[] => p.split('/').filter(Boolean)
/** Independent oracle: the template equals the pathname segment for segment (no splat). */
const equalsPath = (to: string, pathname: string): boolean => {
  const t = segs(to)
  const p = segs(pathname)
  return t.length === p.length && t.every((s, i) => s.startsWith('$') || s === p[i])
}

describe('resolveActive properties (seeded)', () => {
  const RUNS = 300
  for (let seed = 1; seed <= RUNS; seed++) {
    test(`seed ${seed}`, () => {
      const rng = mulberry32(seed)
      const { nav, parentOf } = genTree(rng, true, true)
      for (let k = 0; k < 8; k++) {
        const pathname = genPath(rng)
        const result = resolveActive(nav, pathname)
        // deterministic
        expect(resolveActive(nav, pathname)).toEqual(result)
        // at most one active, and ancestors never include it
        expect(result.ancestorIds.has(result.activeId ?? '')).toBe(false)
        if (result.activeId === undefined) {
          expect(result.ancestorIds.size).toBe(0)
          continue
        }
        // every ancestor is a strict ancestor on the winner's parent chain
        const chain = new Set<string>()
        for (let p = parentOf.get(result.activeId); p; p = parentOf.get(p)) chain.add(p)
        expect(result.ancestorIds).toEqual(chain)
      }
    })
  }

  test('an exact match beats a prefix match (no splat, no activeWhen)', () => {
    let checked = 0
    for (let seed = 1; seed <= RUNS; seed++) {
      const rng = mulberry32(seed * 7919)
      const { nav } = genTree(rng, false, false)
      for (let k = 0; k < 8; k++) {
        const pathname = genPath(rng)
        const equal = [...allItems(nav)].filter((it) => equalsPath(it.link.to, pathname))
        if (equal.length === 0) continue
        checked++
        const { activeId } = resolveActive(nav, pathname)
        const winner = [...allItems(nav)].find((it) => it.id === activeId)
        expect(winner).toBeDefined()
        expect(equalsPath(winner!.link.to, pathname)).toBe(true)
      }
    }
    expect(checked).toBeGreaterThan(50)
  })

  test("'/' matches only '/'", () => {
    for (let seed = 1; seed <= RUNS; seed++) {
      const rng = mulberry32(seed * 104729)
      const { nav } = genTree(rng, true, false)
      const root = [...allItems(nav)].filter((it) => it.link.to === '/')
      for (let k = 0; k < 8; k++) {
        const pathname = genPath(rng)
        if (pathname === '/') continue
        const { activeId } = resolveActive(nav, pathname)
        for (const r of root) expect(activeId).not.toBe(r.id)
      }
    }
  })
})

describe('navItemPath and decodePath, the breadcrumb matcher', () => {
  const item = (to: string, params?: object) => ({
    link: params === undefined ? { to } : { to, params },
  })

  test('a static item is its own path', () => {
    expect(navItemPath(item('/ref/parts'), '/ref/parts/x')).toBe('/ref/parts')
  })

  test('an unpinned param takes the decoded pathname segment, a pinned one its value', () => {
    expect(navItemPath(item('/runs/$id'), '/runs/run%207/logs')).toBe('/runs/run 7')
    expect(navItemPath(item('/runs/$id', { id: 'run 7' }), '/runs/run%207/logs')).toBe(
      '/runs/run 7',
    )
    expect(decodePath('/runs/run%207/logs')).toBe('/runs/run 7/logs')
  })

  test('a splat or a template longer than the pathname has no path', () => {
    expect(navItemPath(item('/files/$'), '/files/a/b')).toBeUndefined()
    expect(navItemPath(item('/a/b/c'), '/a/b')).toBeUndefined()
  })
})
