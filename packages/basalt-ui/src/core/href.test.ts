import { describe, expect, test } from 'bun:test'
import { externalHref } from './href'

describe('externalHref', () => {
  test('throws on an in-app path, which a route opens through navTarget', () => {
    expect(() => externalHref('/x')).toThrow()
  })

  test('returns an absolute URL unchanged', () => {
    const href: string = externalHref('https://x.dev/a')
    expect(href).toBe('https://x.dev/a')
  })
})
