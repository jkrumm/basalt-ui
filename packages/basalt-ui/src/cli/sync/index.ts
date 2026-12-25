/**
 * `sync [--check] [--force]` (v3): render every managed file in memory and compare bytes with the
 * tree. `--check` also fails while the record of waivers and seams is stale. It refreshes an install `init` made, never creates one, never touches `CLAUDE.md`.
 * Ejected primitives are three-way merged (`three-way.ts`); a conflict exits 1.
 * Resolution is the shared one: `BASALT_CWD`, else the cwd, then the manifest there or above.
 * A run that wrote an agent-read file ends with the session note (`../agent-note`); `--check` never does.
 */
import { relative } from 'node:path'

import { agentFiles, sessionNote } from '../agent-note'
import { noteRelocation, packageRoot, readFrameworkVersion, resolveProjectDir } from '../project'
import { rootsOf } from '../doctor/types'
import { findManifestAbove } from '../install-root'
import { BUDGET_FORMAT, BUDGET_PATH, migrateBudget, readBudget } from '../budget'
import { staleRecord } from '../lint/record'
import { MANIFEST_FORMAT, MANIFEST_PATH, readManifest, writeManifest } from '../manifest'
import type { Manifest } from '../manifest'
import { applySync, differences, planSync, shadowNote } from './engine'
import { lintSettingsUnits } from '../lint-settings'
import { presetFilesFor } from '../presets'
import { coveredByRoots, undeclaredInstall } from '../resolver'
import { placesBlock, renderBlock, renderInstallUnits, renderManaged } from './render'
import type { PresetFiles } from './render'
import { ownedBy, siblingOf } from './sibling'
import { planBlocks } from './blocks'
import { applyEjected, planEjected } from './three-way'

export type SyncOptions = {
  force?: boolean
  check?: boolean
  /** Shipped-source root; defaults to this package. Tests point it at a fixture package. */
  pkgRoot?: string
  /** The generated preset files. Defaults to the shipped presets of `pkgRoot`. */
  presetFiles?: PresetFiles
  /** The session note when this run changed an agent-read file; `init` turns it off and prints its own. */
  note?: boolean
  /** The preset's rule settings in the app's oxlint configs; `init` turns it off and writes them itself. */
  lintSettings?: boolean
  /** `basalt-ui remove`: run the ledger backwards (agent files, block, hook entries, shim). */
  remove?: boolean
}

const MAKE_ONE = 'run `basalt-ui init --profile <tokens|site|bridge|parts|app>`'

/** The install this run belongs to: a manifest here, or one above that declares this directory. */
function locate(
  dir: string,
): { root: string; manifest: Manifest; format: number } | { error: string } {
  const above = readManifest(dir) === null ? findManifestAbove(dir) : dir
  if (above === null) {
    return {
      error: `no ${MANIFEST_PATH} at ${dir} or above — sync never creates an install; ${MAKE_ONE}.`,
    }
  }
  const read = readManifest(above)
  if (read === null || 'error' in read) return { error: read?.error ?? `${MANIFEST_PATH} vanished` }
  const rel = relative(above, dir).replaceAll('\\', '/')
  if (rel !== '' && !coveredByRoots(read.manifest, rel)) {
    return {
      error:
        `${dir} is not under a declared root of the install at ${above} — an undeclared second ` +
        `consumer. Add its root to \`roots\` there, or give it an install of its own: ${MAKE_ONE}.`,
    }
  }
  if (above !== dir)
    console.log(`basalt-ui sync: ${dir} belongs to the install at ${above}; syncing there.`)
  return { root: above, manifest: read.manifest, format: read.format }
}

/** The ledger files written in an older format: `sync` rewrites each in the current one. */
function olderFormats(root: string, manifestFormat: number): string[] {
  const budget = readBudget(root)
  const budgetFormat = 'budget' in budget ? (budget.format ?? BUDGET_FORMAT) : BUDGET_FORMAT
  return [
    ...(manifestFormat < MANIFEST_FORMAT
      ? [`${MANIFEST_PATH}: format ${manifestFormat}, sync writes format ${MANIFEST_FORMAT}`]
      : []),
    ...(budgetFormat < BUDGET_FORMAT
      ? [`${BUDGET_PATH}: format ${budgetFormat}, sync writes format ${BUDGET_FORMAT}`]
      : []),
  ]
}

export function sync(opts: SyncOptions = {}, invocationCwd: string = process.cwd()): number {
  const project = resolveProjectDir(invocationCwd)
  noteRelocation('sync', project)
  const fail = (why: string): number => (console.error(`✖ basalt-ui sync: ${why}`), 1)

  const found = locate(project.dir)
  if ('error' in found) return fail(found.error)
  const { root } = found
  if (opts.remove === true) return removeLayer(root, { ...found.manifest, harnesses: [] }, opts)
  const { manifest } = found
  const formats = olderFormats(root, found.format)
  const pkgRoot = opts.pkgRoot ?? packageRoot()
  const version = readFrameworkVersion(pkgRoot)
  const refused = undeclaredInstall(root, manifest)
  if (refused !== null) return fail(refused)
  const sibling = siblingOf(root, manifest)
  const repo = sibling?.repoRoot ?? root
  const block = placesBlock(manifest) ? renderBlock(pkgRoot, manifest, version, sibling) : null
  if (block === null && placesBlock(manifest))
    return fail(`${pkgRoot} ships no agent/templates/AGENTS-block.md.tpl.`)

  const install = renderInstallUnits({ root, pkgRoot, manifest, sibling, version })
  let plan
  try {
    const lintSettings =
      opts.lintSettings === false ? { units: [], problems: [] } : lintSettingsUnits(root, manifest)
    install.problems.push(...lintSettings.problems)
    const units = [
      ...renderManaged(pkgRoot, manifest, sibling),
      ...install.units,
      ...lintSettings.units,
      ...(opts.presetFiles ?? presetFilesFor(pkgRoot, root))(manifest).map((u) => ({
        ...u,
        generated: true,
      })),
    ]
    plan = planSync(root, manifest, units, block, repo, install.drops)
  } catch (error) {
    return fail((error as Error).message)
  }
  if ('error' in plan.block) return fail(plan.block.error)
  const ejects = planEjected({ root, manifest, pkgRoot, version })
  planBlocks({ root, manifest, pkgRoot, version }, ejects)

  if (opts.check === true) {
    const diff = differences(plan)
    diff.push(...formats)
    // The record is `lint --stats`'s file, never sync's: a stale one is named, not rewritten.
    let stale: string | null
    try {
      stale = staleRecord({ root, manifest, roots: rootsOf(manifest) })
    } catch (error) {
      return fail((error as Error).message)
    }
    const managed = diff.length + ejects.work + install.problems.length
    if (managed + ejects.errors.length === 0 && stale === null)
      return (console.log('✓ basalt-ui sync --check: all managed files current.'), 0)
    console.error(`✖ basalt-ui sync --check: ${managed + (stale === null ? 0 : 1)} difference(s):`)
    for (const line of [...diff, ...ejects.lines, ...install.problems]) console.error(`  ${line}`)
    if (managed + ejects.errors.length > 0)
      console.error('Run `basalt-ui sync` to apply (`--force` overwrites locally edited files).')
    if (stale !== null) console.error(`  ${stale}`)
    return 1
  }

  const bases = repo === root ? [root] : [root, repo]
  const agents = [plan.agents]
  const before = agentFiles(bases, agents)
  const applied = applySync(root, manifest, plan, opts.force === true, repo)
  applyEjected(root, ejects)
  migrateBudget(root)
  writeManifest(root, { ...applied.manifest, ejected: ejects.ejected, version })
  for (const line of ejects.lines) console.log(line)
  console.log(
    `basalt-ui sync: ${applied.written} written, ${applied.removed} retired, ${applied.left.length} left (edited).`,
  )
  if (applied.left.length > 0) {
    console.log('Locally edited files were left as they are (run with --force to overwrite):')
    const shadowed = new Set(plan.items.filter((i) => i.shadows).map((i) => i.path))
    for (const path of applied.left)
      console.log(`  ${path}${shadowed.has(path) ? `: ${shadowNote(path)}` : ''}`)
  }
  for (const problem of install.problems) console.error(`✖ basalt-ui sync: ${problem}`)
  const note =
    opts.note === false
      ? null
      : sessionNote(
          before,
          bases,
          agents,
          sibling === null ? undefined : ownedBy(root, sibling.prefix),
        )
  if (note !== null) console.log(`\n${note}`)
  return ejects.conflicts.length + ejects.errors.length + install.problems.length === 0 ? 0 : 1
}

/**
 * `remove [--force]`: the ledger run backwards through the same engine. With `harnesses: []` the
 * render holds no agent file and no block, so every ledger file is retired (an edited one stays
 * without `--force`), the block leaves AGENTS.md, every hook entry leaves its file and the shim goes.
 * The manifest keeps `harnesses: []`, so a later `sync` places nothing back.
 */
function removeLayer(root: string, manifest: Manifest, opts: SyncOptions): number {
  const pkgRoot = opts.pkgRoot ?? packageRoot()
  const version = readFrameworkVersion(pkgRoot)
  const sibling = siblingOf(root, manifest)
  const repo = sibling?.repoRoot ?? root
  const install = renderInstallUnits({ root, pkgRoot, manifest, sibling, version, tokens: false })
  let plan
  try {
    plan = planSync(root, manifest, install.units, null, repo, install.drops)
  } catch (error) {
    return (console.error(`✖ basalt-ui remove: ${(error as Error).message}`), 1)
  }
  if ('error' in plan.block) return (console.error(`✖ basalt-ui remove: ${plan.block.error}`), 1)
  const applied = applySync(root, manifest, plan, opts.force === true, repo)
  writeManifest(root, applied.manifest)
  console.log(
    `basalt-ui remove: ${applied.removed} removed, ${applied.written} rewritten, ${applied.left.length} left (edited).`,
  )
  for (const path of applied.left) console.log(`  ${path}: edited locally; --force removes it`)
  console.log(
    'The app code still imports basalt-ui: .basalt/ (manifest, budget, record), the token sheets and the lint presets stay; delete them with the dependency. Set `harnesses` in .basalt/manifest.json and run `basalt-ui sync` to place the layer again.',
  )
  return applied.left.length === 0 ? 0 : 1
}
