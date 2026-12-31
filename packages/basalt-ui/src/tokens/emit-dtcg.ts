/**
 * The DTCG token emitter: the same resolved table as `emitJson` and `emitTokensCss`, written as Design
 * Tokens Community Group 2025.10 files for the consumers that cannot read CSS (Swift, React Native,
 * Rust). DTCG has no modes, so light and dark are two token files that the Resolver Module joins as the
 * contexts of one `theme` modifier. Increased contrast is two more files that hold only the roles whose
 * value differs from their scheme's, layered over it in the contexts `light-contrast` and
 * `dark-contrast`; the scalars (radius, size, space, type, motion, weights, tracking) are one set that
 * does not change with the scheme.
 *
 * Colors are `{ colorSpace: 'srgb', components, hex }`: the opaque `#rrggbb` pairs of `emitJson`, and
 * the alpha mixes (`hairline`, `input`, `hover`, `selected`, `scrim`, `scrim-wash`, `grid`,
 * `crosshair`, `<status>-tint`), which carry their share as `alpha` over the unflattened color, so a
 * native consumer composites them on whatever they sit on. The five accents besides the default blue
 * are a group `accent.<name>` in each scheme file holding the roles whose value differs from the base,
 * derived and gated as `emitAccentsCss` does. Tracking is a `number` holding the em factor, since a
 * DTCG dimension has no em. Spring `linear()` curves, font stacks, the prose measure and the z layers
 * have no DTCG type and are left out.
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
import { isPair, resolveTokens } from './table'

/** The files, in the order they are written. */
export const DTCG_FILES = [
  'light.tokens.json',
  'dark.tokens.json',
  'light-contrast.tokens.json',
  'dark-contrast.tokens.json',
  'scalars.tokens.json',
  'basalt.resolver.json',
] as const

export type DtcgFileName = (typeof DTCG_FILES)[number]

/** A DTCG token or group: a token has `$value`, a group holds either. */
export type DtcgNode = { [key: string]: DtcgNode | unknown }

export type DtcgFile = { name: DtcgFileName; content: string }

type Scheme = 'light' | 'dark'

/** A color of one scheme: `alpha` is absent on an opaque one. */
type Paint = { hex: string; alpha?: number }
type Role = { family: string; name: string } & Record<Scheme, Paint>

/** The color roles of one config at both contrast levels: the opaque ones, then the alpha mixes. */
type Levels = { base: readonly Role[]; more: readonly Role[] }
type NamedLevels = Levels & { name: string }

/** The CSS of an alpha mix: a role color or a hex at a share, over `transparent`. */
const MIX =
  /^color-mix\(in srgb, (?:var\(--basalt-([\w-]+)\)|(#[0-9a-f]{6})) (\d+(?:\.\d+)?)%, transparent\)$/i

const alphaOf = (percent: number): number => Number((percent / 100).toFixed(4))

/**
 * The alpha mixes of a derive: every table pair that is a `color-mix` over `transparent` in both
 * schemes, so a role is exported by what it is, then the status tints, which the table holds as one
 * share (`tint-pct`) over the status colors, and `neutral-tint`.
 */
function mixRoles(derived: DerivedV3, opaque: readonly OpaqueRole[]): Role[] {
  const byName = new Map(opaque.map((role) => [role.name, role]))
  const paint = (scheme: Scheme, css: string): Paint | null => {
    const match = MIX.exec(css)
    if (match === null) return null
    const [, role, literal, percent] = match
    const hex = literal ?? byName.get(role ?? '')?.[scheme]
    if (hex === undefined) throw new Error(`dtcg: '${css}' mixes no opaque role`)
    return { hex, alpha: alphaOf(Number(percent)) }
  }
  const mixes = resolveTokens(undefined, derived).flatMap(({ def, value }) => {
    if (!isPair(value)) return []
    const light = paint('light', value.light)
    const dark = paint('dark', value.dark)
    return light && dark ? [{ family: def.family, name: def.name, light, dark }] : []
  })
  const tints = opaque
    .filter((role) => role.family === 'status')
    .map(({ family, name, light, dark }) => ({
      family,
      name: `${name}-tint`,
      light: { hex: light, alpha: alphaOf(derived.tint.light) },
      dark: { hex: dark, alpha: alphaOf(derived.tint.dark) },
    }))
  // A neutral status has no ink to tint: its wash is the `selected` mix, as the kit's neutral badge paints it.
  const selected = mixes.find((role) => role.name === 'selected')
  if (selected === undefined) throw new Error("dtcg: the table holds no 'selected' mix")
  return [...mixes, ...tints, { ...selected, family: 'status', name: 'neutral-tint' }]
}

function colorRoles(derived: DerivedV3): Role[] {
  const opaque = opaqueRoles(derived)
  return [
    ...opaque.map(({ family, name, light, dark }) => ({
      family,
      name,
      light: { hex: light },
      dark: { hex: dark },
    })),
    ...mixRoles(derived, opaque),
  ]
}

const samePaint = (a: Paint, b: Paint): boolean => a.hex === b.hex && a.alpha === b.alpha

/** A DTCG color: sRGB components in 0..1 to four places, which recovers every 8-bit step. */
function color({ hex, alpha }: Paint): DtcgNode {
  const components = [1, 3, 5].map((i) =>
    Number((Number.parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)),
  )
  return {
    $type: 'color',
    $value: {
      colorSpace: 'srgb',
      components,
      ...(alpha === undefined ? {} : { alpha }),
      hex: hex.toLowerCase(),
    },
  }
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
  base: readonly Role[],
  accents: readonly NamedLevels[],
  provenance: string,
): DtcgNode {
  const file: DtcgNode = { $extensions: extensions(provenance) }
  for (const role of base) groupAt(file, [role.family])[role.name] = color(role[scheme])
  const accent = groupAt(file, ['accent'])
  const baseByName = new Map(base.map((r) => [r.name, r[scheme]]))
  for (const { name, base: roles } of accents) {
    const group = groupAt(accent, [name])
    for (const role of roles) {
      const standard = baseByName.get(role.name)
      if (standard === undefined || !samePaint(role[scheme], standard))
        group[role.name] = color(role[scheme])
    }
  }
  return file
}

/**
 * What increased contrast changes over the scheme file it is layered on: the base roles that differ, and
 * per accent the roles the merge would otherwise leave wrong, either the accent's own standard value or
 * the base's increased one.
 */
function contrastFile(
  scheme: Scheme,
  own: Levels,
  accents: readonly NamedLevels[],
  provenance: string,
): DtcgNode {
  const file: DtcgNode = { $extensions: extensions(provenance) }
  own.more.forEach((role, i) => {
    if (!samePaint(role[scheme], own.base[i]![scheme]))
      groupAt(file, [role.family])[role.name] = color(role[scheme])
  })
  const accent = groupAt(file, ['accent'])
  for (const { name, base, more } of accents) {
    const group = groupAt(accent, [name])
    more.forEach((role, i) => {
      const standard = base[i]![scheme]
      const merged = samePaint(standard, own.base[i]![scheme]) ? own.more[i]![scheme] : standard
      if (!samePaint(role[scheme], merged)) group[role.name] = color(role[scheme])
    })
  }
  return file
}

const DIMENSION = /^(-?\d*\.?\d+)(px|rem)$/
const DURATION = /^(\d*\.?\d+)ms$/
const BEZIER = /^cubic-bezier\(([^)]+)\)$/
const NUMBER = /^-?\d*\.?\d+$/
const EM = /^(-?\d*\.?\d+)em$/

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

const fontWeight = (name: string, value: string): DtcgNode => {
  parseWith(NUMBER, name, value)
  return { $type: 'fontWeight', $value: Number(value) }
}

/** A letter spacing as its em factor. */
const emFactor = (name: string, value: string): DtcgNode => ({
  $type: 'number',
  $value: Number(parseWith(EM, name, value)[1]),
  $description: 'em: multiply by the font size',
})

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
  if (family === 'weight')
    return { path: ['weight', name.slice('weight-'.length)], token: fontWeight(name, value) }
  if (family === 'tracking')
    return { path: ['tracking', name.slice('tracking-'.length)], token: emFactor(name, value) }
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
  const ref = (...files: DtcgFileName[]) => files.map((file) => ({ $ref: file }))
  return {
    $schema: 'https://www.designtokens.org/schemas/2025.10/resolver.json',
    version: '2025.10',
    name: 'basalt-ui',
    description: `${GENERATED} — ${provenance}`,
    sets: { scalars: { sources: ref('scalars.tokens.json') } },
    modifiers: {
      theme: {
        contexts: {
          light: ref('light.tokens.json'),
          dark: ref('dark.tokens.json'),
          'light-contrast': ref('light.tokens.json', 'light-contrast.tokens.json'),
          'dark-contrast': ref('dark.tokens.json', 'dark-contrast.tokens.json'),
        },
        default: 'light',
      },
    },
    resolutionOrder: [{ $ref: '#/sets/scalars' }, { $ref: '#/modifiers/theme' }],
  }
}

/** One config derived at both contrast levels. */
export type DtcgDerives = { derived: DerivedV3; more: DerivedV3 }

/** The five accents besides the default blue, each derived over the app's base config. */
export type DtcgAccent = DtcgDerives & { name: string }

/** Both levels of a config, gated. */
function levelsOf({ derived, more }: DtcgDerives): Levels {
  assertGates(derived)
  assertGates(more)
  return { base: colorRoles(derived), more: colorRoles(more) }
}

/**
 * The DTCG documents for derives already made: the base and each accent over it. Split from
 * `emitDtcg` so a test can hand it a derive that fails a gate, which no config does.
 * @throws GateError when the base or an accent fails a gate at either level; nothing is returned then.
 */
export function emitDtcgDerived(
  derives: DtcgDerives,
  accentDerives: readonly DtcgAccent[],
  options: Pick<EmitOptions, 'version' | 'command'>,
): Record<DtcgFileName, DtcgNode> {
  const own = levelsOf(derives)
  const accents = accentDerives.map((accent) => ({ name: accent.name, ...levelsOf(accent) }))
  const provenance = `basalt-ui ${options.version} — \`${options.command ?? 'basalt-ui tokens:css --format dtcg --out <dir>'}\``
  return {
    'light.tokens.json': colorFile('light', own.base, accents, provenance),
    'dark.tokens.json': colorFile('dark', own.base, accents, provenance),
    'light-contrast.tokens.json': contrastFile('light', own, accents, provenance),
    'dark-contrast.tokens.json': contrastFile('dark', own, accents, provenance),
    'scalars.tokens.json': scalarFile(derives.derived, provenance),
    'basalt.resolver.json': resolver(provenance),
  }
}

/**
 * The DTCG documents for a config, keyed by file name, in write order.
 * @throws GateError when the config, or one of the five accents over it, fails a gate.
 */
export function emitDtcg(options: EmitOptions): Record<DtcgFileName, DtcgNode> {
  const config = { ...DEFAULT_DERIVE_V3_CONFIG, ...options.config }
  const derives = (accent: string): DtcgDerives => ({
    derived: deriveV3({ ...config, accent }),
    more: deriveV3({ ...config, accent, contrast: 'more' }),
  })
  const accents = ACCENT_NAMES.filter((name) => name !== 'blue').map((name) => ({
    name,
    ...derives(ACCENTS[name]),
  }))
  return emitDtcgDerived(derives(config.accent), accents, options)
}

/** The files as written: two-space JSON and a trailing newline each, the form `--check` compares. */
export function emitDtcgFiles(options: EmitOptions): DtcgFile[] {
  const docs = emitDtcg(options)
  return DTCG_FILES.map((name) => ({ name, content: `${JSON.stringify(docs[name], null, 2)}\n` }))
}
