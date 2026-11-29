import { describe, expect, test } from 'bun:test'
import { externalHref } from './href'

describe('externalHref', () => {
  test('throws on an in-app path, which a route opens through navTarget', () => {
    expect(() => externalHref('/x')).toThrow()
  })

  test('returns a URL on an allowed scheme, or a fragment, unchanged', () => {
    for (const url of [
      'https://x.dev/a',
      'http://x.dev/a',
      'mailto:a@x.dev',
      'tel:+4930123',
      '#row-2',
    ]) {
      const href: string = externalHref(url)
      expect(href).toBe(url)
    }
  })

  test('throws on a scheme that can run or carry a page, and on a relative or folded path', () => {
    for (const url of [
      'data:text/html,<script>alert(1)</script>',
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'vbscript:x',
      'file:///etc/passwd',
      'runs/12',
      '//evil.example/x',
      '/\\evil.example',
      'https://x.dev/a\nb',
      ' https://x.dev',
    ]) {
      expect(() => externalHref(url)).toThrow()
    }
  })
})
