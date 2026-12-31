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

function cssValueOf({ path, type, value }: Leaf): string {
  if (path[0] === 'tracking') return `${String(value)}em`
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

  const isMix = (leaf: Leaf): boolean => (leaf.value as { alpha?: number }).alpha !== undefined

  test('every color role equals the color the CSS emit declares, with sRGB components', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const colors = leaves(docs[`${scheme}.tokens.json`]).filter(
        (l) => l.path[0] !== 'accent' && !isMix(l),
      )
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

  test('colors sit in a group per family', () => {
    expect(Object.keys(docs['light.tokens.json'])).toEqual([
      '$extensions',
      'surface',
      'ink',
      'brand',
      'status',
      'viz',
      'interaction',
      'line',
      'accent',
    ])
  })

  test('every alpha mix is the color and share the CSS emit mixes, unflattened', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const declared = sides[scheme]
      const mixes = leaves(docs[`${scheme}.tokens.json`]).filter(
        (l) => l.path[0] !== 'accent' && isMix(l),
      )
      expect(mixes.map((l) => l.path.join('.')).toSorted()).toEqual(
        [
          'interaction.hover',
          'interaction.scrim',
          'interaction.scrim-wash',
          'interaction.selected',
          'line.hairline',
          'line.input',
          'status.bad-tint',
          'status.good-tint',
          'status.info-tint',
          'status.neutral-tint',
          'status.warn-tint',
          'viz.crosshair',
          'viz.grid',
        ].toSorted(),
      )
      for (const { path, type, value } of mixes) {
        const name = path.at(-1)!
        const { hex, alpha } = value as { hex: string; alpha: number }
        const tinted = /^(.+)-tint$/.exec(name)?.[1]
        // The neutral status tint is the `selected` wash, not a share of an ink of its own.
        const css =
          tinted && tinted !== 'neutral'
            ? `color-mix(in srgb, var(--basalt-${tinted}) ${declared.get('--basalt-tint-pct')}, transparent)`
            : declared.get(`--basalt-${tinted ? 'selected' : name}`)!
        const [, color = '', percent = ''] =
          /^color-mix\(in srgb, (.+) ([\d.]+)%, transparent\)$/.exec(css)!
        const role = /^var\((--basalt-[\w-]+)\)$/.exec(color)?.[1]
        expect(type).toBe('color')
        expect([name, hex]).toEqual([name, role ? declared.get(role)! : color])
        expect([name, alpha]).toEqual([name, Number((Number(percent) / 100).toFixed(4))])
      }
    }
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
          expect(role).toMatch(/^(brand|brand-fill|info|info-tint|chart-\d|seq-\d)$/)
          const hex = (value as { hex: string }).hex
          expect(hex).not.toBe(sides[scheme].get(`--basalt-${role.replace(/-tint$/, '')}`))
        }
        expect(name).not.toBe('blue')
      }
    }
  })

  test('a contrast context resolves to the increased-contrast palette, for the base and every accent', () => {
    const paintOf = ({ value }: Leaf): string => {
      const { hex, alpha = 1 } = value as { hex: string; alpha?: number }
      return `${hex} ${alpha}`
    }
    const paints = (node: DtcgNode | undefined): Map<string, string> =>
      new Map(
        leaves(node ?? {})
          .filter((l) => l.path[0] !== 'accent')
          .map((l) => [l.path.at(-1)!, paintOf(l)]),
      )
    const accentOf = (node: DtcgNode, name: string) =>
      paints((node['accent'] as DtcgNode)[name] as DtcgNode)
    for (const scheme of ['light', 'dark'] as const) {
      const standard = docs[`${scheme}.tokens.json`]
      const over = docs[`${scheme}-contrast.tokens.json`]
      const changed = paints(over)
      expect([...changed.keys()]).toContain('ink-muted')
      expect([...changed.keys()]).not.toContain('canvas')
      expect([...changed.keys()]).toContain('hairline')
      for (const [role, paint] of changed) expect(paint).not.toBe(paints(standard).get(role))
      const base = new Map([...paints(standard), ...changed])
      for (const [name, accent] of Object.entries(ACCENTS)) {
        const merged =
          name === 'blue'
            ? base
            : new Map([...base, ...accentOf(standard, name), ...accentOf(over, name)])
        const want = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, accent, contrast: 'more' })
        const colorOf = (role: string): string => want.colors[role as ColorNameV3][scheme]
        for (const [role, paint] of merged) {
          const [hex = '', alpha] = paint.split(' ')
          const tinted = /^(.+)-tint$/.exec(role)?.[1]
          if (role === 'neutral-tint') expect(paint).toBe(merged.get('selected')!)
          else if (tinted)
            expect([name, role, paint]).toEqual([
              name,
              role,
              `${colorOf(tinted)} ${want.tint[scheme] / 100}`,
            ])
          else if (alpha === '1') expect([name, role, hex]).toEqual([name, role, colorOf(role)])
          // `scrim` keeps its standard share: the table reads no derived one.
          else if (role !== 'scrim' && role in want.mix)
            expect([name, role, Number(alpha)]).toEqual([
              name,
              role,
              want.mix[role as keyof typeof want.mix][scheme] / 100,
            ])
        }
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

  test('weights are fontWeight and tracking is the em factor as a number', () => {
    expect(docs['scalars.tokens.json']).toMatchObject({
      weight: {
        body: { $type: 'fontWeight', $value: 400 },
        medium: { $type: 'fontWeight', $value: 500 },
        strong: { $type: 'fontWeight', $value: 600 },
      },
      tracking: {
        head: { $type: 'number', $value: -0.01 },
        label: { $type: 'number', $value: 0.06, $description: expect.stringContaining('em') },
      },
    })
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
