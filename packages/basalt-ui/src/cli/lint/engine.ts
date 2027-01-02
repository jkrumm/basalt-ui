/**
 * The three scanners `lint` runs per declared root (guardrails section 8): oxlint with the consumer
 * config, stylelint with `.stylelintrc.basalt.json`, and `checkTokens` with the app's own names. One
 * `Finding` shape comes out, so the verb, the hook and `--stats` never read a tool's raw output.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

import plugin from '../../lint'
import { checkTokens } from '../../lint/check-tokens'
import { tableOf } from '../../lint/factory'
import { LINTABLE } from '../../lint/lintable'
import { holdsReactRules, isManagedRuleId, isTranslated } from '../../lint/preset'
import { presetInput } from '../../lint/rule-table'
import { rootRelative } from '../file-name'
import { readManifest, splitFlags } from '../manifest'
import type { Manifest, Profile } from '../manifest'
import { findManifestAbove } from '../install-root'
import { installAllCommand } from '../package-manager'
import { readPackageJson } from '../source-text'
import { filesUnder, owningRoot, rootsOf, SKIPPED_DIRS } from '../doctor/types'
import { findBin, lintCommand, STYLELINT_IGNORE_ARGS } from '../../lint/bin'
import { dropMisreadDirectives } from '../../lint/rules/structure/waiver-needs-reason'
import { styleReasonLines, UPSTREAM_FIX, UPSTREAM_SUBJECT } from '../../lint/upstream'
import { valueListMessage } from '../../lint/stylelint/rules'
import { ignoreMatcher, PRESET_FILE, presetLoadProblems, SEEDED_FILE } from '../../lint/weakened'
import { SHOT_BOARD, SHOT_METRICS } from '../shot/types'
import { syncSources } from './sources'
import { TEMPLATE_FILE, templateClassFindings } from './template-classes'

export { findBin }

export type Finding = {
  file: string
  line: number
  id: string
  message: string
  /** A rule in its first release (the table's `grace`): printed, never failing a run. */
  warn?: true
}

/** The ids still at `warn`; an app that raises one to `error` gets a finding that fails. */
const WARN_IDS: ReadonlySet<string> = new Set(presetInput(tableOf(plugin)).grace)

export type Project = {
  /** The install root: the directory holding `.basalt/manifest.json` (or the cwd without one). */
  root: string
  manifest: Manifest | null
  /** Declared roots with their profile, relative to `root`. */
  roots: [string, Profile][]
}

export const JS_FILE = /\.[cm]?[jt]sx?$/
export const STYLE_FILE = /\.(?:css|astro|mdx|html)$/
export { LINTABLE }

export const STYLELINT_CONFIG = '.stylelintrc.basalt.json'

/** The install a run belongs to: a manifest here or above, else the directory itself (legacy config). */
export function loadProject(dir: string): Project | { error: string } {
  const root = readManifest(dir) === null ? (findManifestAbove(dir) ?? dir) : dir
  const read = readManifest(root)
  if (read !== null && 'error' in read) return { error: read.error }
  if (read !== null) return { root, manifest: read.manifest, roots: rootsOf(read.manifest) }
  // No manifest: the 2.x `basalt.roots` key, else `src`, scanned as an app.
  const roots = readPackageJson<{ basalt?: { roots?: string[] } }>(root)?.basalt?.roots
  const declared = roots !== undefined && roots.length > 0 ? roots : ['src']
  return {
    root,
    manifest: null,
    roots: declared.map((r): [string, Profile] => [
      r.replace(/^\.\//, '').replace(/\/+$/, ''),
      'app',
    ]),
  }
}

/** Generated token sheets: they carry the names, so no scanner reads them as source. */
function generated(project: Project): Set<string> {
  return new Set(project.manifest?.tokens.map((t) => t.out) ?? [])
}

/** True when `rel` sits in a directory `shot --out` wrote: a shot round's output is not source, so no scan reads it. */
export function inShotOut(root: string, rel: string): boolean {
  const dir = dirname(rel)
  return (
    dir !== '.' && [SHOT_BOARD, SHOT_METRICS].every((name) => existsSync(join(root, dir, name)))
  )
}

/** The files of `files` that git ignores; none outside a repository, or without git. A tracked file is never one. */
function gitIgnored(project: Project, files: readonly string[]): Set<string> {
  if (files.length === 0) return new Set()
  const run = spawnSync('git', ['-C', project.root, 'check-ignore', '-z', '--stdin'], {
    input: files.join('\0'),
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  })
  return new Set(run.status === 0 ? run.stdout.split('\0').filter((f) => f !== '') : [])
}

/** The copy the waiver recount lints, one name per process; a killed run leaves it behind. */
export const recountCopy = (rel: string): string => {
  const ext = extname(rel)
  return join(dirname(rel), `${basename(rel, ext)}.basalt-recount-${process.pid}${ext}`)
}
const RECOUNT_COPY = /\.basalt-recount(?:-\d+)?\.[^./]+$/

/** Every lintable file under the declared roots (shot, git-ignored and `doctor`'s seeded files excepted), relative to the install root, sorted. */
export function rootFiles(project: Project): string[] {
  const skip = generated(project)
  const seen = new Set<string>()
  for (const [root] of project.roots) {
    for (const file of filesUnder(project.root, root, LINTABLE)) {
      if (!skip.has(file) && !RECOUNT_COPY.test(file) && !inShotOut(project.root, file)) {
        seen.add(file)
      }
    }
  }
  const ignored = gitIgnored(project, [...seen])
  return [...seen].filter((f) => !ignored.has(f) && basename(f) !== SEEDED_FILE).toSorted()
}

/** True when `rel` (install-relative) sits under a declared root. */
export function inRoots(project: Project, rel: string): boolean {
  return project.roots.some(([r]) => r === '.' || rel === r || rel.startsWith(`${r}/`))
}

/** The profile of the declared root that holds `rel`; `tokens` roots run no oxlint. */
function profileOf(project: Project, rel: string): Profile {
  const owner = owningRoot(
    project.roots.map(([r]) => r),
    rel,
  )
  return project.roots.find(([r]) => r === owner)?.[1] ?? 'app'
}

type Run = { status: number | null; stdout: string; stderr: string }

/** Argument bytes per spawn, the flags included: well under the OS limit, so a scan starts its linter once per ~128 KiB of paths. */
export const ARG_BYTES = 128 * 1024

/** `items` in order, in batches whose argument bytes with `fixed` stay under `ARG_BYTES`; one item over the limit still gets a batch of its own. */
export function batches(items: readonly string[], fixed: readonly string[]): string[][] {
  const base = fixed.reduce((sum, arg) => sum + Buffer.byteLength(arg) + 1, 0)
  const out: { list: string[]; bytes: number }[] = []
  for (const item of items) {
    const size = Buffer.byteLength(item) + 1
    const last = out.at(-1)
    if (last !== undefined && last.bytes + size <= ARG_BYTES) {
      last.list.push(item)
      last.bytes += size
    } else out.push({ list: [item], bytes: base + size })
  }
  return out.map((batch) => batch.list)
}

function spawn(bin: string, args: string[], cwd: string): Run {
  const run = spawnSync(bin, args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (run.error !== undefined) throw new Error(`${bin} could not run: ${run.error.message}`)
  return { status: run.status, stdout: run.stdout, stderr: run.stderr }
}

const posix = (path: string): string => path.replaceAll('\\', '/')

/** oxlint reports `basalt(color-literal)`; the dialect everywhere else is `basalt/color-literal`. */
function normalizeId(code: string | undefined): string {
  if (code === undefined) return 'oxlint/unused-directive'
  const paren = /^([\w@-]+)\(([\w-]+)\)$/.exec(code)
  const id = paren === null ? code : `${paren[1]}/${paren[2]}`
  // oxlint reports the hooks rule under `react-hooks`; the preset and its waivers say `react`.
  return id === 'react-hooks/rules-of-hooks' ? 'react/rules-of-hooks' : id
}

type OxlintDiagnostic = {
  message?: string
  code?: string
  severity?: string
  help?: string
  filename?: string
  labels?: { span?: { line?: number } }[]
}

/**
 * The linter (`bun lint`, or oxlint before Bun 1.5) over `files` (or directories) from the install root; errors, managed ids and dead directives.
 * `config` runs one config file in place of the install's (the seam counter's own plugin).
 */
export function runOxlint(
  project: Project,
  targets: readonly string[],
  config?: string,
): Finding[] {
  if (targets.length === 0) return []
  const lint = lintCommand(project)
  if (lint === null)
    throw new Error(`oxlint does not resolve from here: run \`${installAllCommand(project.root)}\``)
  const ignore = existsSync(resolve(project.root, '.oxlintignore'))
    ? ['--ignore-path', '.oxlintignore']
    : []
  const flags =
    config === undefined
      ? [...lint.args, '--format', 'json', '--report-unused-disable-directives', ...ignore]
      : [...lint.args, '--format', 'json', '-c', config, ...ignore]
  const diagnostics = batches(targets, flags).flatMap((batch) => {
    const run = spawn(lint.bin, [...flags, ...batch], project.root)
    try {
      return (JSON.parse(run.stdout) as { diagnostics?: OxlintDiagnostic[] }).diagnostics ?? []
    } catch {
      // Only without JSON: a finding's own message may quote these words.
      if (/No files found/.test(`${run.stdout}${run.stderr}`)) return []
      const tool = lint.tool === 'bun' ? 'bun lint' : 'oxlint'
      throw new Error(`${tool} printed no JSON: ${(run.stderr || run.stdout).trim().slice(0, 200)}`)
    }
  })
  const react = holdsReactRules(project.manifest)
  const translated = isTranslated(project.manifest)
  const findings = diagnostics.flatMap((d) => {
    const id = normalizeId(d.code)
    const managed = isManagedRuleId(id, react, translated)
    if (d.severity !== 'error' && !managed && d.code !== undefined) return []
    const help = d.help === undefined ? '' : ` ${d.help}`
    return [
      {
        file: rootRelative(project.root, d.filename ?? ''),
        line: d.labels?.[0]?.span?.line ?? 1,
        id,
        message: `${d.message ?? ''}${help}`.trim(),
        ...(d.severity === 'warning' && WARN_IDS.has(id) ? { warn: true as const } : {}),
      },
    ]
  })
  return dropMisreadDirectives(findings)
}

type StylelintResult = {
  source: string
  warnings: { line: number; rule: string; text: string }[]
  parseErrors?: { line?: number; text: string }[]
}

/**
 * The value list's one message carries every property group's clause; its report keeps only its
 * own. The allowed-list rule prints the same `Disallowed` head, so the rule picks, not the text.
 */
const narrowed = (rule: string, text: string): string =>
  rule === 'declaration-property-value-disallowed-list' ? valueListMessage(text) : text

/** stylelint with the generated preset over `files`; its JSON arrives on stderr (stdout in some builds). */
export function runStylelint(project: Project, files: readonly string[]): Finding[] {
  if (files.length === 0 || !existsSync(resolve(project.root, STYLELINT_CONFIG))) return []
  const bin = findBin(project, 'stylelint')
  if (bin === null)
    throw new Error(
      `stylelint does not resolve from here: run \`${installAllCommand(project.root)}\``,
    )
  const flags = ['--config', STYLELINT_CONFIG, ...STYLELINT_IGNORE_ARGS, '--formatter', 'json']
  const results = batches(files, flags).flatMap((batch): StylelintResult[] => {
    const run = spawn(bin, [...flags, ...batch], project.root)
    const text = run.stdout.trim() === '' ? run.stderr : run.stdout
    if (text.trim() === '') return []
    try {
      return JSON.parse(text) as StylelintResult[]
    } catch {
      throw new Error(`stylelint printed no JSON: ${text.trim().slice(0, 200)}`)
    }
  })
  return results.flatMap((r) => [
    ...r.warnings.map((w) => ({
      file: posix(relative(project.root, r.source)),
      line: w.line,
      id: `stylelint/${w.rule}`,
      message: narrowed(w.rule, w.text.replace(new RegExp(`\\s*\\(${w.rule}\\)$`), '')),
    })),
    ...(r.parseErrors ?? []).map((e) => ({
      file: posix(relative(project.root, r.source)),
      line: e.line ?? 1,
      id: 'stylelint/parse-error',
      message: e.text,
    })),
  ])
}

/** The `--basalt-*` names the app's own `--extra` outputs define, read from the generated sheets. */
export function extraNames(project: Project): string[] {
  const names = new Set<string>()
  for (const row of project.manifest?.tokens ?? []) {
    if (!splitFlags(row.flags).includes('--extra')) continue
    try {
      const css = readFileSync(resolve(project.root, row.out), 'utf8')
      for (const [name] of css.matchAll(/--basalt-[a-z0-9]+(?:-[a-z0-9]+)*/gi)) names.add(name)
    } catch {
      // a missing sheet defines nothing; `doctor` check 10 reports it
    }
  }
  return [...names]
}

/** `checkTokens` over every lintable file, as findings. */
export function runCheckTokens(project: Project, files: readonly string[]): Finding[] {
  const scoped = files.filter((f) => LINTABLE.test(f))
  if (scoped.length === 0) return []
  const result = checkTokens({
    files: scoped.map((f) => resolve(project.root, f)),
    extraNames: extraNames(project),
  })
  return result.findings.map((f) => ({
    file: posix(relative(project.root, f.file)),
    line: f.line,
    id: 'basalt/unknown-token',
    message: `${f.name} is not a token.${f.nearest === undefined ? '' : ` Did you mean ${f.nearest}?`} Use a name from basalt-ui/tokens, or declare it in the --extra file.`,
  }))
}

type PresetFile = {
  rules?: Record<string, unknown>
  overrides?: { files?: string[]; rules?: Record<string, unknown> }[]
}

/**
 * The basalt rule ids a generated preset (`.oxlintrc.basalt.json`) turns on for `file`
 * (install-relative): its top-level rules, then each override that names the file, in order, the way
 * oxlint lays them. A scoped preset holds the rules in its root overrides, so the top level alone is empty.
 */
function enabledIds(preset: PresetFile, file: string): Set<string> {
  const levels = new Map<string, unknown>(Object.entries(preset.rules ?? {}))
  for (const block of preset.overrides ?? []) {
    if (!(block.files ?? []).some((glob) => ignoreMatcher(glob)(file))) continue
    for (const [id, level] of Object.entries(block.rules ?? {})) levels.set(id, level)
  }
  return new Set(
    [...levels]
      .filter(
        ([id, level]) =>
          id.startsWith('basalt/') && (Array.isArray(level) ? level[0] : level) !== 'off',
      )
      .map(([id]) => id.slice('basalt/'.length)),
  )
}

/** Why oxlint would run none of the preset's rules over `files`; empty when no file goes to oxlint. */
export function presetProblems(project: Project, files: readonly string[]): string[] {
  return files.some((f) => JS_FILE.test(f) && profileOf(project, f) !== 'tokens')
    ? presetLoadProblems(project.root)
    : []
}

/** The class rules over the `.astro`, `.mdx` and `.html` templates oxlint cannot parse. */
export function runTemplateClasses(project: Project, files: readonly string[]): Finding[] {
  const templates = files.filter((f) => TEMPLATE_FILE.test(f) && profileOf(project, f) !== 'tokens')
  if (templates.length === 0) return []
  const path = resolve(project.root, PRESET_FILE)
  const preset: PresetFile = existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as PresetFile)
    : {}
  return templates.flatMap((file) => {
    const text = readFileSync(resolve(project.root, file), 'utf8')
    return templateClassFindings(text, enabledIds(preset, file)).map((f) => ({
      file: posix(file),
      ...f,
      ...(WARN_IDS.has(f.id) ? { warn: true as const } : {}),
    }))
  })
}

/** The stylelint waivers that blame basalt-ui and name no Issue, as `basalt/waiver-needs-reason`. */
function runStyleReasons(project: Project, files: readonly string[]): Finding[] {
  return files.flatMap((file) =>
    styleReasonLines(readFileSync(resolve(project.root, file), 'utf8')).map((line) => ({
      file: posix(file),
      line,
      id: 'basalt/waiver-needs-reason',
      message: `${UPSTREAM_SUBJECT}. ${UPSTREAM_FIX}.`,
    })),
  )
}

/**
 * The scanners over install-relative `files`; oxlint and the template scan skip a root declared at `tokens`.
 * `oxlint: false` is for a caller whose own lint runs oxlint with the preset over the same files.
 */
export function scan(
  project: Project,
  files: readonly string[],
  { oxlint = true }: { oxlint?: boolean } = {},
): Finding[] {
  const js = oxlint
    ? files.filter((f) => JS_FILE.test(f) && profileOf(project, f) !== 'tokens')
    : []
  syncSources(project)
  return [
    ...runOxlint(project, js),
    ...runTemplateClasses(project, files),
    ...runStylelint(
      project,
      files.filter((f) => STYLE_FILE.test(f)),
    ),
    ...runStyleReasons(
      project,
      files.filter((f) => STYLE_FILE.test(f)),
    ),
    ...runCheckTokens(project, files),
  ].toSorted((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
}

/** Every condition of `isScanned` but git's, which answers for many files in one call. */
function isSource(project: Project, rel: string): boolean {
  return (
    LINTABLE.test(rel) &&
    inRoots(project, rel) &&
    !rel.split('/').some((segment) => SKIPPED_DIRS.has(segment)) &&
    !generated(project).has(rel) &&
    !RECOUNT_COPY.test(rel) &&
    !inShotOut(project.root, rel)
  )
}

/** A lintable file under a declared root that is not vendored, managed, a generated token sheet, shot output or git-ignored. */
export function isScanned(project: Project, rel: string): boolean {
  return isSource(project, rel) && !gitIgnored(project, [rel]).has(rel)
}

const git = (project: Project, args: string[]): Run | null => {
  try {
    return spawn('git', ['-C', project.root, ...args], project.root)
  } catch {
    return null
  }
}

/** Files changed against HEAD (or the index and tree when there is no commit) plus untracked ones. */
export function changedFiles(project: Project): string[] {
  const names = (args: string[]): string[] | null => {
    const run = git(project, args)
    return run === null || run.status !== 0 ? null : run.stdout.split('\0').filter((l) => l !== '')
  }
  // No commit yet: the tree and the index stand in for HEAD. Git failing outright is an error,
  // never an empty list: a check that cannot see what changed must not read as clean.
  // `-z`: without it git quotes a non-ASCII name, which then matches no file.
  const untracked = names(['ls-files', '-z', '--others', '--exclude-standard'])
  const unstaged = names(['diff', '-z', '--name-only', '--relative'])
  const tracked =
    names(['diff', '-z', '--name-only', '--relative', 'HEAD']) ??
    (unstaged === null
      ? null
      : [...unstaged, ...(names(['diff', '-z', '--name-only', '--relative', '--cached']) ?? [])])
  if (untracked === null || tracked === null) {
    throw new Error(
      'git could not list the changed files (not a repository, or git failed): run lint without --changed',
    )
  }
  const changed = [...new Set([...tracked, ...untracked])].filter(
    (f) => isSource(project, f) && existsSync(resolve(project.root, f)),
  )
  const ignored = gitIgnored(project, changed)
  return changed.filter((f) => !ignored.has(f) && basename(f) !== SEEDED_FILE).toSorted()
}

/** Git's default remote branch, else `origin/main` or `origin/master`, else `HEAD`: the ratchet never reads nothing. */
export function defaultBaseRef(project: Project): string {
  const head = git(project, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD'])
  if (head?.status === 0 && head.stdout.trim() !== '') return head.stdout.trim()
  for (const ref of ['origin/main', 'origin/master']) {
    if (git(project, ['rev-parse', '--verify', '--quiet', ref])?.status === 0) return ref
  }
  return 'HEAD'
}
