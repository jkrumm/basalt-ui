import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TOUR_STOPS } from './english'
import {
  PLAYGROUND,
  appOf,
  expressionPaths,
  parseRoutes,
  routePaths,
  scenarioPaths,
} from './routes'

describe('TOUR_STOPS', () => {
  test('reads every destination of the demo nav for English', () => {
    const nav = readFileSync(join(PLAYGROUND, 'src/demo/nav-model.tsx'), 'utf8')
    const paths = [...nav.matchAll(/linkOptions\(\{ to: '([^']+)'/g)].map((m) => m[1] as string)
    expect(paths.length).toBeGreaterThan(0)
    expect(paths.filter((path) => TOUR_STOPS[path] === undefined)).toEqual([])
  })
})

describe('parseRoutes', () => {
  test('unset or empty keeps every route', () => {
    expect(parseRoutes(undefined)).toBeNull()
    expect(parseRoutes('')).toBeNull()
  })

  test('names a route and a scenario', () => {
    expect([...(parseRoutes('/table, /scenarios/expr-n04, /scenarios') ?? [])]).toEqual([
      '/table',
      '/scenarios/expr-n04',
      '/scenarios',
    ])
  })

  test('a path that is no route throws, so a typo cannot run an empty matrix', () => {
    expect(() => parseRoutes('/scenarios/expr-nope')).toThrow('names no route')
  })
})

describe('routePaths', () => {
  test('reads the playground routes', () => {
    const paths = routePaths()
    expect(paths).toContain('/overview')
    expect(paths).toContain('/')
    expect(paths).toContain('/table')
  })

  test('names the expression index and every scenario once, each served by its own app', () => {
    expect(expressionPaths()).toContain('/scenarios')
    expect(expressionPaths()).toContain('/scenarios/expr-n04')
    expect(appOf('/scenarios/expr-n04')).toBe('expression')
    expect(appOf('/scenarios')).toBe('expression')
    expect(appOf('/scenarios/mdx')).toBe('playground')
    expect(appOf('/table')).toBe('playground')
    // The expression app owns every expression scenario: the playground registers none.
    expect(scenarioPaths().filter((p) => p.startsWith('/scenarios/expr-')).length).toBe(
      expressionPaths().length - 1,
    )
  })

  test('names every scenario once', () => {
    const paths = scenarioPaths()
    expect(paths).toContain('/scenarios/expr-n04')
    expect(new Set(paths).size).toBe(paths.length)
  })

  test('skips the root route and maps the dynamic one to a concrete scenario', () => {
    const paths = routePaths()
    expect(paths.some((p) => p.includes('__root'))).toBe(false)
    expect(paths.some((p) => p.includes('$'))).toBe(false)
    expect(paths.some((p) => p.startsWith('/scenarios/'))).toBe(true)
  })
})
