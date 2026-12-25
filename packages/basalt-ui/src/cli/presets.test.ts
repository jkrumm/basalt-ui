/**
 * The consumer oxlint preset `sync` writes: the zone blocks `buildPreset` lays out for the shipped
 * files, over the manifest's roots and ejected paths (lint cycle 1, lint-1.3).
 */
import { describe, expect, it } from 'bun:test'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { APP_BASE_PRESET } from '../lint/preset'
import { packageRoot } from './project'
import type { Manifest } from './manifest'
import { parseManifest, serializeManifest } from './manifest'
import { renderOxlintPreset, renderStylelintPreset } from './presets'

type Override = { files: string[]; rules: Record<string, unknown> }

const manifest = (over: Partial<Manifest>): Manifest => ({
  profile: 'app',
  version: '3.0.0',
  roots: {},
  ejected: {},
  managed: {},
  deepRender: [],
  authoredContent: [],
  viewports: [],
  tokens: [],
  rest: {},
  ...over,
})

const overridesOf = (m: Manifest): Override[] => {
  const text = renderOxlintPreset(m, packageRoot())
  return (JSON.parse(text ?? '{}') as { overrides: Override[] }).overrides
}

/** A site repo whose listed folders are parts roots. */
const partsRoots = (paths: string[]): Manifest =>
  manifest({
    profile: 'site',
    roots: Object.fromEntries(paths.map((path) => [path, 'parts' as const])),
  })

/** The rules a file of the `src` root lints with: the top level, then the root's own block. */
const rulesOf = (m: Manifest): Record<string, unknown> => {
  const preset = JSON.parse(renderOxlintPreset(m, packageRoot()) ?? '{}') as {
    rules: Record<string, unknown>
    overrides: Override[]
  }
  const own = preset.overrides.find((o) => o.files.includes('src/**'))
  return { ...preset.rules, ...own?.rules }
}

const row = (path: string): Record<string, unknown> => ({
  path,
  fromVersion: '3.0.0',
  seedDigest: 'x',
  reason: 'probe',
  origin: 'seed',
})

describe('renderOxlintPreset', () => {
  it('tokens everywhere ships no preset', () => {
    expect(renderOxlintPreset(manifest({ profile: 'tokens' }), packageRoot())).toBeNull()
  })

  it("extends the basalt-config base by the path an app reaches it, with the shipped presets' settings", () => {
    const preset = JSON.parse(renderOxlintPreset(manifest({}), packageRoot()) ?? '{}') as Record<
      string,
      unknown
    >
    expect(preset).toMatchObject({
      extends: [APP_BASE_PRESET],
      options: { typeAware: false },
      categories: { suspicious: 'off' },
      rules: { 'react/react-in-jsx-scope': 'off' },
    })
  })

  it('falls back to the package’s own basalt-config where the app has none', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-base-path-'))
    try {
      mkdirSync(join(dir, 'node_modules'))
      symlinkSync(packageRoot(), join(dir, 'node_modules/basalt-ui'))
      const text = renderOxlintPreset(manifest({}), packageRoot(), dir) ?? '{}'
      const [base] = (JSON.parse(text) as { extends: string[] }).extends
      expect(base?.startsWith('.')).toBe(true)
      expect(base).not.toBe(APP_BASE_PRESET)
      expect(existsSync(resolve(realpathSync(dir), base ?? ''))).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('finds a basalt-config hoisted above a package the app links', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-hoisted-pkg-'))
    try {
      const pkg = join(dir, 'repo/packages/ui')
      mkdirSync(join(pkg, 'configs'), { recursive: true })
      for (const profile of ['bridge', 'parts', 'app', 'site']) {
        copyFileSync(
          join(packageRoot(), `configs/oxlint-${profile}.json`),
          join(pkg, `configs/oxlint-${profile}.json`),
        )
      }
      mkdirSync(join(dir, 'repo/node_modules/basalt-config'), { recursive: true })
      writeFileSync(join(dir, 'repo/node_modules/basalt-config/oxlint.json'), '{}')
      mkdirSync(join(dir, 'repo/apps/web/node_modules'), { recursive: true })
      symlinkSync(pkg, join(dir, 'repo/apps/web/node_modules/basalt-ui'))
      const text = renderOxlintPreset(manifest({}), pkg, join(dir, 'repo/apps/web')) ?? '{}'
      const [base] = (JSON.parse(text) as { extends: string[] }).extends
      expect(base).toBe('../../node_modules/basalt-config/oxlint.json')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('climbs to a basalt-config hoisted into an ancestor node_modules', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-hoisted-'))
    try {
      mkdirSync(join(dir, 'node_modules/basalt-config'), { recursive: true })
      writeFileSync(join(dir, 'node_modules/basalt-config/oxlint.json'), '{}')
      mkdirSync(join(dir, 'apps/web'), { recursive: true })
      const text = renderOxlintPreset(manifest({}), packageRoot(), join(dir, 'apps/web')) ?? '{}'
      const [base] = (JSON.parse(text) as { extends: string[] }).extends
      expect(base).toBe('../../node_modules/basalt-config/oxlint.json')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('an ejected primitive gets zone E: structure rules off, import-boundary told its path', () => {
    const path = 'src/components/ui/button.tsx'
    const overrides = overridesOf(manifest({ ejected: { '.#button': row(path) } }))
    const zone = overrides.find((o) => o.files.includes(path) && 'shadcn/no-restyle' in o.rules)
    expect(zone?.rules).toMatchObject({
      'shadcn/no-restyle': 'off',
      'basalt/primitive-bypass': 'off',
      'basalt/app-spacing': 'off',
    })
    const boundary = overrides.find(
      (o) => o.files.includes(path) && 'basalt/import-boundary' in o.rules,
    )
    expect(boundary).toEqual({
      files: [path],
      rules: { 'basalt/import-boundary': ['error', { ejected: [path] }] },
    })
  })

  it('an ejected file under a bridge root does not switch import-boundary on', () => {
    const path = 'legacy/components/ui/button.tsx'
    const overrides = overridesOf(
      manifest({ roots: { legacy: 'bridge' }, ejected: { 'legacy#button': row(path) } }),
    )
    const boundary = overrides.filter(
      (o) => o.files.includes(path) && 'basalt/import-boundary' in o.rules,
    )
    expect(boundary).toEqual([])
    expect(overrides.some((o) => o.files.includes(path))).toBe(true)
  })

  it('a bridge root below an app default gets its components/ui zone after its rules block', () => {
    const overrides = overridesOf(manifest({ roots: { 'ex-bridge': 'bridge' } }))
    const files = overrides.map((o) => o.files[0])
    const rules = files.indexOf('ex-bridge/**')
    const vendored = files.indexOf('ex-bridge/**/components/ui/**')
    expect(rules).toBeGreaterThanOrEqual(0)
    expect(vendored).toBeGreaterThan(rules)
    expect(overrides[vendored]?.rules).toMatchObject({
      'basalt/tw-off-law': 'off',
      'shadcn/no-restyle': 'off',
    })
  })

  it('a site root with no components/ui folder gets no zone V block, one that holds it does', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-vendored-'))
    try {
      mkdirSync(join(dir, 'apps/site/src'), { recursive: true })
      mkdirSync(join(dir, 'apps/ui/src/components/ui'), { recursive: true })
      const m = manifest({ roots: { 'apps/site/src': 'site', 'apps/ui/src': 'site' } })
      const preset = JSON.parse(renderOxlintPreset(m, packageRoot(), dir) ?? '{}') as {
        overrides: Override[]
      }
      const files = preset.overrides.flatMap((o) => o.files)
      expect(files).toContain('apps/ui/src/**/components/ui/**')
      expect(files).not.toContain('apps/site/src/**/components/ui/**')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('without roots or ejected rows the preset is the route-file exemption and the src root block', () => {
    expect(overridesOf(manifest({})).map((o) => o.files)).toEqual([['**/routes/**'], ['src/**']])
  })

  it('scopes the rules to the declared roots: the top level holds none on, each root switches its own on', () => {
    const m = manifest({ roots: { 'apps/room': 'app', 'apps/site': 'site' } })
    const preset = JSON.parse(renderOxlintPreset(m, packageRoot()) ?? '{}') as {
      rules: Record<string, unknown>
      overrides: Override[]
    }
    const on = (rules: Record<string, unknown>): string[] =>
      Object.entries(rules)
        .filter(([id, level]) => id.startsWith('basalt/') && level !== 'off')
        .map(([id]) => id)
    expect(on(preset.rules)).toEqual([])
    expect(preset.rules['no-use-before-define']).toBe('off')
    const room = preset.overrides.find((o) => o.files.includes('apps/room/**'))
    const site = preset.overrides.find((o) => o.files.includes('apps/site/**'))
    expect(on(room?.rules ?? {})).toContain('basalt/color-literal')
    expect(room?.rules['no-use-before-define']).toBeDefined()
    expect(on(site?.rules ?? {})).toContain('basalt/color-literal')
    // No block reaches a path outside the roots.
    const files = preset.overrides.flatMap((o) => o.files)
    expect(files.filter((f) => !/^(?:apps\/(?:room|site)\/|\*\*\/routes)/.test(f))).toEqual([])
  })

  it('writes one block for the roots that lint alike, with the rules each had on its own', () => {
    const paths = ['arena/entries/a', 'arena/entries/b', 'arena/entries/c', 'packages/table/src']
    const merged = overridesOf(partsRoots(paths)).filter((o) => o.files.length > 1)
    expect(merged.map((o) => o.files)).toEqual([paths.map((path) => `${path}/**`)])
    for (const path of paths) {
      const alone = overridesOf(partsRoots([path])).find((o) => o.files.includes(`${path}/**`))
      expect(merged[0]?.rules).toEqual(alone?.rules ?? {})
    }
    const stylelint = JSON.parse(renderStylelintPreset(partsRoots(paths))) as {
      overrides: Override[]
    }
    expect(stylelint.overrides.slice(1).map((o) => o.files)).toEqual([
      paths.map((path) => `${path}/**`),
    ])
  })

  it('a root of `.` covers the whole repository, and a nested root comes after it', () => {
    const m = manifest({ roots: { 'apps/site': 'site', '.': 'app' } })
    const files = overridesOf(m).map((o) => o.files[0])
    expect(files.indexOf('**')).toBeGreaterThanOrEqual(0)
    expect(files.indexOf('apps/site/**')).toBeGreaterThan(files.indexOf('**'))
  })

  it('a bridge-like root keeps its components/ui zone ahead of a root nested in it at another profile', () => {
    const files = overridesOf(manifest({ roots: { '.': 'site', 'apps/x': 'app' } })).map(
      (o) => o.files[0],
    )
    expect(files.indexOf('**/components/ui/**')).toBeGreaterThan(files.indexOf('**'))
    expect(files.indexOf('**/components/ui/**')).toBeLessThan(files.indexOf('apps/x/**'))
  })

  it('reaches the basalt-config of the app that declares it in an isolated workspace, with no install hash', () => {
    const dir = mkdtempSync(join(tmpdir(), 'basalt-isolated-'))
    try {
      // An isolated workspace: the root has no `node_modules/basalt-config`, the app does.
      const store = join(dir, 'node_modules/.bun/basalt-config@2.0.0/node_modules/basalt-config')
      mkdirSync(store, { recursive: true })
      writeFileSync(join(store, 'oxlint.json'), '{}')
      mkdirSync(join(dir, 'apps/room/node_modules'), { recursive: true })
      symlinkSync(store, join(dir, 'apps/room/node_modules/basalt-config'))
      mkdirSync(join(dir, 'apps/room/src'), { recursive: true })
      const text =
        renderOxlintPreset(manifest({ roots: { 'apps/room': 'app' } }), packageRoot(), dir) ?? '{}'
      const [base] = (JSON.parse(text) as { extends: string[] }).extends
      expect(base).toBe('./apps/room/node_modules/basalt-config/oxlint.json')
      expect(text).not.toContain('.bun')
      expect(existsSync(resolve(realpathSync(dir), base ?? ''))).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('passes a grid track list and writes the message options at the app profile', () => {
    const rules = rulesOf(manifest({}))
    expect(rules['shadcn/no-arbitrary-values']).toEqual([
      'error',
      {
        allow: ['grid-cols-[*]', 'grid-rows-[*]', '*:grid-cols-[*]', '*:grid-rows-[*]'],
        message: expect.stringContaining('step of the spacing ladder'),
      },
    ])
    const restyle = rules['shadcn/no-restyle'] as [string, { message?: { spacing?: string } }]
    expect(restyle[1].message?.spacing).not.toContain('margin')
  })

  it('zone E turns the structure rules off for the file and the color rules stay on', () => {
    const path = 'src/components/ui/button.tsx'
    const zone = overridesOf(manifest({ ejected: { '.#button': row(path) } })).find(
      (o) => o.files.includes(path) && 'shadcn/no-restyle' in o.rules,
    )
    expect(zone?.rules).toMatchObject({
      'shadcn/no-arbitrary-values': 'off',
      'shadcn/no-inline-styles': 'off',
      'basalt/raw-scroll': 'off',
      'basalt/app-spacing': 'off',
    })
    expect(zone?.rules['shadcn/no-raw-colors']).toBeUndefined()
    expect(zone?.rules['basalt/tw-off-law']).toBeUndefined()
    const forms = overridesOf(manifest({ ejected: { '.#button': row(path) } })).find(
      (o) => o.files.includes(path) && 'basalt/tw-off-law' in o.rules,
    )
    expect(forms?.rules['basalt/tw-off-law']).toEqual([
      'error',
      { formsOff: ['surface-recipe', 'app-color', 'app-color-arbitrary'] },
    ])
  })

  it('classPrefixes allow a third-party prefix, bare and under a variant', () => {
    const allowOf = (rule: unknown): string[] => (rule as [string, { allow: string[] }])[1].allow
    const plain = allowOf(rulesOf(manifest({}))['shadcn/no-unknown-classes'])
    expect(plain).not.toContain('maplibregl-*')
    const prefixed = allowOf(
      rulesOf(manifest({ classPrefixes: ['maplibregl-'] }))['shadcn/no-unknown-classes'],
    )
    expect(prefixed).toEqual([...plain, 'maplibregl-*', '*:maplibregl-*'])
  })

  it('no-unknown-classes leaves a viewport variant to viewport-keyed', () => {
    const rule = rulesOf(manifest({}))['shadcn/no-unknown-classes'] as [string, { allow: string[] }]
    expect(rule[1].allow).toEqual(
      expect.arrayContaining(['lg:*', '*:lg:*', 'max-md:*', 'min-[*]:*']),
    )
  })

  it('no-unknown-classes allows the package radii, for a root that finds no sheet of its own', () => {
    const rule = rulesOf(manifest({}))['shadcn/no-unknown-classes'] as [string, { allow: string[] }]
    expect(rule[1].allow).toEqual(
      expect.arrayContaining(['rounded-ctrl', 'rounded-chip', 'rounded-*-ctrl', 'focus-ring']),
    )
  })

  it('no-raw-colors passes a shadow size and a pre-mixed theme class, which alpha-on-premixed owns', () => {
    const rule = rulesOf(manifest({}))['shadcn/no-raw-colors'] as [string, { allow: string[] }]
    expect(rule[1].allow).toEqual(expect.arrayContaining(['shadow-sm', '*-accent', '*-scrim']))
    expect(rule[1].allow).not.toContain('shadow-*')
    // `bg-hover` is a token name, no class: no-raw-colors reports it and names `bg-accent`.
    expect(rule[1].allow).not.toContain('*-hover')
  })

  it('no-arbitrary-values names the fix by kind of value', () => {
    const rule = rulesOf(manifest({}))['shadcn/no-arbitrary-values'] as [
      string,
      { message: string },
    ]
    for (const part of [
      'Status, Badge, DeltaBadge',
      'ui/scroll-area',
      'gap on the parent',
      'spacing ladder',
    ]) {
      expect(rule[1].message).toContain(part)
    }
  })
})

const formsOff = (rule: unknown): unknown => (rule as [string, { formsOff?: unknown }])[1].formsOff

describe('manifest wordModules', () => {
  const roots = { 'apps/room/src': 'app', 'apps/site/src': 'site' } as const
  const words = ['apps/site/src/strings.*.ts', 'apps/site/src/data/**/*.ts']
  const read = (wordModules: string[]) =>
    parseManifest(JSON.stringify({ profile: 'app', roots, wordModules }))

  it('turns both literal-text guards off in the named modules only', () => {
    const overrides = overridesOf(manifest({ roots, locales: ['en', 'de'], wordModules: words }))
    const zone = overrides.find((o) => o.files.includes(words[0]!))
    expect(zone?.files).toEqual(words)
    expect(zone?.rules).toEqual({ 'react/jsx-no-literals': 'off', 'basalt/label-literal': 'off' })
    const room = overrides.find((o) => o.files.includes('apps/room/src/**'))
    expect(room?.rules['basalt/label-literal']).not.toBe('off')
  })

  it('survives a round trip', () => {
    const parsed = parseManifest(serializeManifest(manifest({ roots, wordModules: words })))
    expect('manifest' in parsed && parsed.manifest.wordModules).toEqual(words)
  })

  it('refuses a glob outside a site root or naming more than .ts', () => {
    for (const glob of [
      'apps/room/src/strings.ts',
      'apps/**/*.ts',
      '**/*.ts',
      'apps/site/src/**',
      'apps/site/src/**/*.tsx',
      '../site/strings.ts',
    ]) {
      expect('error' in read([glob])).toBe(true)
    }
    expect('manifest' in read(words)).toBe(true)
  })

  it('judges a root written with ./ as the path the preset lints', () => {
    const dotted = { profile: 'app', roots: { 'apps/site': 'site', './apps/site/room/': 'app' } }
    const bad = parseManifest(JSON.stringify({ ...dotted, wordModules: ['apps/site/**/*.ts'] }))
    expect('error' in bad).toBe(true)
    const site = { profile: 'app', roots: { './apps/site/src': 'site' } }
    const good = parseManifest(
      JSON.stringify({ ...site, wordModules: ['apps/site/src/strings.*.ts'] }),
    )
    expect('manifest' in good).toBe(true)
  })

  it('refuses a site glob that reaches a nested app root', () => {
    const nested = { profile: 'site', roots: { '.': 'site', 'src/app': 'app' } }
    const bad = parseManifest(JSON.stringify({ ...nested, wordModules: ['src/**/*.ts'] }))
    expect('error' in bad).toBe(true)
    const good = parseManifest(JSON.stringify({ ...nested, wordModules: ['src/words/*.ts'] }))
    expect('manifest' in good).toBe(true)
  })
})

describe('manifest bespoke (zone B)', () => {
  it('turns off the geometry and mark forms of primitive-bypass, and require-static-classes, for the directory', () => {
    const overrides = overridesOf(manifest({ bespoke: ['src/table/'] }))
    const zone = overrides.find((o) => o.files.includes('src/table/**'))
    expect(zone).toEqual({
      files: ['src/table/**'],
      rules: {
        'basalt/import-boundary': ['error', { formsOff: ['rival-chart'] }],
        'basalt/primitive-bypass': ['error', { formsOff: ['svg-data-marks', 'html-data-marks'] }],
        'shadcn/require-static-classes': 'off',
      },
    })
  })

  it('lets a chart package through there, and keeps the form a parts root already has off', () => {
    const zoneAt = (m: ReturnType<typeof manifest>) =>
      overridesOf(m).find((o) => o.files.includes('src/depot/**'))?.rules['basalt/import-boundary']
    expect(formsOff(zoneAt(manifest({ bespoke: ['src/depot'] })))).toEqual(['rival-chart'])
    expect(formsOff(zoneAt(manifest({ profile: 'parts', bespoke: ['src/depot'] })))).toEqual([
      'hotkeys',
      'rival-chart',
    ])
  })

  it('writes the block before an ejected file, so a copy inside the directory keeps the rule off', () => {
    const path = 'src/table/ui/button.tsx'
    const overrides = overridesOf(
      manifest({ bespoke: ['src/table'], ejected: { '.#button': row(path) } }),
    )
    const bespoke = overrides.findIndex((o) => o.files.includes('src/table/**'))
    const ejected = overrides.findIndex(
      (o) => o.files.includes(path) && o.rules['basalt/primitive-bypass'] === 'off',
    )
    expect(bespoke).toBeGreaterThanOrEqual(0)
    expect(ejected).toBeGreaterThan(bespoke)
  })

  it('a directory under a bridge root gets only the require-static-classes block: primitive-bypass does not run there', () => {
    const overrides = overridesOf(
      manifest({ roots: { legacy: 'bridge' }, bespoke: ['legacy/table'] }),
    )
    const zone = overrides.find((o) => o.files.includes('legacy/table/**'))
    expect(zone?.rules).toEqual({ 'shadcn/require-static-classes': 'off' })
    expect(formsOff(rulesOf(manifest({ bespoke: ['src/table'] }))['basalt/primitive-bypass'])).toBe(
      undefined,
    )
  })

  it('round-trips, is absent when unset, and refuses the root, a glob or a parent path', () => {
    const parsed = parseManifest(serializeManifest(manifest({ bespoke: ['src/table'] })))
    expect('manifest' in parsed && parsed.manifest.bespoke).toEqual(['src/table'])
    const bare = parseManifest(JSON.stringify({ profile: 'app', version: '3.0.0' }))
    expect('manifest' in bare && bare.manifest.bespoke).toBeUndefined()
    for (const dir of ['.', './', './.', '././', 'src/**', '../table', '/abs']) {
      expect([
        dir,
        'error' in parseManifest(JSON.stringify({ profile: 'app', bespoke: [dir] })),
      ]).toEqual([dir, true])
    }
  })
})

describe('manifest classPrefixes', () => {
  it('round-trips, is absent when unset, and rejects a non-string list', () => {
    const text = serializeManifest(manifest({ classPrefixes: ['maplibregl-'] }))
    const parsed = parseManifest(text)
    expect('manifest' in parsed && parsed.manifest.classPrefixes).toEqual(['maplibregl-'])
    const bare = parseManifest(JSON.stringify({ profile: 'app', version: '3.0.0' }))
    expect('manifest' in bare && bare.manifest.classPrefixes).toBeUndefined()
    expect('error' in parseManifest(JSON.stringify({ profile: 'app', classPrefixes: [1] }))).toBe(
      true,
    )
  })
})

const bansScroll = (rules: Record<string, unknown>): boolean =>
  JSON.stringify(rules['declaration-property-value-disallowed-list']).includes('overflow')

describe('renderStylelintPreset', () => {
  type Config = { rules: Record<string, unknown>; overrides: { files: string[] }[] }
  const configOf = (over: Partial<Manifest>): Config =>
    JSON.parse(renderStylelintPreset(manifest(over))) as Config

  it('a tokens or bridge manifest renders without the scroll ban', () => {
    for (const profile of ['tokens', 'bridge'] as const) {
      expect(bansScroll(configOf({ profile }).rules)).toBe(false)
    }
  })

  it('a parts or app manifest keeps it', () => {
    for (const profile of ['parts', 'app'] as const) {
      expect(bansScroll(configOf({ profile }).rules)).toBe(true)
    }
  })

  it('a root at another scroll state gets an override', () => {
    const config = configOf({ profile: 'app', roots: { site: 'tokens', src: 'app' } })
    expect(bansScroll(config.rules)).toBe(true)
    expect(config.overrides.slice(1).map((o) => o.files)).toEqual([['site/**']])
  })
})
