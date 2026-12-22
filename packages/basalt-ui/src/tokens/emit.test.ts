/**
 * The emitter (tokens-visual 3.1, 4): deterministic, two-line provenance header, a snapshot as the
 * guarantee of the whole sheet, and a refusal when a gate fails.
 */
import { describe, expect, test } from 'bun:test'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3 } from './derive'
import {
  emitDerived,
  emitTokensCss,
  emitBasaltTypes,
  GENERATED_HEADER_LINE,
  provenanceHeader,
  tokenNames,
  zoneADenial,
} from './emit'
import { GateError } from './gates'

const OPTIONS = { version: '3.0.0' } as const

describe('emitTokensCss', () => {
  const css = emitTokensCss(OPTIONS)

  test('emitting twice is byte-identical', () => {
    expect(emitTokensCss(OPTIONS)).toBe(css)
    expect(emitTokensCss({ ...OPTIONS, config: { ...DEFAULT_DERIVE_V3_CONFIG } })).toBe(css)
  })

  test('starts with the two-line provenance header the raw-hex scan keys on', () => {
    const [line1, line2] = css.split('\n')
    expect(line1).toBe(GENERATED_HEADER_LINE)
    expect(line2).toBe('/* basalt-ui 3.0.0 — `basalt-ui tokens:css` */')
    expect(line2).toMatch(/^\/\* basalt-ui \d+\.\d+\.\d+\S* — `basalt-ui tokens:css[^`]*` \*\/$/)
    expect(provenanceHeader('1.2.3', 'basalt-ui tokens:css --accent #0f8a7e')).toBe(
      `${GENERATED_HEADER_LINE}\n/* basalt-ui 1.2.3 — \`basalt-ui tokens:css --accent #0f8a7e\` */\n`,
    )
  })

  test('snapshot: the whole default sheet', () => {
    expect(css).toMatchSnapshot()
  })

  test('dark sits in `not print`; auto is the attribute absent plus the OS media block', () => {
    expect(css).toContain("@media not print {\n  :root[data-theme='dark'] {")
    expect(css).toContain(
      '@media not print {\n  @media (prefers-color-scheme: dark) {\n    :root:not([data-theme]) {',
    )
    expect(css).toMatch(/^:root,\n:root\[data-theme='light'\] \{\n {2}color-scheme: light;/m)
  })

  test('the dark block repeated for `auto` is the same declarations as the attribute block', () => {
    const decls = (selector: string): string[] => {
      const rest = css.slice(css.indexOf(selector) + selector.length)
      return rest
        .slice(0, rest.indexOf('}'))
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    }
    const attribute = decls(":root[data-theme='dark'] {")
    expect(attribute.length).toBeGreaterThan(30)
    expect(decls(':root:not([data-theme]) {')).toEqual(attribute)
  })

  test('a subtree that sets data-motion="reduced" zeroes the motion tokens the media query zeroes', () => {
    const at = css.indexOf("[data-motion='reduced'] {")
    expect(at).toBeGreaterThan(-1)
    const rule = css.slice(at, css.indexOf('}', at))
    for (const decl of [
      '--basalt-dur-fast: 0ms;',
      '--basalt-dur-base: 0ms;',
      '--basalt-dur-slow: 0ms;',
      '--basalt-spring: 0ms linear;',
      '--basalt-spring-bouncy: 0ms linear;',
      '--basalt-stagger: 0ms;',
    ])
      expect(rule).toContain(decl)
  })

  test('coarse pointers raise the hit floor only: no density changes its control or row height', () => {
    const coarse = css.slice(css.indexOf('@media (pointer: coarse)'))
    const block = coarse.slice(0, coarse.indexOf('@media (prefers-reduced-motion'))
    expect(block).toContain('--basalt-hit: 2.75rem')
    expect(block).not.toMatch(/ctl-h|row-h|data-density/)
    expect(css).not.toContain('any-pointer')
  })

  test('declares only --basalt-* custom properties and color-scheme', () => {
    const declared = [...css.matchAll(/^ +([a-z-]+): /gm)].map((m) => m[1]!)
    for (const name of declared)
      expect(name.startsWith('--basalt-') || name === 'color-scheme').toBe(true)
  })

  /** The rules of `sheet` as `<at-rules> <selector>` -> declarations, in source order. */
  const rulesOf = (sheet: string): [string, string[]][] => {
    const open: string[] = []
    const rules: [string, string[]][] = []
    for (const [, prelude = '', body, close] of sheet
      .replaceAll(/\/\*.*?\*\//g, '')
      .matchAll(/([^{}]+)\{(?:([^{}]*)\})?|(\})/g)) {
      if (close !== undefined) open.pop()
      else if (body === undefined) open.push(prelude.trim())
      else
        rules.push([
          [...open, prelude.trim().replace(/\s+/g, ' ')].join(' '),
          body
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
        ])
    }
    return rules
  }
  const contrastAt = css.indexOf('@media (prefers-contrast: more)')
  const forcedAt = css.indexOf(":root[data-contrast='more']")

  test('increased contrast: the media block and data-contrast="more" declare the same, scheme by scheme', () => {
    expect(contrastAt).toBeGreaterThan(0)
    const system = rulesOf(css.slice(contrastAt, forcedAt))
    const forced = rulesOf(css.slice(forcedAt))
    expect(system.map(([at]) => at)).toEqual([
      "@media (prefers-contrast: more) :root:not([data-contrast]):not([data-theme]), :root:not([data-contrast])[data-theme='light']",
      "@media (prefers-contrast: more) @media not print :root:not([data-contrast])[data-theme='dark']",
      '@media (prefers-contrast: more) @media not print @media (prefers-color-scheme: dark) :root:not([data-contrast]):not([data-theme])',
    ])
    expect(forced.map(([at]) => at)).toEqual([
      ":root[data-contrast='more']:not([data-theme]), :root[data-contrast='more'][data-theme='light']",
      "@media not print :root[data-contrast='more'][data-theme='dark']",
      "@media not print @media (prefers-color-scheme: dark) :root[data-contrast='more']:not([data-theme])",
    ])
    expect(forced.map(([, decls]) => decls)).toEqual(system.map(([, decls]) => decls))
  })

  test('increased contrast comes last, names only the roles that differ and leaves the standard sheet as it was', () => {
    const standard = css.slice(0, contrastAt)
    expect(standard).not.toContain('contrast')
    const values = new Map(rulesOf(standard).map(([at, decls]) => [at, decls]))
    const [light, dark] = rulesOf(css.slice(contrastAt, forcedAt)).map(([, decls]) => decls)
    const lightBase = values.get(":root, :root[data-theme='light']")!
    const darkBase = values.get("@media not print :root[data-theme='dark']")!
    expect(light!.map((d) => d.split(':')[0])).toEqual(dark!.map((d) => d.split(':')[0]))
    for (const [i, decl] of light!.entries())
      expect(lightBase.includes(decl) && darkBase.includes(dark![i]!)).toBe(false)
    expect(light!.join('\n')).not.toContain('--basalt-canvas')
  })

  test('a palette whose increased contrast fails a gate emits nothing', () => {
    const more = deriveV3({ ...DEFAULT_DERIVE_V3_CONFIG, contrast: 'more' })
    const weak = {
      ...more,
      colors: { ...more.colors, 'ink-faint': deriveV3().colors['ink-faint'] },
    }
    expect(() => emitDerived(deriveV3(), OPTIONS, weak)).toThrow(
      /faint-on-canvas light \d\.\d\d < 7\.0/,
    )
  })

  test('refuses a palette that fails a gate, naming the gate', () => {
    const derived = deriveV3()
    const weak = { light: derived.colors['brand-fill'].light, dark: '#1d4f7e' }
    const poisoned = { ...derived, colors: { ...derived.colors, 'brand-fill': weak } }
    expect(() => emitDerived(poisoned, OPTIONS)).toThrow(GateError)
    expect(() => emitDerived(poisoned, OPTIONS)).toThrow(
      /fill-on-inset dark \d\.\d\d < 3\.0 for --accent #0077bd/,
    )
  })
})

describe('tenant sheets', () => {
  const tenant = emitTokensCss({
    ...OPTIONS,
    selector: ":root[data-tenant='t2']",
    config: { accent: '#0f8a7e', vibrancy: 1 },
  })

  test('carry only the roles that differ from the default, and no scalars', () => {
    expect(tenant).toContain('--basalt-brand-fill:')
    expect(tenant).toContain('--basalt-chart-1:')
    expect(tenant).not.toContain('--basalt-canvas:')
    expect(tenant).not.toContain('--basalt-radius-card:')
    expect(tenant.length).toBeLessThan(emitTokensCss(OPTIONS).length / 2)
  })

  test('bring their own increased contrast, above their standard block and the default sheet', () => {
    const at = tenant.indexOf('@media (prefers-contrast: more)')
    expect(at).toBeGreaterThan(0)
    const more = deriveV3({
      ...DEFAULT_DERIVE_V3_CONFIG,
      accent: '#0f8a7e',
      vibrancy: 1,
      contrast: 'more',
    })
    expect(tenant.slice(0, at)).not.toContain(`--basalt-brand: ${more.colors.brand.light};`)
    expect(tenant.slice(at)).toContain(`--basalt-brand: ${more.colors.brand.light};`)
    expect(tenant).toContain(":root[data-tenant='t2'][data-contrast='more'][data-theme='dark'] {")
    expect(tenant.slice(at)).not.toContain('--basalt-ink-muted:')
  })

  test("the system block yields to any explicit data-contrast value, the tenant's own included", () => {
    const at = tenant.indexOf('@media (prefers-contrast: more)')
    const system = tenant.slice(at, tenant.indexOf(":root[data-tenant='t2'][data-contrast='more']"))
    expect(system).toContain(":root[data-tenant='t2']:not([data-contrast]):not([data-theme]) {")
    expect(system).not.toContain(":root[data-tenant='t2']:not([data-theme])")
  })

  test('the default config as a tenant is a header and nothing else', () => {
    expect(
      emitTokensCss({ ...OPTIONS, selector: ":root[data-tenant='t1']" })
        .trimEnd()
        .split('\n'),
    ).toHaveLength(2)
  })

  test('is deterministic', () => {
    expect(
      emitTokensCss({
        ...OPTIONS,
        selector: ":root[data-tenant='t2']",
        config: { accent: '#0f8a7e', vibrancy: 1 },
      }),
    ).toBe(tenant)
  })
})

describe('BASALT types, names, zone A', () => {
  test('tokenNames lists every public name once', () => {
    const names = tokenNames()
    expect(new Set(names).size).toBe(names.length)
    expect(names.every((n) => n.startsWith('--basalt-'))).toBe(true)
  })

  test('snapshot: BASALT types', () => {
    expect(emitBasaltTypes(OPTIONS)).toMatchSnapshot()
  })

  test('BASALT keys are camelCase refs to the same names, one per token', () => {
    const source = emitBasaltTypes(OPTIONS)
    expect(source.startsWith(GENERATED_HEADER_LINE)).toBe(true)
    expect(source).toContain("inkMuted: 'var(--basalt-ink-muted)',")
    expect(source).toContain("chart1: 'var(--basalt-chart-1)',")
    expect(source).toContain("textSmLh: 'var(--basalt-text-sm-lh)',")
    expect([...source.matchAll(/^ {2}\w+: 'var\(/gm)]).toHaveLength(tokenNames().length)
  })

  test('snapshot: zone A denial', () => {
    expect(zoneADenial()).toMatchSnapshot()
  })
})
