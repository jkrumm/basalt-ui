/**
 * `buildFontsCss` — the pure CSS-building half of the `{ fonts }` option: the `--basalt-font-*`
 * declarations for a resolved config. It needs no render at all, so this suite calls it directly
 * rather than mounting anything.
 */
import { describe, expect, test } from 'bun:test'
import { buildFontsCss } from './core'

describe('buildFontsCss', () => {
  test('returns empty string when fonts is undefined', () => {
    expect(buildFontsCss(undefined)).toBe('')
  })

  test('returns empty string when fonts is an empty object', () => {
    expect(buildFontsCss({})).toBe('')
  })

  test('emits a --basalt-font-sans declaration for a provided sans value', () => {
    const css = buildFontsCss({ sans: 'Inter, sans-serif' })
    expect(css).toContain('--basalt-font-sans: Inter, sans-serif;')
  })

  test('emits declarations only for the provided keys, omitting the rest', () => {
    const css = buildFontsCss({ sans: 'Inter, sans-serif' })
    expect(css).not.toContain('--basalt-font-head')
    expect(css).not.toContain('--basalt-font-mono')
  })

  test('emits all three declarations under one :root block when all three are provided', () => {
    const css = buildFontsCss({
      sans: 'Inter, sans-serif',
      head: 'Poppins, sans-serif',
      mono: 'Fira Code, monospace',
    })
    expect(css).toContain(':root {')
    expect(css).toContain('--basalt-font-sans: Inter, sans-serif;')
    expect(css).toContain('--basalt-font-head: Poppins, sans-serif;')
    expect(css).toContain('--basalt-font-mono: Fira Code, monospace;')
  })

  test('takes the added word space off a head face of the app', () => {
    expect(buildFontsCss({ head: "'Nunito Sans', sans-serif" })).toContain(
      '--basalt-font-head-word-space: 0em;',
    )
  })

  test('throws on values that could break out of the emitted declaration', () => {
    expect(() => buildFontsCss({ sans: 'Inter; } body { color: red' })).toThrow(
      /Invalid fonts.sans/,
    )
    expect(() => buildFontsCss({ head: 'Poppins }' })).toThrow(/Invalid fonts.head/)
    expect(() => buildFontsCss({ mono: 'Fira /* x */ Code' })).toThrow(/Invalid fonts.mono/)
    expect(() => buildFontsCss({ sans: "'Segoe UI', system-ui, sans-serif" })).not.toThrow()
  })
})
