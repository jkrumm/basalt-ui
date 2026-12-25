/**
 * `lint [--file p | --changed | --stats [--rename old=new] | --baseline] [--agent] [--no-oxlint] [--hook <event>]`
 * (docs/v3/concepts/skills-agent-layer.md 4.1): oxlint, stylelint and `checkTokens` over the declared
 * roots, less the adoption baseline (`./baseline`), then the eject ceiling of `.basalt/budget.json`; `--stats` also writes the record (`./record`) and lowers the baseline. Plain output exits 1 on a finding; `--agent` is
 * terse and exits 2 so a hook blocks; `--hook` reads the event JSON on stdin, is called only by the
 * managed shim and is exempt from the unknown-flag exit 1, because a hook that exits 1 reads as a pass.
 */
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'

import { BUDGET_PATH, countedFigure, RAISE_COMMAND, readBudget } from '../budget'
import { noteRelocation, resolveProjectDir } from '../project'
import { installAllCommand } from '../package-manager'
import {
  applyBaseline,
  BASELINE_PATH,
  baselineSize,
  countFindings,
  lowerBaseline,
  readBaseline,
  renameBaseline,
  writeBaseline,
} from './baseline'
import type { Baseline, Rename } from './baseline'
import { changedFiles, inRoots, loadProject, presetProblems, rootFiles, scan } from './engine'
import type { Finding, Project } from './engine'
import { capFindings, findingLine, HOOK_EVENTS, runHookEvent } from './hook'
import type { HookEventName, HookInput } from './hook'
import { RECORD_PATH, writeRecord } from './record'
import { countEjects, countSource, formatStats, tally } from './stats'
import type { Counts, SourceCount, Stats } from './stats'

export const LINT_OPTIONS = {
  file: { type: 'string', multiple: true },
  agent: { type: 'boolean' },
  changed: { type: 'boolean' },
  stats: { type: 'boolean' },
  baseline: { type: 'boolean' },
  rename: { type: 'string', multiple: true },
  hook: { type: 'string' },
  'no-oxlint': { type: 'boolean' },
} as const

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

/** True when argv asks for hook mode, in either spelling. */
export const isHookCall = (flags: readonly string[]): boolean =>
  flags.some((f) => f === '--hook' || f.startsWith('--hook='))

/** The hook entry: every failure is exit 2 with a line naming the fix, never a pass. */
function lintHook(flags: readonly string[], cwd: string): number {
  const fix = `Run ${installAllCommand(cwd)}, then basalt-ui doctor.`
  const fail = (why: string): number => (console.error(`basalt hook: ${why}. ${fix}`), 2)
  let event: string | undefined
  try {
    event = parseArgs({ args: [...flags], options: LINT_OPTIONS, strict: true }).values.hook
  } catch (error) {
    return fail((error as Error).message.replace(/\.$/, ''))
  }
  if (event === undefined || !(HOOK_EVENTS as readonly string[]).includes(event)) {
    return fail(`unknown event "${event ?? ''}" (expected ${HOOK_EVENTS.join(', ')})`)
  }
  try {
    const input = JSON.parse(readFileSync(0, 'utf8')) as HookInput
    const project = loadProject(resolveProjectDir(cwd).dir)
    if ('error' in project) return fail(project.error)
    return runHookEvent(event as HookEventName, project, input)
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error))
  }
}

/** The install-relative path of a `--file` argument, or why it is not a scannable file. */
function fileArg(project: Project, cwd: string, file: string): { rel: string } | { error: string } {
  const rel = relative(project.root, isAbsolute(file) ? file : resolve(cwd, file)).replaceAll(
    '\\',
    '/',
  )
  return rel.startsWith('..') || !inRoots(project, rel)
    ? {
        error: `${file} is not under a declared root (${project.roots.map(([r]) => r).join(', ')})`,
      }
    : { rel }
}

/** The figures of a full scan, over every file. */
function countAll(
  project: Project,
  files: readonly string[],
  findings: readonly Finding[],
): { stats: Stats; source: SourceCount } {
  const source = countSource(project, files)
  const counts: Counts = {
    waivers: source.waivers.length,
    seams: source.seams.length,
    ejects: countEjects(project),
  }
  const stats = {
    scanned: files.length,
    findings: [...findings],
    counts,
    perFinding: tally(findings, (f) => f.id),
    perWaiver: tally(source.waivers, (w) => w.rule),
    perSeam: tally(source.seams, (s) => s.kind),
  }
  return { stats, source }
}

/** The pairs of `--rename old=new`, as install-relative paths. */
function renameArgs(
  project: Project,
  cwd: string,
  args: readonly string[],
): { renames: Rename[] } | { error: string } {
  const rel = (file: string): string =>
    relative(project.root, isAbsolute(file) ? file : resolve(cwd, file)).replaceAll('\\', '/')
  const renames: Rename[] = []
  for (const arg of args) {
    const [from, to, ...rest] = arg.split('=')
    if (!from || !to || rest.length > 0) return { error: `--rename wants old=new, got "${arg}"` }
    renames.push({ from: rel(from), to: rel(to) })
  }
  return { renames }
}

/** `--baseline`: records what a full scan finds, once; what it cannot hold is still reported. */
function writeFirstBaseline(project: Project, findings: readonly Finding[]): number {
  const counts = countFindings(findings)
  const { reported } = applyBaseline(findings, counts)
  if (reported.length > 0) {
    console.log(reported.map(findingLine).join('\n'))
  }
  const size = baselineSize(counts)
  if (size === 0) console.log(`nothing to baseline; ${BASELINE_PATH} not written`)
  else {
    writeBaseline(project.root, counts)
    console.log(
      `${BASELINE_PATH}: ${plural(size, 'finding')} in ${plural(Object.keys(counts).length, 'file')} baselined; commit it`,
    )
  }
  return reported.length > 0 ? 1 : 0
}

export function lint(flags: readonly string[], invocationCwd: string): number {
  if (isHookCall(flags)) return lintHook(flags, invocationCwd)
  const fail = (why: string): number => (console.error(`✖ basalt-ui lint: ${why}`), 1)
  const { values } = parseArgs({ args: [...flags], options: LINT_OPTIONS, strict: true })
  const files = values.file ?? []
  const wantsStats = values.stats === true
  if (wantsStats && (files.length > 0 || values.changed === true)) {
    return fail('--stats counts the whole install; drop --file and --changed')
  }
  if (files.length > 0 && values.changed === true)
    return fail('--file and --changed are alternatives')
  const renameFlags = values.rename ?? []
  if (renameFlags.length > 0 && !wantsStats) {
    return fail(
      '--rename moves counts while --stats lowers them: run `lint --stats --rename old=new`',
    )
  }
  const wantsBaseline = values.baseline === true
  if (
    wantsBaseline &&
    (files.length > 0 || values.changed === true || wantsStats || values.agent === true)
  ) {
    return fail('--baseline counts the whole install; drop every other flag')
  }

  const oxlint = values['no-oxlint'] !== true
  if (!oxlint && (wantsStats || wantsBaseline)) {
    return fail('--stats and --baseline count the oxlint findings too; drop --no-oxlint')
  }

  const resolved = resolveProjectDir(invocationCwd)
  noteRelocation('lint', resolved)
  const project = loadProject(resolved.dir)
  if ('error' in project) return fail(project.error)
  let baseline: Baseline | null
  try {
    baseline = readBaseline(project.root)
  } catch (error) {
    return fail((error as Error).message)
  }
  if (renameFlags.length > 0) {
    if (baseline === null) return fail(`--rename needs ${BASELINE_PATH}; there is none to move`)
    const pairs = renameArgs(project, resolved.dir, renameFlags)
    if ('error' in pairs) return fail(pairs.error)
    const moved = renameBaseline(baseline, pairs.renames, {
      exists: (file) => existsSync(resolve(project.root, file)),
    })
    if ('error' in moved) return fail(moved.error)
    baseline = moved.baseline
  }
  if (wantsBaseline) {
    if (project.manifest === null) return fail('--baseline needs an install: run `basalt-ui init`')
    if (baseline !== null) {
      return fail(
        `${BASELINE_PATH} exists and only goes down (\`basalt-ui lint --stats\`); fix new findings at their source`,
      )
    }
  }

  const partial = files.length > 0 || values.changed === true
  let targets: string[]
  if (files.length > 0) {
    const args = files.map((f) => fileArg(project, resolved.dir, f))
    const bad = args.find((a) => 'error' in a)
    if (bad !== undefined && 'error' in bad) return fail(bad.error)
    targets = args.flatMap((a) => ('rel' in a ? [a.rel] : []))
  } else {
    try {
      targets = values.changed === true ? changedFiles(project) : rootFiles(project)
    } catch (error) {
      return fail((error as Error).message)
    }
  }
  const agent = values.agent === true
  const say = agent ? console.error : console.log
  if (!agent)
    say(`scanned ${plural(targets.length, 'file')} in ${project.roots.map(([r]) => r).join(', ')}`)
  if (targets.length === 0 && values.changed !== true) {
    return fail(
      `scanned 0 files: declare the source roots (\`roots\` in .basalt/manifest.json, or "basalt": { "roots": [...] } in package.json) and check they hold code`,
    )
  }

  // A config that does not load the preset runs none of its rules: that is no clean run.
  const unloaded = project.manifest === null ? [] : presetProblems(project, targets)
  if (unloaded.length > 0) return fail(unloaded.join('; '))

  let scanned: Finding[]
  try {
    scanned = scan(project, targets, { oxlint })
  } catch (error) {
    return fail(`${(error as Error).message}`)
  }
  // A warn-level finding is printed, never counted, baselined or failing.
  const warnings = scanned.filter((f) => f.warn)
  scanned = scanned.filter((f) => !f.warn)
  if (warnings.length > 0 && !agent) {
    say(warnings.map((f) => `warning ${findingLine(f)}`).join('\n'))
    say(
      `${plural(warnings.length, 'warning')}: not failing yet, a later release may make them errors`,
    )
  }
  if (wantsBaseline) return writeFirstBaseline(project, scanned)
  const { reported: findings, held } = applyBaseline(scanned, baseline)
  if (findings.length > 0) say(agent ? capFindings(findings) : findings.map(findingLine).join('\n'))
  if (held > 0 && !agent) say(`${plural(held, 'finding')} held by ${BASELINE_PATH}`)

  const code = findings.length > 0 ? (agent ? 2 : 1) : 0
  if (partial) return code

  // A full scan also answers to the eject ceiling; an install with no manifest has no ledger to read.
  const budget = project.manifest === null ? null : readBudget(project.root)
  const ceiling = budget !== null && 'budget' in budget ? budget.budget.ejects : undefined
  let ejects: number
  if (wantsStats) {
    const { stats, source } = countAll(project, targets, findings)
    for (const line of formatStats(stats, ceiling)) say(line)
    if (project.manifest !== null) {
      say(
        `${RECORD_PATH}: ${writeRecord(project.root, source) ? 'written; commit it' : 'unchanged'}`,
      )
    }
    if (baseline !== null) {
      const lowered = writeBaseline(project.root, lowerBaseline(baseline, scanned))
      say(`${BASELINE_PATH}: ${lowered ? 'lowered; commit it' : 'unchanged'}`)
    }
    ejects = stats.counts.ejects
  } else ejects = countEjects(project)
  if (budget !== null && 'error' in budget) return fail(budget.error)
  if (ceiling !== undefined && ejects > ceiling) {
    say(
      `${countedFigure('ejects', ejects)} above the ceiling ${ceiling} in ${BUDGET_PATH}; remove ejects, or raise it with ${RAISE_COMMAND}`,
    )
    return 1
  }
  if (wantsStats) return 0
  // Without the oxlint pass its baselined findings are not found, so slack cannot be counted.
  if (baseline !== null && oxlint) {
    const slack = baselineSize(baseline) - baselineSize(lowerBaseline(baseline, scanned))
    if (slack > 0) {
      say(
        `${BASELINE_PATH} holds ${plural(slack, 'finding')} more than is left; run \`basalt-ui lint --stats\` and commit it`,
      )
      return agent ? 2 : 1
    }
  }
  if (code === 0 && !agent)
    say(
      `✓ basalt-ui lint: no ${warnings.length > 0 ? 'errors' : 'findings'} in ${plural(targets.length, 'file')}.`,
    )
  return code
}
