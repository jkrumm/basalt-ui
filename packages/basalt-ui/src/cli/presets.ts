/**
 * The generated preset files `sync` places (and `init` first writes) for a manifest:
 * `.stylelintrc.basalt.json` for every profile and `.oxlintrc.basalt.json` for `site` and above.
 * The oxlint preset is `buildPreset` (src/lint/preset.ts) over the manifest's roots and ejected
 * paths and bespoke directories: the same builder `scripts/gen-oxlint.ts` writes `configs/oxlint-<profile>.json` with, so a
 * root at another profile, a bridge root's vendored zone and an ejected file's zone all come out
 * as they do there.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

import plugin from '../lint'
import { tableOf } from '../lint/factory'
import type { Contract } from '../lint/preset'
import { APP_BASE_PRESET, buildPreset, isTranslated, overBase } from '../lint/preset'
import { renderStylelintConfig, STYLELINT_PRESET_FILE } from '../lint/stylelint/render'
import { rootsOf } from './doctor/types'
import { PRESET_FILE } from '../lint/weakened'
import { SLOTS } from '../ui/slots'
import { readRow } from './eject/ledger'
import { packageRoot } from './project'
import type { Manifest, Profile } from './manifest'
import type { PresetFiles, Unit } from './sync/render'

export { STYLELINT_PRESET_FILE }
export const OXLINT_PRESET_FILE = PRESET_FILE

type Preset = {
  rules?: Record<string, unknown>
  overrides?: { files: string[]; rules: Record<string, unknown> }[]
  settings?: { basalt?: { pins?: Record<string, string> } }
}

/** The shipped preset of a profile above `tokens`, parsed. */
export function readShippedPreset(pkgRoot: string, profile: Exclude<Profile, 'tokens'>): Preset {
  const file = resolve(pkgRoot, `configs/oxlint-${profile}.json`)
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Preset
  } catch {
    throw new Error(`${pkgRoot} ships no usable configs/oxlint-${profile}.json`)
  }
}

type Contracts = readonly Contract[]

/** The no-restyle contracts the shipped `parts`/`app` presets carry; `bridge` ships none. */
function shippedContracts(pkgRoot: string): Contracts {
  for (const profile of ['app', 'parts'] as const) {
    try {
      const restyle = readShippedPreset(pkgRoot, profile).rules?.['shadcn/no-restyle']
      const options = Array.isArray(restyle) ? (restyle[1] as { contracts?: Contracts }) : undefined
      if (options?.contracts) return options.contracts
    } catch {
      // A package that ships only some profiles has no contracts to carry from the others.
    }
  }
  return []
}

/** `manifest.ejected[*].path`; a malformed row is left to `eject`/`doctor` to name. */
function ejectedPaths(manifest: Manifest): string[] {
  return Object.values(manifest.ejected).flatMap((row) => {
    const parsed = readRow(row)
    return parsed === null ? [] : [parsed.path]
  })
}

/** `path` from `from`, in the form a config's `extends` takes. */
const posixRelative = (from: string, path: string): string => {
  const rel = relative(from, path).split(sep).join('/')
  return rel.startsWith('.') ? rel : `./${rel}`
}

/**
 * The base an app's preset extends, as a path from `root` (the folder the preset is written to): the
 * nearest `node_modules/basalt-config` at or above it, else at or above a declared root, since an
 * isolated workspace installs it in the app that declares it. A repo that links the package folder
 * itself takes the one the package installed. With none, the path from `root` is written and lint
 * fails on it until `basalt-config` is declared.
 */
function appBase(pkgRoot: string, root: string | undefined, roots: readonly string[]): string {
  if (root === undefined) return APP_BASE_PRESET
  // `extends` is read from the config's real folder, so every path is cut from there.
  const real = realpathSync(root)
  const starts = [
    real,
    ...roots.flatMap((r) => (existsSync(join(real, r)) ? [join(real, r)] : [])),
    realpathSync(pkgRoot),
  ]
  for (const start of starts) {
    for (let dir = start; ; dir = dirname(dir)) {
      const base = join(dir, 'node_modules/basalt-config/oxlint.json')
      if (existsSync(base)) return posixRelative(real, base)
      if (dirname(dir) === dir) break
    }
  }
  return APP_BASE_PRESET
}

/** The roots that hold a `components/ui` folder under `base`, the folder the preset is written to. */
function vendoredRoots(base: string, roots: readonly string[]): string[] {
  const real = realpathSync(base)
  return roots.filter((r) => existsSync(join(real, r, 'components/ui')))
}

/**
 * The oxlint preset text for a manifest, or null when every declared file lints at `tokens`. The
 * base is the default profile's preset (the highest declared one when the default is `tokens`).
 * It is built by `buildPreset`, the one builder the shipped files come from, so a root's rules
 * block, zone V (a bridge root's `components/ui`) and zone E (`manifest.ejected`) are the same
 * blocks the shipped presets lay out. It extends the `basalt-config` base the way the shipped presets do
 * (`overBase`), by the path the app reaches it through `node_modules/basalt-ui`.
 */
export function renderOxlintPreset(
  manifest: Manifest,
  pkgRoot: string,
  root?: string,
): string | null {
  const above = [manifest.profile, ...Object.values(manifest.roots)].filter(
    (p): p is Exclude<Profile, 'tokens'> => p !== 'tokens',
  )
  const [base] = above
  if (base === undefined) return null
  const pins = readShippedPreset(pkgRoot, base).settings?.basalt?.pins
  // The preset covers the declared roots only (`src` at the manifest profile when none are declared).
  const declared = rootsOf(manifest).filter(([, profile]) => profile !== 'tokens')
  const roots = Object.fromEntries(declared) as Record<string, Exclude<Profile, 'tokens'>>
  const preset = buildPreset({
    table: tableOf(plugin),
    pins: { oxlint: pins?.['oxlint'] ?? '', shadcnLint: pins?.['@shadcn/lint'] ?? '' },
    contracts: shippedContracts(pkgRoot),
    uiSlots: SLOTS,
    profile: base,
    roots,
    ejected: ejectedPaths(manifest),
    scoped: true,
    ...(root === undefined ? {} : { vendored: vendoredRoots(root, Object.keys(roots)) }),
    classPrefixes: manifest.classPrefixes ?? [],
    bespoke: manifest.bespoke ?? [],
    translated: isTranslated(manifest),
    wordModules: manifest.wordModules ?? [],
  })
  return preset === undefined
    ? null
    : `${JSON.stringify(
        overBase(
          preset,
          appBase(
            pkgRoot,
            root,
            declared.map(([path]) => path),
          ),
        ),
        null,
        2,
      )}\n`
}

const scrolls = (profile: Profile): boolean =>
  profile !== 'tokens' && profile !== 'site' && profile !== 'bridge'

/**
 * The stylelint preset text for a manifest. The scroll-container ban needs `ui/scroll-area`, which
 * ships from `parts` up, so a `tokens`, `site` or `bridge` root renders without it; files outside every
 * root follow the manifest's own profile.
 */
export function renderStylelintPreset(manifest: Manifest): string {
  return renderStylelintConfig({
    ignoreFiles: manifest.tokens.map((t) => t.out),
    bespoke: manifest.bespoke ?? [],
    scroll: {
      base: scrolls(manifest.profile),
      roots: Object.fromEntries(
        rootsOf(manifest).map(([root, profile]) => [root, scrolls(profile)]),
      ),
    },
  })
}

/** The `presetFiles` seam of `sync`: both presets as generated units. */
export function presetFilesFor(pkgRoot: string = packageRoot(), root?: string): PresetFiles {
  return (manifest: Manifest): Unit[] => {
    const units: Unit[] = [
      {
        path: STYLELINT_PRESET_FILE,
        content: renderStylelintPreset(manifest),
      },
    ]
    const oxlint = renderOxlintPreset(manifest, pkgRoot, root)
    if (oxlint !== null) units.push({ path: OXLINT_PRESET_FILE, content: oxlint })
    return units
  }
}

/** `presetFiles(manifest)`: the preset units of the package that is running. */
export const presetFiles: PresetFiles = (manifest) => presetFilesFor()(manifest)
