/**
 * The DTCG emitter: the opaque roles and the scalars of the CSS emit as DTCG 2025.10 token files and
 * a resolver, so a native consumer reads the values the stylesheet declares.
 */
import { describe, expect, test } from 'bun:test'
import { ACCENTS } from './accents'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3 } from './derive'
import type { ColorNameV3 } from './derive'
import { emitTokensCss } from './emit'
import { DTCG_FILES, emitDtcg, emitDtcgDerived, emitDtcgFiles } from './emit-dtcg'
import { GateError } from './gates'
import type { DtcgNode } from './emit-dtcg'

const OPTIONS = { version: '3.0.0' } as const

/** The `--basalt-*` declarations of the rule that opens with `selector`, as name -> value. */
function declsOf(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(`${selector} {\n`)
  expect(start).toBeGreaterThanOrEqual(0)
  const body = css.slice(start, css.indexOf('}', start))
  return new Map(
    [...body.matchAll(/^\s*(--basalt-[\w-]+): (.+);$/gm)].map((m) => [m[1]!, m[2]!] as const),
  )
}

type Leaf = { path: string[]; type: string; value: unknown }

/** Every token under `node`, as path, `$type` and `$value`; `$`-keys of the root are not tokens. */
function leaves(node: DtcgNode, path: string[] = []): Leaf[] {
  if ('$value' in node) return [{ path, type: String(node['$type']), value: node['$value'] }]
  return Object.entries(node).flatMap(([key, child]) =>
    key.startsWith('$') ? [] : leaves(child as DtcgNode, [...path, key]),
  )
}

/** The CSS variable a scalar token answers to: the inverse of the emitter's naming. */
function cssNameOf(path: string[]): string {
  const [head = '', second = '', third] = path
  if (head === 'text') return `text-${second}${third === 'line-height' ? '-lh' : ''}`
  if (head === 'ease') return second === 'standard' ? 'ease' : `ease-${second}`
  if (head === 'size') return second
  if (path.length === 1) return head
  return `${head}-${second}`
}

function cssValueOf({ type, value }: Leaf): string {
  if (type === 'dimension' || type === 'duration') {
    const { value: n, unit } = value as { value: number; unit: string }
    return `${n}${unit}`
  }
  if (type === 'cubicBezier') return `cubic-bezier(${(value as number[]).join(', ')})`
  return String(value)
}

describe('emitDtcg', () => {
  const docs = emitDtcg(OPTIONS)
  const css = emitTokensCss(OPTIONS)
  const sides = {
    light: declsOf(css, ":root,\n:root[data-theme='light']"),
    dark: declsOf(css, ":root[data-theme='dark']"),
  }

  test('returns the files, in write order', () => {
    expect(Object.keys(docs)).toEqual([...DTCG_FILES])
    expect(emitDtcgFiles(OPTIONS).map((f) => f.name)).toEqual([...DTCG_FILES])
  })

  test('every color role equals the color the CSS emit declares, with sRGB components', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const colors = leaves(docs[`${scheme}.tokens.json`]).filter((l) => l.path[0] !== 'accent')
      expect(colors.length).toBeGreaterThan(20)
      for (const { path, type, value } of colors) {
        const { colorSpace, components, hex } = value as {
          colorSpace: string
          components: number[]
          hex: string
        }
        expect(type).toBe('color')
        expect(colorSpace).toBe('srgb')
        expect(hex).toMatch(/^#[0-9a-f]{6}$/)
        expect(sides[scheme].get(`--basalt-${path.at(-1)}`)).toBe(hex)
        const bytes = components.map((c) => Math.round(c * 255))
        expect(bytes.map((b) => b.toString(16).padStart(2, '0')).join('')).toBe(hex.slice(1))
      }
    }
  })

  test('colors sit in a group per family and no alpha mix is in them', () => {
    const light = docs['light.tokens.json']
    expect(Object.keys(light)).toEqual([
      '$extensions',
      'surface',
      'ink',
      'brand',
      'status',
      'viz',
      'accent',
    ])
    const roles = leaves(light).map((l) => l.path.at(-1)!)
    for (const alpha of ['hairline', 'hover', 'selected', 'scrim', 'input', 'grid', 'crosshair'])
      expect(roles).not.toContain(alpha)
    expect(roles.filter((r) => r.endsWith('-tint'))).toEqual([])
  })

  test('each scheme file carries the five accents besides blue, holding only roles that differ', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const file = docs[`${scheme}.tokens.json`]
      const accent = file['accent'] as DtcgNode
      expect(Object.keys(accent)).toEqual(['violet', 'rose', 'orange', 'green', 'teal'])
      for (const [name, group] of Object.entries(accent)) {
        const roles = leaves(group as DtcgNode)
        expect(roles.length).toBeGreaterThan(0)
        for (const { path, value } of roles) {
          const role = path[0]!
          expect(role).toMatch(/^(brand|brand-fill|info|chart-\d|seq-\d)$/)
          const hex = (value as { hex: string }).hex
          expect(hex).not.toBe(sides[scheme].get(`--basalt-${role}`))
        }
        expect(name).not.toBe('blue')
      }
    }
  })

  test('a contrast context resolves to the increased-contrast palette, for the base and every accent', () => {
    const hexes = (node: DtcgNode | undefined): Map<string, string> =>
      new Map(
        leaves(node ?? {})
          .filter((l) => l.path[0] !== 'accent')
          .map((l) => [l.path.at(-1)!, (l.value as { hex: string }).hex]),
      )
    const accentOf = (node: DtcgNode, name: string) =>
      hexes((node['accent'] as DtcgNode)[name] as DtcgNode)
    for (const scheme of ['light', 'dark'] as const) {
      const standard = docs[`${scheme}.tokens.json`]
      const over = docs[`${scheme}-contrast.tokens.json`]
      const changed = hexes(over)
      expect([...changed.keys()]).toContain('ink-muted')
      expect([...changed.keys()]).not.toContain('canvas')
      for (const [role, hex] of changed) expect(hex).not.toBe(hexes(standard).get(role))
      const base = new Map([...hexes(standard), ...changed])
      for (const [name, accent] of Object.entries(ACCENTS)) {
        const merged =
          name === 'blue'
            ? base
            : new Map([...base, ...accentOf(standard, name), ...accentOf(over, name)])
        const want = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, accent, contrast: 'more' })
        for (const [role, hex] of merged)
          expect([name, role, hex]).toEqual([name, role, want.colors[role as ColorNameV3][scheme]])
      }
    }
  })

  test('every scalar equals its emitTokensCss value', () => {
    const scalars = leaves(docs['scalars.tokens.json'])
    const root = declsOf(css, ":root,\n:root[data-theme='light']")
    const names = new Set(scalars.map((s) => cssNameOf(s.path)))
    for (const family of [
      'radius-card',
      'radius-chip',
      'space',
      'rhythm-2',
      'text-sm',
      'text-sm-lh',
      'dur-fast',
      'stagger',
      'ease',
      'ease-exit',
    ])
      expect(names).toContain(family)
    for (const scalar of scalars) {
      const name = cssNameOf(scalar.path)
      const declared = [...css.matchAll(new RegExp(`--basalt-${name}: (.+);`, 'g'))].map(
        (m) => m[1],
      )
      expect(declared.length).toBeGreaterThan(0)
      expect(declared).toContain(cssValueOf(scalar))
    }
    expect(root.size).toBeGreaterThan(0)
  })

  test('scalars leave out springs, fonts and z layers, and type each kind', () => {
    const scalars = leaves(docs['scalars.tokens.json'])
    const names = scalars.map((s) => cssNameOf(s.path))
    for (const out of ['spring', 'spring-bouncy', 'font-sans', 'z-overlay', 'measure', 'contract'])
      expect(names).not.toContain(out)
    const typeOf = (name: string) => scalars.find((s) => cssNameOf(s.path) === name)?.type
    expect(typeOf('radius-card')).toBe('dimension')
    expect(typeOf('dur-base')).toBe('duration')
    expect(typeOf('ease-enter')).toBe('cubicBezier')
    expect(typeOf('text-display-lh')).toBe('number')
  })

  test('the resolver joins scalars with a theme modifier: light, dark and each with increased contrast over it, default light', () => {
    const resolver = docs['basalt.resolver.json']
    expect(resolver).toMatchObject({
      version: '2025.10',
      sets: { scalars: { sources: [{ $ref: 'scalars.tokens.json' }] } },
      modifiers: {
        theme: {
          contexts: {
            light: [{ $ref: 'light.tokens.json' }],
            dark: [{ $ref: 'dark.tokens.json' }],
            'light-contrast': [
              { $ref: 'light.tokens.json' },
              { $ref: 'light-contrast.tokens.json' },
            ],
            'dark-contrast': [{ $ref: 'dark.tokens.json' }, { $ref: 'dark-contrast.tokens.json' }],
          },
          default: 'light',
        },
      },
      resolutionOrder: [{ $ref: '#/sets/scalars' }, { $ref: '#/modifiers/theme' }],
    })
    expect(resolver['description']).toContain('@generated basalt-ui')
    expect(resolver['description']).toContain('basalt-ui 3.0.0')
    expect(docs['light.tokens.json']['$extensions']).toEqual(
      docs['scalars.tokens.json']['$extensions'],
    )
  })

  test('two emits are byte-equal, each file ends in a newline', () => {
    const first = emitDtcgFiles(OPTIONS)
    const second = emitDtcgFiles({ ...OPTIONS, config: { ...DEFAULT_DERIVE_V3_CONFIG } })
    expect(second).toEqual(first)
    for (const { content } of first) expect(content.endsWith('}\n')).toBe(true)
  })

  test('a palette that fails a gate throws, in the base or in an accent, and yields nothing', () => {
    const derived = deriveV3()
    const more = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, contrast: 'more' })
    const weak = { light: derived.colors['brand-fill'].light, dark: '#1d4f7e' }
    const poisoned = { ...derived, colors: { ...derived.colors, 'brand-fill': weak } }
    expect(() => emitDtcgDerived({ derived: poisoned, more }, [], OPTIONS)).toThrow(GateError)
    expect(() =>
      emitDtcgDerived({ derived, more }, [{ name: 'violet', derived: poisoned, more }], OPTIONS),
    ).toThrow(/fill-on-inset dark/)
    expect(() =>
      emitDtcgDerived({ derived, more: { ...derived, contrast: 'more' } }, [], OPTIONS),
    ).toThrow(GateError)
    expect(emitDtcgDerived({ derived, more }, [], OPTIONS)['light.tokens.json']['accent']).toEqual(
      {},
    )
  })
})
