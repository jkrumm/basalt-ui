/**
 * Check 13: what a 2.x install left behind. It reads the tree alone, so it holds with `.basalt/`
 * deleted by hand, and every finding names its step in `/basalt-app setup`. `init` retires what 2.x
 * placed unedited (`../init/upgrade`); each line here is hand work.
 */
import { existsSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

import { collectWorkspacePackages, readBasaltConfig } from '../project'
import { LEGACY_CONFIG_KEYS, REMOVED_VERB_CALL } from '../legacy-2x'
import { LEGACY_2X_FILES } from '../legacy-2x-files'
import { hookCommands, SETTINGS_PATH } from '../lint/settings'
import { parseJsonc } from '../source-text'
import { renderManaged } from '../sync/render'
import { siblingOf, unitPath } from '../sync/sibling'
import { need, readJson, readText, rootsOf, verdictOf } from './types'
import type { Check, Ctx } from './types'
import type { Manifest } from '../manifest'

const step = (name: string): string => `(basalt-app setup: ${name})`

/** A 2.x agent file still in place: one 3.x does not place, or one it does and never wrote. */
function agentFileFindings(ctx: Ctx, manifest: Manifest): string[] {
  const sibling = siblingOf(ctx.root, manifest)
  const repo = sibling?.repoRoot ?? ctx.root
  const units = new Map(
    renderManaged(ctx.pkgRoot, manifest, sibling).map((u) => [
      unitPath(ctx.root, repo, u.path),
      u.content,
    ]),
  )
  return Object.keys(LEGACY_2X_FILES).flatMap((path) => {
    const text = readText(ctx.root, path)
    if (text === null || manifest.managed[path] !== undefined) return []
    const placed = units.get(resolve(ctx.root, path))
    if (placed === text) return []
    return [
      placed === undefined
        ? `${path}: a 2.x file that 3.x does not place: move what you added to AGENTS.md or a rule of your own, then delete it ${step('2.x file')}`
        : `${path}: still the 2.x copy, edited: move what you added elsewhere, then \`basalt-ui sync --force\` ${step('2.x file')}`,
    ]
  })
}

/**
 * The directories whose `package.json` and configs the install answers for: the root, every workspace
 * package that is no sibling install of its own, and the package of each declared root.
 */
function installDirs(ctx: Ctx, manifest: Manifest): string[] {
  const dirs = new Set(['.'])
  for (const { dir } of collectWorkspacePackages(ctx.root).packages) {
    if (dir !== ctx.root && readBasaltConfig(dir).sibling === true) continue
    dirs.add(relative(ctx.root, dir).replaceAll('\\', '/') || '.')
  }
  for (const [root] of rootsOf(manifest)) {
    for (let dir = root; dir !== '.' && dir !== ''; dir = dirname(dir)) {
      if (existsSync(resolve(ctx.root, dir, 'package.json'))) {
        dirs.add(dir)
        break
      }
    }
  }
  return [...dirs]
}

const at = (dir: string, file: string): string => (dir === '.' ? file : `${dir}/${file}`)

const LEFTHOOK = ['lefthook.yml', 'lefthook.yaml', '.lefthook.yml']
const SETTINGS_FILES: readonly string[] = [SETTINGS_PATH, '.claude/settings.local.json']

function workflows(root: string): string[] {
  try {
    return readdirSync(resolve(root, '.github/workflows'))
      .filter((f) => /\.ya?ml$/.test(f))
      .map((f) => `.github/workflows/${f}`)
  } catch {
    return []
  }
}

/** A call of a removed verb in a hook, script, make target or CI file; comment lines do not run. */
function commandFindings(ctx: Ctx, dirs: readonly string[]): string[] {
  const files = [
    ...dirs.flatMap((d) => [at(d, 'package.json'), at(d, 'Makefile')]),
    ...LEFTHOOK,
    '.gitlab-ci.yml',
    ...workflows(ctx.root),
    ...SETTINGS_FILES,
  ]
  return files.flatMap((file) => {
    const text = readText(ctx.root, file) ?? ''
    // A settings file runs its hook commands alone: a permission rule naming a verb calls nothing.
    const lines = (SETTINGS_FILES.includes(file) ? hookCommands(text) : text.split('\n')).filter(
      (line) => !/^\s*#/.test(line),
    )
    const verbs = new Set(lines.flatMap((line) => REMOVED_VERB_CALL.exec(line)?.[1] ?? []))
    // The 2.x preset defined this command, so an app's lefthook may still add keys to it.
    if (LEFTHOOK.includes(file) && lines.some((line) => /^\s+check-theme:/.test(line))) {
      verbs.add('check-theme')
    }
    return [...verbs].map((verb) =>
      verb === 'guard-hook'
        ? `${file}: still calls the removed \`guard-hook\`: delete that entry ${step('2.x hook')}`
        : `${file}: still runs the removed \`check-theme\`: run \`basalt-ui lint\` there ${step('2.x command')}`,
    )
  })
}

/** An `extends` of a preset this package does not ship: oxlint refuses to start on it. */
function lintConfigFindings(ctx: Ctx, dirs: readonly string[]): string[] {
  const configs = new Set([...dirs, ...rootsOf(need(ctx)).map(([root]) => root)])
  return [...configs].flatMap((dir) => {
    const file = at(dir, '.oxlintrc.json')
    const extended = parseJsonc(readText(ctx.root, file) ?? '')?.['extends']
    if (!Array.isArray(extended)) return []
    return extended.flatMap((entry: unknown) => {
      const name =
        typeof entry === 'string' ? /basalt-ui\/configs\/([\w.-]+)$/.exec(entry)?.[1] : undefined
      return name === undefined || existsSync(resolve(ctx.pkgRoot, 'configs', name))
        ? []
        : [
            `${file}: extends basalt-ui/configs/${name}, which 3.x does not ship: delete that entry ${step('2.x lint config')}`,
          ]
    })
  })
}

/**
 * A package that declares basalt-ui and resolves a 2.x copy of it (no `./lint` export): the presets
 * load from there, whatever the app's own package installed.
 */
function installFindings(ctx: Ctx, dirs: readonly string[]): string[] {
  return dirs.flatMap((dir) => {
    const pkg = readJson(ctx.root, at(dir, 'package.json'))
    const declares = ['dependencies', 'devDependencies'].some(
      (field) => (pkg?.[field] as Record<string, unknown> | undefined)?.['basalt-ui'] !== undefined,
    )
    if (!declares) return []
    for (let from = resolve(ctx.root, dir); ; from = dirname(from)) {
      const found = readJson(resolve(from, 'node_modules/basalt-ui'), 'package.json')
      if (found !== null) {
        const exports = found['exports'] as Record<string, unknown> | undefined
        return exports !== undefined && exports['./lint'] === undefined
          ? [
              `${at(dir, 'package.json')}: basalt-ui resolves to a 2.x copy (${String(found['version'])}) from here: install 3.x in this package.json too, or remove its entry ${step('2.x install')}`,
            ]
          : []
      }
      if (dirname(from) === from) return []
    }
  })
}

/** `basalt` keys only the 2.x guard read. */
function configKeyFindings(ctx: Ctx, dirs: readonly string[]): string[] {
  return dirs.flatMap((dir) => {
    const basalt = readJson(ctx.root, at(dir, 'package.json'))?.['basalt']
    const dead = LEGACY_CONFIG_KEYS.filter(
      (key) => typeof basalt === 'object' && basalt !== null && key in basalt,
    )
    return dead.length === 0
      ? []
      : [
          `${at(dir, 'package.json')}: basalt.${dead.join(', basalt.')} configured the 2.x guard and nothing reads it: delete it ${step('2.x config')}`,
        ]
  })
}

const check13 = (name: string): Check => ({
  id: 13,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const dirs = installDirs(ctx, manifest)
    return verdictOf(
      [
        ...installFindings(ctx, dirs),
        ...agentFileFindings(ctx, manifest),
        ...commandFindings(ctx, dirs),
        ...lintConfigFindings(ctx, dirs),
        ...configKeyFindings(ctx, dirs),
      ],
      'nothing of a 2.x install is left',
    )
  },
})

export const legacyChecks: Check[] = [check13('2.x-leftovers')]
