/**
 * What `lint --stats`, `sync --check` and `doctor` count, the one counter (guardrails section 9):
 * reasoned waivers (the `oxlint-` and `eslint-` spellings both), every seam use (`./seams`) and the
 * ejects. A directive counts once per rule it names, one that names none as `*`; a file-level one
 * in a `deepRender` file records how many findings the directive suppresses: oxlint 1.93 has no
 * switch to ignore inline directives, so the directive is blanked in a sibling copy and the copy is re-linted.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, extname, basename, join, resolve } from 'node:path'

import { holdsReactRules, isManagedRuleId, isTranslated } from '../../lint/preset'
import { countRows, rowsOfRoot } from '../eject/ledger'
import { JS_FILE, runOxlint, STYLE_FILE } from './engine'
import type { Finding, Project } from './engine'
import { countSeams } from './seams'
import { TEMPLATE_FILE, templateWaivers } from './template-classes'
import type { SeamUse } from './seams'

const DIRECTIVE =
  /(?:\/\/|\/\*)\s*(oxlint|eslint|stylelint)-disable(-next-line|-line)?(?=\s)([^\n]*)/g

/** A generated file by name, as the lint presets read it (`routeTree.gen.ts`). */
const GENERATED = /\.gen\.[^/]+$/

export type Counts = { waivers: number; seams: number; ejects: number }
export type Tally = Record<string, number>

/** One waived rule on one directive. `held` is set for a file-level `deepRender` one. */
export type Waiver = { rule: string; file: string; reason: string; held?: number }

export type SourceCount = { waivers: Waiver[]; seams: SeamUse[] }

export type Stats = {
  scanned: number
  findings: Finding[]
  counts: Counts
  /** Per rule id: findings and reasoned waivers; per seam kind: uses. */
  perFinding: Tally
  perWaiver: Tally
  perSeam: Tally
}

/** The ids a directive names: the text before the `--` reason or the comment close. */
function directiveIds(tail: string): string[] {
  const head = tail.split('--')[0]?.split('*/')[0] ?? ''
  return head.split(/[\s,]+/).filter((id) => id !== '')
}

/** The words after `--`, on one line. */
function directiveReason(tail: string): string {
  const closed = tail.split(/\*\/|-->/)[0] ?? ''
  const at = closed.indexOf('--')
  return at === -1
    ? ''
    : closed
        .slice(at + 2)
        .replace(/\s*\}?\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim()
}

type Directive = {
  tool: string
  kind: string
  ids: string[]
  reason: string
  text: string
  at: number
}

function directivesOf(text: string): Directive[] {
  return [...text.matchAll(DIRECTIVE)].map((m) => ({
    tool: m[1] ?? '',
    kind: m[2] ?? '',
    ids: directiveIds(m[3] ?? ''),
    reason: directiveReason(m[3] ?? ''),
    text: m[0],
    at: m.index,
  }))
}

/** Findings of `ids` in a copy of `rel` with `blank` spaced out: what the directive was holding back. */
function suppressedBy(project: Project, rel: string, text: string, blank: Directive): number {
  const start = blank.at
  const closeAt = text.indexOf('*/', start)
  const spanEnd = closeAt === -1 ? start + blank.text.length : closeAt + 2
  // Spaces keep every offset and line, so the re-lint reports the same positions.
  const copy = `${text.slice(0, start)}${text.slice(start, spanEnd).replace(/[^\n]/g, ' ')}${text.slice(spanEnd)}`
  const sibling = join(dirname(rel), `${basename(rel, extname(rel))}.basalt-recount${extname(rel)}`)
  const abs = resolve(project.root, sibling)
  if (existsSync(abs)) return 0
  try {
    writeFileSync(abs, copy, 'utf8')
    return runOxlint(project, [sibling]).filter((f) => blank.ids.includes(f.id)).length
  } finally {
    rmSync(abs, { force: true })
  }
}

/** oxlint honours the `eslint-disable` spelling, so it is a waiver like its own. */
const toolOf = (d: Directive): string => (d.tool === 'eslint' ? 'oxlint' : d.tool)

/**
 * The directives of one file that some engine honours: oxlint in scripts, stylelint in styles, and
 * both in a template, whose next-line waivers the class scanner reads (`templateWaivers`).
 */
function honouredIn(rel: string, text: string): Directive[] {
  if (JS_FILE.test(rel)) return directivesOf(text).filter((d) => toolOf(d) === 'oxlint')
  if (!TEMPLATE_FILE.test(rel)) {
    return STYLE_FILE.test(rel) ? directivesOf(text).filter((d) => d.tool === 'stylelint') : []
  }
  const scanned = templateWaivers(text).map(({ ids, reason }): Directive => ({
    tool: 'oxlint',
    kind: '-next-line',
    text: '',
    at: 0,
    ids,
    reason,
  }))
  const rest = directivesOf(text).filter((d) => !(d.tool === 'oxlint' && d.kind === '-next-line'))
  return [...rest, ...scanned]
}

/** The waived rules of one file's directives. */
function waiversOf(
  project: Project,
  rel: string,
  { deepRender, react, translated }: { deepRender: boolean; react: boolean; translated: boolean },
): Waiver[] {
  if (!JS_FILE.test(rel) && !STYLE_FILE.test(rel)) return []
  const text = readFileSync(resolve(project.root, rel), 'utf8')
  return honouredIn(rel, text).flatMap((d) => {
    const tool = toolOf(d)
    // A directive that names no rule silences them all; a generator's header is nobody's waiver.
    const every = GENERATED.test(rel) ? [] : ['*']
    const ids =
      d.ids.length === 0
        ? every
        : d.ids.filter((id) => tool === 'stylelint' || isManagedRuleId(id, react, translated))
    if (ids.length === 0) return []
    const fileLevel = tool === 'oxlint' && d.kind === '' && deepRender && d.ids.length > 0
    const held = fileLevel ? suppressedBy(project, rel, text, { ...d, ids }) : undefined
    return ids.map((rule) => ({
      rule,
      file: rel,
      reason: d.reason,
      // The whole directive's findings, on each of its lines.
      ...(held === undefined ? {} : { held }),
    }))
  })
}

/** Every waiver and seam use over `files`. */
export function countSource(project: Project, files: readonly string[]): SourceCount {
  const deepRender = new Set(project.manifest?.deepRender ?? [])
  const react = holdsReactRules(project.manifest)
  const translated = isTranslated(project.manifest)
  return {
    waivers: files.flatMap((rel) =>
      waiversOf(project, rel, { deepRender: deepRender.has(rel), react, translated }),
    ),
    seams: countSeams(project, files),
  }
}

/** The largest per-root eject count: the ceiling is per root, like `doctor` check 11. */
export function countEjects(project: Project): number {
  const { manifest } = project
  if (manifest === null) return 0
  return Math.max(
    0,
    ...project.roots.map(([root]) => countRows(rowsOfRoot(manifest, root).rows).ejects),
  )
}

export function tally<T>(items: readonly T[], key: (item: T) => string): Tally {
  const out: Tally = {}
  for (const item of items) out[key(item)] = (out[key(item)] ?? 0) + 1
  return out
}

const list = (counts: Tally): string =>
  Object.entries(counts)
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([id, n]) => `${id} ${n}`)
    .join(', ')

/** The `--stats` report: one line per figure; `ejects` alone has a ceiling. */
export function formatStats(stats: Stats, ejectCeiling: number | undefined): string[] {
  const detail = (counts: Tally): string =>
    Object.keys(counts).length === 0 ? '' : ` (${list(counts)})`
  return [
    `findings: ${stats.findings.length}${detail(stats.perFinding)}`,
    `waivers: ${stats.counts.waivers}${detail(stats.perWaiver)}`,
    `seams: ${stats.counts.seams}${detail(stats.perSeam)}`,
    `ejects: ${stats.counts.ejects}${ejectCeiling === undefined ? '' : ` of ${ejectCeiling}`}`,
  ]
}
