/**
 * `css/base.css` reach guards: the rules that fire on a consumer's own markup.
 *
 * `tailwind.css` imports this sheet, so everything in it lands in every app. The heading rule matches
 * bare `h1`–`h6` by design, but must read a width knob so a consumer layering its own base type has
 * one to reach for. The sheet is layered by itself, so it is imported without `layer()`.
 *
 * These are text assertions rather than rendered ones on purpose: this is a shipped ASSET, not a
 * module — no bundler, no jsdom, and the properties that matter (which layer a rule sits in, and which
 * selectors it carries) are visible in the source and invisible to a render test.
 *
 * Run: bun test packages/basalt-ui/tests/base-css.test.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'bun:test'

const css = readFileSync(join(import.meta.dir, '..', 'src', 'css', 'base.css'), 'utf8')
/** Declarations only — the comments discuss `!important` at length and would skew the count. */
const declarations = css.replace(/\/\*[\s\S]*?\*\//g, '')

describe('base.css heading width', () => {
  it('reads a knob instead of hardcoding the condensed width', () => {
    expect(css).toContain('font-stretch: var(--basalt-font-head-stretch, 88%)')
  })
})

describe('base.css document ground', () => {
  it('paints a root with no shell in the canvas and ink, at zero specificity and on screen only', () => {
    expect(declarations).toMatch(
      /@media screen \{\s*:where\(:root\) \{\s*color: var\(--basalt-ink\);\s*background-color: var\(--basalt-canvas\);/,
    )
  })
})

describe('base.css touch scrollbars', () => {
  it('hides the custom scrollbar under pointer: coarse and keeps the fine-pointer rules above it', () => {
    const coarse = css.indexOf('@media (pointer: coarse) {')
    expect(coarse).toBeGreaterThan(css.indexOf('*::-webkit-scrollbar-thumb:hover'))
    const hidden = css.slice(coarse)
    expect(hidden).toContain('scrollbar-width: none;')
    expect(hidden).toContain('*::-webkit-scrollbar {\n      display: none;')
  })
})

describe('base.css !important budget', () => {
  it('uses !important only over an inline style: UI SDK writes its drawer viewport box', () => {
    // no stylesheet rule wins against an inline declaration without it
    const viewport = /\[data-slot='drawer-viewport'\]:has\(> \[data-sheet-inset\]\) \{[^}]*\}/
    expect(declarations).toMatch(viewport)
    expect([...declarations.replace(viewport, '').matchAll(/!important/g)]).toHaveLength(0)
    const touch = readFileSync(
      join(import.meta.dir, '..', 'src', 'css', 'touch.css'),
      'utf8',
    ).replace(/\/\*[\s\S]*?\*\//g, '')
    expect([...touch.matchAll(/!important/g)]).toHaveLength(0)
  })
})

describe('base.css layer and imports', () => {
  it('imports nothing and keeps its rules in the basalt layer', () => {
    expect(declarations).not.toContain('@import')
    expect(declarations).toContain('@layer basalt {')
  })

  it('is imported by tailwind.css without layer(), and by no other generated sheet', () => {
    const sheet = (name: string): string =>
      readFileSync(join(import.meta.dir, '..', 'src', 'css', name), 'utf8')
    expect(sheet('tailwind.css')).toContain("@import './base.css';")
    expect(sheet('static.css')).not.toContain('base.css')
  })
})
