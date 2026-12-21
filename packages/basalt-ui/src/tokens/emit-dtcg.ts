/**
 * The DTCG token emitter: the same resolved table as `emitJson` and `emitTokensCss`, written as Design
 * Tokens Community Group 2025.10 files for the consumers that cannot read CSS (Swift, React Native,
 * Rust). DTCG has no modes, so light and dark are two token files that the Resolver Module joins as the
 * contexts of one `theme` modifier; the scalars (radius, size, space, type, motion) are one set that
 * does not change with the scheme.
 *
 * Colors are the opaque `#rrggbb` pairs of `emitJson` (the alpha mixes stay out, for the reason given
 * there), each as `{ colorSpace: 'srgb', components, hex }`. The five accents besides the default blue
 * are a group `accent.<name>` in each scheme file holding the roles whose value differs from the base,
 * derived and gated as `emitAccentsCss` does. Spring `linear()` curves, font stacks, weights, tracking,
 * the prose measure and the z layers have no DTCG type and are left out.
 *
 * Pure and deterministic, gated like the CSS emit: a config that fails a gate throws and yields nothing.
 */
import { ACCENTS, ACCENT_NAMES } from './accents'
import { DEFAULT_DERIVE_V3_CONFIG, deriveV3 } from './derive'
import type { DerivedV3 } from './derive'
import type { EmitOptions } from './emit'
import { GENERATED, opaqueRoles } from './emit-json'
import type { OpaqueRole } from './emit-json'
import { assertGates } from './gates'
import { resolveTokens } from './table'

/** The four files, in the order they are written. */
export const DTCG_FILES = [
  'light.tokens.json',
  'dark.tokens.json',
  'scalars.tokens.json',
  'basalt.resolver.json',
] as const

export type DtcgFileName = (typeof DTCG_FILES)[number]

/** A DTCG token or group: a token has `$value`, a group holds either. */
export type DtcgNode = { [key: string]: DtcgNode | unknown }

export type DtcgFile = { name: DtcgFileName; content: string }

type Scheme = 'light' | 'dark'

/** `#rrggbb` as a DTCG color: sRGB components in 0..1 to four places, which recovers every 8-bit step. */
function color(hex: string): DtcgNode {
  const components = [1, 3, 5].map((i) =>
    Number((Number.parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)),
  )
  return { $type: 'color', $value: { colorSpace: 'srgb', components, hex: hex.toLowerCase() } }
}

/** The group at `path` under `root`, created on the way. */
function groupAt(root: DtcgNode, path: readonly string[]): DtcgNode {
  let node = root
  for (const key of path) node = (node[key] ??= {}) as DtcgNode
  return node
}

/** The root `$extensions` of a token file: the generated marker and the provenance of `emitJson`'s header. */
function extensions(provenance: string): DtcgNode {
  return { 'com.basalt-ui': { generated: GENERATED, provenance } }
}

function colorFile(
  scheme: Scheme,
  base: readonly OpaqueRole[],
  accents: readonly { name: string; roles: readonly OpaqueRole[] }[],
  provenance: string,
): DtcgNode {
  const file: DtcgNode = { $extensions: extensions(provenance) }
  for (const role of base) groupAt(file, [role.family])[role.name] = color(role[scheme])
  const accent = groupAt(file, ['accent'])
  const baseByName = new Map(base.map((r) => [r.name, r[scheme]]))
  for (const { name, roles } of accents) {
    const group = groupAt(accent, [name])
    for (const role of roles) {
      if (role[scheme] !== baseByName.get(role.name)) group[role.name] = color(role[scheme])
    }
  }
  return file
}

const DIMENSION = /^(-?\d*\.?\d+)(px|rem)$/
const DURATION = /^(\d*\.?\d+)ms$/
const BEZIER = /^cubic-bezier\(([^)]+)\)$/
const NUMBER = /^-?\d*\.?\d+$/

function parseWith(re: RegExp, name: string, value: string): RegExpExecArray {
  const match = re.exec(value)
  if (match === null)
    throw new Error(`dtcg: --basalt-${name} is '${value}', which is not a ${re.source}`)
  return match
}

const dimension = (name: string, value: string): DtcgNode => {
  const [, amount = '', unit = ''] = parseWith(DIMENSION, name, value)
  return { $type: 'dimension', $value: { value: Number(amount), unit } }
}

const duration = (name: string, value: string): DtcgNode => ({
  $type: 'duration',
  $value: { value: Number(parseWith(DURATION, name, value)[1]), unit: 'ms' },
})

const cubicBezier = (name: string, value: string): DtcgNode => ({
  $type: 'cubicBezier',
  $value: (parseWith(BEZIER, name, value)[1] ?? '').split(',').map((n) => Number(n.trim())),
})

const plainNumber = (name: string, value: string): DtcgNode => {
  parseWith(NUMBER, name, value)
  return { $type: 'number', $value: Number(value) }
}

/**
 * Where a scalar row lands and what type it has, or null for a row with no DTCG type. Names follow the
 * CSS variable: `radius-card` is `radius.card`, `text-sm-lh` is `text.sm.line-height`, `ease` is
 * `ease.standard`; `space` and `stagger` are tokens at the root.
 */
function scalarOf(
  family: string,
  name: string,
  value: string,
): { path: string[]; token: DtcgNode } | null {
  if (family === 'radius')
    return { path: ['radius', name.slice('radius-'.length)], token: dimension(name, value) }
  if (family === 'size') return { path: ['size', name], token: dimension(name, value) }
  if (name === 'space') return { path: ['space'], token: dimension(name, value) }
  if (family === 'rhythm' && name.startsWith('rhythm-')) {
    return { path: ['rhythm', name.slice('rhythm-'.length)], token: dimension(name, value) }
  }
  if (family === 'type') {
    const lh = /^text-(.+)-lh$/.exec(name)
    if (lh !== null) {
      // A rung's line height is rem, except the display rung's unitless 1.
      const token = DIMENSION.test(value) ? dimension(name, value) : plainNumber(name, value)
      return { path: ['text', lh[1] ?? '', 'line-height'], token }
    }
    return { path: ['text', name.slice('text-'.length), 'size'], token: dimension(name, value) }
  }
  if (name.startsWith('dur-'))
    return { path: ['dur', name.slice('dur-'.length)], token: duration(name, value) }
  if (name === 'stagger') return { path: ['stagger'], token: duration(name, value) }
  if (name === 'ease') return { path: ['ease', 'standard'], token: cubicBezier(name, value) }
  if (name.startsWith('ease-'))
    return { path: ['ease', name.slice('ease-'.length)], token: cubicBezier(name, value) }
  return null
}

function scalarFile(derived: DerivedV3, provenance: string): DtcgNode {
  const file: DtcgNode = { $extensions: extensions(provenance) }
  for (const { def, value } of resolveTokens(undefined, derived)) {
    if (typeof value !== 'string') continue
    const scalar = scalarOf(def.family, def.name, value)
    if (scalar === null) continue
    const leaf = scalar.path.at(-1) ?? ''
    groupAt(file, scalar.path.slice(0, -1))[leaf] = scalar.token
  }
  return file
}

function resolver(provenance: string): DtcgNode {
  const ref = (file: string) => [{ $ref: file }]
  return {
    $schema: 'https://www.designtokens.org/schemas/2025.10/resolver.json',
    version: '2025.10',
    name: 'basalt-ui',
    description: `${GENERATED} — ${provenance}`,
    sets: { scalars: { sources: ref('scalars.tokens.json') } },
    modifiers: {
      theme: {
        contexts: { light: ref('light.tokens.json'), dark: ref('dark.tokens.json') },
        default: 'light',
      },
    },
    resolutionOrder: [{ $ref: '#/sets/scalars' }, { $ref: '#/modifiers/theme' }],
  }
}

/** The five accents besides the default blue, each derived over the app's base config. */
export type DtcgAccent = { name: string; derived: DerivedV3 }

/**
 * The four DTCG documents for derives already made: the base and each accent over it. Split from
 * `emitDtcg` so a test can hand it a derive that fails a gate, which no config does.
 * @throws GateError when the base or an accent fails a gate; nothing is returned then.
 */
export function emitDtcgDerived(
  derived: DerivedV3,
  accentDerives: readonly DtcgAccent[],
  options: Pick<EmitOptions, 'version' | 'command'>,
): Record<DtcgFileName, DtcgNode> {
  assertGates(derived)
  const base = opaqueRoles(derived)
  const accents = accentDerives.map(({ name, derived: over }) => {
    assertGates(over)
    return { name, roles: opaqueRoles(over) }
  })
  const provenance = `basalt-ui ${options.version} — \`${options.command ?? 'basalt-ui tokens:css --format dtcg --out <dir>'}\``
  return {
    'light.tokens.json': colorFile('light', base, accents, provenance),
    'dark.tokens.json': colorFile('dark', base, accents, provenance),
    'scalars.tokens.json': scalarFile(derived, provenance),
    'basalt.resolver.json': resolver(provenance),
  }
}

/**
 * The four DTCG documents for a config, keyed by file name, in write order.
 * @throws GateError when the config, or one of the five accents over it, fails a gate.
 */
export function emitDtcg(options: EmitOptions): Record<DtcgFileName, DtcgNode> {
  const config = { ...DEFAULT_DERIVE_V3_CONFIG, ...options.config }
  const accents = ACCENT_NAMES.filter((name) => name !== 'blue').map((name) => ({
    name,
    derived: deriveV3({ ...config, accent: ACCENTS[name] }),
  }))
  return emitDtcgDerived(deriveV3(config), accents, options)
}

/** The files as written: two-space JSON and a trailing newline each, the form `--check` compares. */
export function emitDtcgFiles(options: EmitOptions): DtcgFile[] {
  const docs = emitDtcg(options)
  return DTCG_FILES.map((name) => ({ name, content: `${JSON.stringify(docs[name], null, 2)}\n` }))
}
