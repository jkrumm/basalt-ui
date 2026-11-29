import { describe, expect, it } from 'bun:test'

import { generateRouteTree, typechecksBeforeTree } from './route-tree'

describe('typechecksBeforeTree', () => {
  it.each(['tsc -b && vite build', 'tsc', 'tsc -b; vite build', 'npx tsc -b && vite build'])(
    'flags %s',
    (script) => expect(typechecksBeforeTree(script)).toBe(true),
  )

  it.each([
    'vite build && tsc -b',
    'vite && tsc',
    'tsr generate && tsc -b',
    'vite build',
    'echo hi',
    'tsc-alias && vite build',
  ])('passes %s', (script) => expect(typechecksBeforeTree(script)).toBe(false))
})

describe('generateRouteTree', () => {
  it('names why when the router plugin does not resolve from the app', async () => {
    expect(await generateRouteTree('/nonexistent-basalt-app')).toContain('router-plugin')
  })
})
