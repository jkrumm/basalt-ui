/**
 * Checks 4-7: what `init` and `sync` place. The preset files, the lint that scans something and is
 * invoked by something, the AGENTS block, and the agent skills and rules at the install root.
 */
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { PRESET_FILE } from '../../lint/weakened'
import { lintSettingsUnits } from '../lint-settings'
import { renderStylelintPreset } from '../presets'
import { readFrameworkVersion, resolveAppDir } from '../project'
import { scanBlock } from '../sync/block'
import { AGENTS_FILE, differences, planSync, shadowNote } from '../sync/engine'
import { agentsPath } from '../manifest'
import type { Manifest } from '../manifest'
import { REPO, siblingOf, siblingName, unitPath } from '../sync/sibling'
import { harnessesOf } from '../harness'
import { placesBlock, renderBlock, renderManaged } from '../sync/render'
import { rootLinkFindings } from './reach'
import type { Unit } from '../sync/render'
import {
  lintRoots,
  readJson,
  rootsOf,
  readText,
  rootFiles,
  Skip,
  need,
  fail,
  pass,
  verdictOf,
} from './types'
import type { Check, Ctx } from './types'

export const OXLINT_PRESET = PRESET_FILE
export const STYLELINT_PRESET = '.stylelintrc.basalt.json'

const check4 = (name: string): Check => ({
  id: 4,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const sibling = siblingOf(ctx.root, manifest)
    const block = placesBlock(manifest)
      ? renderBlock(ctx.pkgRoot, manifest, readFrameworkVersion(ctx.pkgRoot), sibling)
      : null
    if (block === null && placesBlock(manifest))
      throw new Skip(`${ctx.pkgRoot} ships no AGENTS block template`)
    const preset: Unit = {
      path: STYLELINT_PRESET,
      content: renderStylelintPreset(manifest),
      generated: true,
    }
    const plan = planSync(
      ctx.root,
      manifest,
      [...renderManaged(ctx.pkgRoot, manifest, sibling), preset],
      block,
      sibling?.repoRoot,
    )
    if ('error' in plan.block) return fail(plan.block.error)
    const shadows = new Set(
      plan.items.filter((i) => i.shadows).map((i) => `${i.path}: ${shadowNote(i.path)}`),
    )
    const findings = differences(plan).map((line) =>
      shadows.has(line) ? line : `${line} (\`basalt-ui init\` places it, \`sync\` refreshes it)`,
    )

    if (lintRoots(manifest).length > 0) {
      const oxlint = readJson(ctx.root, OXLINT_PRESET)
      if (oxlint === null) {
        findings.push(
          `${OXLINT_PRESET}: missing or not JSON (\`basalt-ui init\` places it, \`sync\` refreshes it)`,
        )
      } else {
        const plugins = oxlint['jsPlugins']
        if (!Array.isArray(plugins) || !plugins.includes('basalt-ui/lint')) {
          findings.push(`${OXLINT_PRESET}: jsPlugins does not load basalt-ui/lint`)
        }
      }
      // The settings a rule reads are the loaded config's own: the preset's are dropped by `extends`.
      const lintSettings = lintSettingsUnits(ctx.root, manifest)
      findings.push(
        ...lintSettings.problems,
        ...lintSettings.units.map(
          (unit) =>
            `${unit.path}: lacks the preset's rule settings, which oxlint drops through \`extends\`; ` +
            'run `basalt-ui sync`',
        ),
      )
    }
    return verdictOf(findings, 'managed files, stylelint and oxlint presets are current')
  },
})

/** Where something may invoke `basalt-ui lint`: hooks, scripts, make and CI. */
export const INVOKERS = [
  'lefthook.yml',
  'lefthook.yaml',
  '.lefthook.yml',
  'package.json',
  'Makefile',
  '.gitlab-ci.yml',
  '.github/workflows/ci.yml',
  '.github/workflows/ci.yaml',
  '.github/workflows/check.yml',
]
export const LINT_INVOCATION = /basalt-ui\s+lint\b/

/**
 * Where an invocation may sit: the INVOKERS files, and the `package.json` of each declared root's
 * package and of every directory above it, so a workspace script reached through `bun run --filter`
 * counts.
 */
export function invokerFiles(manifest: Manifest | null): string[] {
  if (manifest === null) return INVOKERS
  const packages = rootsOf(manifest).flatMap(([root]) => {
    const files: string[] = []
    for (let at = root; ; at = dirname(at)) {
      files.push(join(at, 'package.json'))
      if (at === '.' || dirname(at) === at) break
    }
    return files
  })
  return [...INVOKERS, ...packages]
}

const check5 = (name: string): Check => ({
  id: 5,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const findings: string[] = []
    if (lintRoots(manifest).length > 0) {
      // `basalt-ui lint` reads .astro markup too, so a pages-only site has files to scan.
      const scripts = rootFiles(ctx, manifest, /\.(?:[cm]?[jt]sx?|astro)$/).filter(
        (f) => !f.endsWith('.d.ts'),
      )
      if (scripts.length === 0)
        findings.push('lint scans 0 files: no script file under a declared root')
    }
    if (rootFiles(ctx, manifest, /\.(?:css|astro)$/).length === 0) {
      findings.push('stylelint scans 0 css or astro files under the declared roots')
    }
    if (!invokerFiles(manifest).some((f) => LINT_INVOCATION.test(readText(ctx.root, f) ?? ''))) {
      findings.push(
        'nothing invokes `basalt-ui lint` (add it to lefthook, a package script or make check) (basalt-app setup: Lint script)',
      )
    }
    if (lintRoots(manifest).length > 0 && !hasCheckScript(ctx)) {
      findings.push('no package.json has a `check` script, the gate (basalt-app setup: Gate)')
    }
    return verdictOf(findings, 'lint scans the declared roots, something invokes it, check exists')
  },
})

/** The `scripts` of the packages that may hold the gate: the install root's and the app's. */
export function gateScripts(ctx: Ctx): Readonly<Record<string, unknown>>[] {
  const app = resolveAppDir(ctx.root)
  const files = ['package.json', ...('error' in app ? [] : [join(app.rel, 'package.json')])]
  return files.map(
    (file) => (readJson(ctx.root, file)?.['scripts'] as Record<string, unknown> | undefined) ?? {},
  )
}

/** Whether the install root or the app has a `check` script, the name the shipped files run as the gate. */
const hasCheckScript = (ctx: Ctx): boolean =>
  gateScripts(ctx).some((scripts) => typeof scripts['check'] === 'string')

/** CLAUDE.md in `dir` or above, up to the git root (or the install root when there is none). */
function claudeMdAbove(root: string): string[] {
  const found: string[] = []
  let stop = root
  for (let at = root; ; at = dirname(at)) {
    if (existsSync(resolve(at, '.git'))) {
      stop = at
      break
    }
    if (dirname(at) === at) break
  }
  for (let at = root; ; at = dirname(at)) {
    if (existsSync(resolve(at, 'CLAUDE.md'))) found.push(resolve(at, 'CLAUDE.md'))
    if (at === stop || dirname(at) === at) break
  }
  return found
}

const check6 = (name: string): Check => ({
  id: 6,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    if (!placesBlock(manifest)) return pass('no block: `harnesses` is empty (`basalt-ui remove`)')
    const findings: string[] = []
    const file = agentsPath(manifest)
    const agents = readText(ctx.root, file)
    if (agents === null) findings.push(`${file} is missing: run \`basalt-ui sync\``)
    else {
      const scan = scanBlock(agents, file)
      if (scan === 'absent') findings.push(`${file} has no basalt block: run \`basalt-ui sync\``)
      else if ('error' in scan) findings.push(scan.error)
    }
    // `agents` moved the block: the one the default file still holds is stale.
    if (file !== AGENTS_FILE) {
      const old = readText(ctx.root, AGENTS_FILE)
      if (old !== null && scanBlock(old, AGENTS_FILE) !== 'absent') {
        findings.push(
          `${AGENTS_FILE} still holds a basalt block, but \`agents\` places it in ${file}: delete the lines from \`<!-- basalt:begin\` to \`<!-- basalt:end -->\``,
        )
      }
    }
    // Only Claude Code lets a CLAUDE.md shadow AGENTS.md; OpenCode prefers AGENTS.md, Codex never reads it.
    const shadows = harnessesOf(manifest).includes('claude-code')
      ? claudeMdAbove(resolve(ctx.root, dirname(file)))
      : []
    for (const shadow of shadows) {
      findings.push(`${shadow} exists and shadows ${file}; move its content into ${file}`)
    }
    findings.push(...rootLinkFindings(ctx.root, manifest))
    return verdictOf(findings, `${file} carries the block; no CLAUDE.md in or above`)
  },
})

/** The skills an agent enters through; the block names them, the rest load from their own header. */
const ENTRY_SKILLS = ['basalt-design', 'basalt-app', 'basalt-site', 'basalt-landing']

const check7 = (name: string): Check => ({
  id: 7,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const sibling = siblingOf(ctx.root, manifest)
    const units = renderManaged(ctx.pkgRoot, manifest, sibling)
    if (units.length === 0) {
      return pass(
        placesBlock(manifest)
          ? 'no agent layer for profile tokens'
          : 'no agent layer: `harnesses` is empty (`basalt-ui remove`)',
      )
    }
    const findings = units
      .filter((u) => !existsSync(unitPath(ctx.root, sibling?.repoRoot ?? ctx.root, u.path)))
      .map((u) => {
        const where = u.path.startsWith(REPO) ? 'repo root' : 'install root'
        return `${u.path} is missing at the ${where}: run \`basalt-ui sync\``
      })
    const file = agentsPath(manifest)
    const agents = readText(ctx.root, file) ?? ''
    const scan = scanBlock(agents, file)
    const block =
      typeof scan === 'object' && 'start' in scan ? agents.slice(scan.start, scan.end) : ''
    const placed = new Set(
      units.flatMap(
        (u) => /^(?:repo:)?\.(?:claude|agents)\/skills\/([^/]+)\//.exec(u.path)?.[1] ?? [],
      ),
    )
    const entry = ENTRY_SKILLS.map((s) => (sibling === null ? s : siblingName(s, sibling.prefix)))
    for (const skill of entry.filter((s) => placed.has(s))) {
      if (!block.includes(skill)) findings.push(`the AGENTS block does not name the ${skill} skill`)
    }
    return verdictOf(findings, `${units.length} skills, rules and agents placed and named`)
  },
})

export const wiringChecks: Check[] = [
  check4('preset'),
  check5('lint-scan'),
  check6('agents-block'),
  check7('skills-rules'),
]
