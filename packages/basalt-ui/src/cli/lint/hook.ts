/**
 * `lint --hook <post-edit|stop|pre-edit>`: what the managed shim runs (skills-agent-layer 4.2,
 * guardrails section 8). The event JSON arrives on stdin; the answer is the exit code. Exit 2 blocks
 * and its stderr reaches the model: a finding list for `post-edit` and `stop`, a denial for
 * `pre-edit`. `post-edit` holds the findings an unfinished multi-edit change produces to `stop`,
 * which lints the final state (HELD_TO_STOP). A thrown error here is caught by the caller and exits 2
 * too; a manifest the shim cannot read, a bin that cannot start or one that exits otherwise lets it
 * allow the edit with one line.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'

import { holdsReactRules, isTranslated, managedSettings } from '../../lint/preset'
import { weakeningDenial } from '../../lint/weakening-edit'
import { BUDGET_PATH, LOWER_COMMAND, RAISE_COMMAND } from '../budget'
import { CLI_OWNED_KEYS, MANIFEST_PATH, parseManifest } from '../manifest'
import { OXLINT_PRESET_FILE, STYLELINT_PRESET_FILE } from '../presets'
import { parseJsonc } from '../source-text'
import { changedFiles, isScanned, scan } from './engine'
import type { Finding, Project } from './engine'
import { applyBaseline, BASELINE_PATH, readBaseline } from './baseline'
import { RECORD_COMMAND, RECORD_PATH } from './record'
import { HOOK_ADAPTERS, HOOK_TARGETS, MANAGED_DIRS, harnessesOf } from '../harness'
import { SHIM } from './settings'

export const HOOK_EVENTS = ['post-edit', 'stop', 'pre-edit'] as const
export type HookEventName = (typeof HOOK_EVENTS)[number]

/**
 * The fields of the event this verb reads: Claude Code's edit tools name `file_path`; Codex's
 * apply_patch carries the patch in `command`, whose file headers name the files it touches.
 */
export type HookInput = {
  cwd?: unknown
  session_id?: unknown
  stop_hook_active?: unknown
  tool_input?: {
    file_path?: unknown
    content?: unknown
    old_string?: unknown
    new_string?: unknown
    command?: unknown
  } & {
    replace_all?: unknown
    edits?: unknown
  }
}

/** What reaches the model: at most this many finding lines and characters. */
const MAX_LINES = 10
const MAX_CHARS = 2000

/**
 * Findings an unfinished multi-edit change produces, and the edit after it usually settles: an
 * import not used yet, a binding not read yet, a name whose import is still to come. `post-edit`
 * holds these to `stop`, which lints the final state; every other finding blocks where it is found.
 */
export const HELD_TO_STOP: ReadonlySet<string> = new Set([
  'eslint/no-unused-vars',
  'eslint/no-undef',
  'react/jsx-no-undef',
])

/** True where a stop event runs: OpenCode's plugin has none, so nothing may be held there. */
const hasStopEvent = (project: Project): boolean =>
  project.manifest === null || harnessesOf(project.manifest).some((h) => h !== 'opencode')

const posix = (path: string): string => path.replaceAll('\\', '/')

export function findingLine(f: Finding): string {
  return `${f.file}:${f.line} ${f.id}: ${f.message}`
}

/** The capped finding text: ten lines, 2,000 characters, and a count of what was left out. */
export function capFindings(findings: readonly Finding[]): string {
  const lines = findings.map(findingLine)
  const more =
    lines.length > MAX_LINES ? `\n…and ${lines.length - MAX_LINES} more; run basalt-ui lint.` : ''
  return `${lines.slice(0, MAX_LINES).join('\n')}${more}`.slice(0, MAX_CHARS)
}

function report(findings: readonly Finding[]): number {
  if (findings.length === 0) return 0
  console.error(capFindings(findings))
  return 2
}

/** The path with symlinks resolved (macOS temp dirs are one); a file not written yet resolves through its directory. */
function real(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    const dir = dirname(path)
    return dir === path ? path : join(real(dir), basename(path))
  }
}

/** One file an apply_patch body touches, with its hunks: `add` holds the whole new text. */
type PatchFile = { path: string; op: 'add' | 'update' | 'delete'; lines: string[] }

/** The files of an apply_patch body (`*** Add File:`, `*** Update File:` and its `*** Move to:`, `*** Delete File:`). */
export function patchFiles(patch: string): PatchFile[] {
  const files: PatchFile[] = []
  for (const line of patch.split('\n')) {
    const header = /^\*\*\* (Add|Update|Delete) File: (.+)$/.exec(line)
    const move = /^\*\*\* Move to: (.+)$/.exec(line)
    if (header !== null) {
      const op = (header[1] ?? '').toLowerCase() as PatchFile['op']
      files.push({ path: (header[2] ?? '').trim(), op, lines: [] })
    } else if (move !== null) files.push({ path: (move[1] ?? '').trim(), op: 'update', lines: [] })
    else if (!line.startsWith('*** ')) files.at(-1)?.lines.push(line)
  }
  return files
}

/** The text after a patch file applies, or null when it cannot be told. */
function patched(current: string | null, file: PatchFile): string | null {
  if (file.op === 'delete') return null
  if (file.op === 'add') {
    return `${file.lines
      .filter((l) => l.startsWith('+'))
      .map((l) => l.slice(1))
      .join('\n')}\n`
  }
  if (current === null || file.lines.length === 0) return null
  let text = current
  const chunks = file.lines.join('\n').split(/^@@.*$/m)
  for (const chunk of chunks) {
    const rows = chunk.split('\n').filter((l) => /^[ +-]/.test(l))
    if (rows.length === 0) continue
    const from = rows
      .filter((l) => !l.startsWith('+'))
      .map((l) => l.slice(1))
      .join('\n')
    const to = rows
      .filter((l) => !l.startsWith('-'))
      .map((l) => l.slice(1))
      .join('\n')
    if (!text.includes(from)) return null
    text = text.replace(from, () => to)
  }
  return text
}

type Edited = { abs: string; rel: string; patch?: PatchFile }

/** True where an install nested in this one (a git worktree) owns `abs`: the shim asks that install. */
function nestedInstall(root: string, abs: string): boolean {
  for (let at = dirname(abs); at.length > root.length; at = dirname(at)) {
    if (existsSync(join(at, MANIFEST_PATH))) return true
  }
  return false
}

/** The edited files as install-relative paths; none when the event names no file this install owns. */
function editedFiles(project: Project, input: HookInput): Edited[] {
  const base = typeof input.cwd === 'string' && input.cwd !== '' ? input.cwd : project.root
  const inside = (file: string, patch?: PatchFile): Edited[] => {
    const abs = real(isAbsolute(file) ? file : resolve(base, file))
    const root = real(project.root)
    const rel = posix(relative(root, abs))
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel) || nestedInstall(root, abs)) return []
    return [{ abs, rel, ...(patch === undefined ? {} : { patch }) }]
  }
  const file = input.tool_input?.file_path
  if (typeof file === 'string' && file !== '') return inside(file)
  const command = input.tool_input?.command
  if (typeof command !== 'string' || !command.includes('*** Begin Patch')) return []
  return patchFiles(command).flatMap((p) => inside(p.path, p))
}

/** A scan's errors less the adoption baseline: an edit answers for what it adds, never for a warning. */
const unheld = (project: Project, files: readonly string[]): Finding[] =>
  applyBaseline(
    scan(project, files).filter((f) => !f.warn),
    readBaseline(project.root),
  ).reported

function postEdit(project: Project, input: HookInput): number {
  const scanned = editedFiles(project, input)
    .filter((e) => existsSync(e.abs) && isScanned(project, e.rel))
    .map((e) => e.rel)
  if (scanned.length === 0) return 0
  const findings = unheld(project, [...new Set(scanned)])
  return report(hasStopEvent(project) ? findings.filter((f) => !HELD_TO_STOP.has(f.id)) : findings)
}

/**
 * The per-user notes directory: the managed shim's markers and these Stop counters share it. The shim's
 * prune removes any 40-hex file older than a week each time it writes a marker.
 */
function notesDir(): string {
  return join(tmpdir(), `basalt-notes-${process.getuid?.() ?? 0}`)
}

/** The Stop counter: one block per session, named like a marker so the shim's prune covers it. */
function stopCounter(project: Project, session: string): string {
  const key = createHash('sha1').update(`stop\0${project.root}\0${session}`).digest('hex')
  return join(notesDir(), key)
}

/**
 * Stop: re-check what changed, at most once per session. `stop_hook_active` is the per-turn bound;
 * the counter is the ceiling, and with no `session_id` there is nothing to key it on, so it never blocks.
 */
function stop(project: Project, input: HookInput): number {
  const session = input.session_id
  if (input.stop_hook_active === true || typeof session !== 'string' || session === '') return 0
  const counter = stopCounter(project, session)
  if (existsSync(counter)) return 0
  const root = real(project.root)
  const own = changedFiles(project).filter((f) => !nestedInstall(root, join(root, f)))
  if (own.length === 0) return 0
  const findings = unheld(project, own)
  if (findings.length === 0) return 0
  mkdirSync(dirname(counter), { recursive: true })
  writeFileSync(counter, '1')
  return report(findings)
}

// ── pre-edit ────────────────────────────────────────────────────────────────────────────────────

/** The file's text after the tool call, or null when it cannot be told (a missing file, no old string). */
function after(current: string | null, input: NonNullable<HookInput['tool_input']>): string | null {
  if (typeof input.content === 'string') return input.content
  const apply = (text: string, edit: Record<string, unknown>): string | null => {
    const { old_string: from, new_string: to, replace_all: all } = edit
    if (typeof from !== 'string' || typeof to !== 'string' || !text.includes(from)) return null
    return all === true ? text.replaceAll(from, () => to) : text.replace(from, () => to)
  }
  if (current === null) return null
  const edits = Array.isArray(input.edits) ? (input.edits as Record<string, unknown>[]) : [input]
  let text: string | null = current
  for (const edit of edits) {
    if (text === null) return null
    text = apply(text, edit)
  }
  return text
}

/** Managed rule ids set by hand in `rules` or any `overrides[].rules` of an oxlint config text. */
function managedIds(text: string, react: boolean, translated: boolean): Set<string> {
  const config = parseJsonc(text)
  const tables = [
    config?.['rules'],
    ...(Array.isArray(config?.['overrides'])
      ? config['overrides'].map((o: { rules?: unknown }) => o?.rules)
      : []),
  ]
  return new Set(tables.flatMap((t) => managedSettings(t, react, translated)))
}

const count = (text: string, needle: string): number => text.split(needle).length - 1

const parseRecord = (text: string): Record<string, unknown> =>
  JSON.parse(text) as Record<string, unknown>

/**
 * A manifest edit passes when it changes only consumer keys and leaves a manifest that parses; one
 * that changes a CLI-owned key (`CLI_OWNED_KEYS`), or whose result cannot be told, is refused.
 */
function manifestDenial(current: string | null, next: string | null): string | null {
  if (current === null) return `${MANIFEST_PATH} is created by \`basalt-ui init\`; run it instead.`
  if (next === null) {
    return `the result of this edit to ${MANIFEST_PATH} cannot be told; edit with an exact old string, or write the whole file.`
  }
  const read = parseManifest(next)
  if ('error' in read) return `this edit leaves ${read.error}`
  const before = parseRecord(current)
  const after = parseRecord(next)
  const changed = CLI_OWNED_KEYS.filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  )
  if (changed.length === 0) {
    const was = parseManifest(current)
    if ('error' in was || !isTranslated(was.manifest) || isTranslated(read.manifest)) return null
    return `this edit takes ${MANIFEST_PATH} from two or more \`locales\` to fewer, which switches the literal-text guards off; keep every language the app ships, and waive a single line with a reasoned directive.`
  }
  return `${MANIFEST_PATH} keys ${changed.join(', ')} are written by basalt-ui (\`init\`, \`sync\`, \`eject <name> --reason\`); edit only the consumer keys (profile, roots, locales, partialLocales, catalogs, wordModules, bespoke, marketing, deepRender, authoredContent, viewports, states, classPrefixes, harnesses, hook, tokens, extra), then run \`basalt-ui sync\`.`
}
/** Every directory a placement writes a `basalt-` file into, whatever the manifest lists today. */
const MANAGED_AGENT_FILE = new RegExp(
  `^(?:${MANAGED_DIRS.map((d) => d.replaceAll('.', '\\.')).join('|')})/basalt-`,
)
const HOOK_FILES: ReadonlySet<string> = new Set(HOOK_TARGETS.map((t) => t.path))
const HOOK_PLUGINS: ReadonlySet<string> = new Set(HOOK_ADAPTERS.map((a) => a.path))

/** The reason an edit of `rel` is denied, or null: the paths and entries the guard cannot do without. */
function denial(
  project: Project,
  rel: string,
  next: string | null,
  current: string | null,
): string | null {
  if (rel === BUDGET_PATH) {
    // The route for a ceiling, as the budget breach names it (lint-4.19).
    return `${BUDGET_PATH} is basalt-ui's ledger; raise the eject ceiling with ${RAISE_COMMAND}, lower it to the count with ${LOWER_COMMAND}, never by hand.`
  }
  if (rel === RECORD_PATH) {
    return `${RECORD_PATH} is the count of this app's waivers and seams; ${RECORD_COMMAND} writes it, never edit it by hand.`
  }
  if (rel === BASELINE_PATH) {
    return `${BASELINE_PATH} is the adoption baseline, which only goes down: fix the finding at its source; \`basalt-ui lint --stats\` lowers it.`
  }
  if (rel === MANIFEST_PATH) return manifestDenial(current, next)
  if (/^\.basalt(\/|$)/.test(rel) && !/^\.basalt\/.+\/last\.json$/.test(rel)) {
    return ".basalt/** is basalt-ui's ledger and shim; `basalt-ui init`, `sync` and `eject <name> --reason` write it, never edit it by hand. The consumer keys of .basalt/manifest.json and the reviewer's last.json in a shot out dir are the exceptions."
  }
  if (HOOK_PLUGINS.has(rel)) {
    return `${rel} is the basalt edit hook; \`basalt-ui sync\` writes it. To turn the hook off, set \`"hook": false\` in ${MANIFEST_PATH} and run \`basalt-ui sync\`.`
  }
  if (MANAGED_AGENT_FILE.test(rel) || Object.hasOwn(project.manifest?.managed ?? {}, rel)) {
    return `${rel} is managed by basalt-ui; \`basalt-ui sync\` rewrites it. Eject the part (\`basalt-ui eject <name> --reason\`) to change it.`
  }
  if (rel === OXLINT_PRESET_FILE || rel === STYLELINT_PRESET_FILE) {
    return `${rel} is generated by \`basalt-ui sync\`. Waive one finding with a reasoned directive instead.`
  }
  if (HOOK_FILES.has(rel) && current !== null && next !== null) {
    if (count(next, SHIM) < count(current, SHIM)) {
      return `this edit removes a basalt hook entry from ${rel}; keep it, or set \`"hook": false\` in ${MANIFEST_PATH} and run \`basalt-ui sync\`.`
    }
  }
  if (/^\.oxlintrc\.jsonc?$/.test(rel) && next !== null) {
    const react = holdsReactRules(project.manifest)
    const translated = isTranslated(project.manifest)
    const before = current === null ? new Set<string>() : managedIds(current, react, translated)
    const added = [...managedIds(next, react, translated)].filter((id) => !before.has(id))
    if (added.length > 0) {
      return `${rel} would set the managed rule ${added.join(', ')} by hand; waive with \`// oxlint-disable-next-line <id> -- <why>\` on the line.`
    }
  }
  return weakeningDenial(project, rel, current, next)
}

function preEdit(project: Project, input: HookInput): number {
  for (const edited of editedFiles(project, input)) {
    const current = existsSync(edited.abs) ? readFileSync(edited.abs, 'utf8') : null
    const next =
      edited.patch === undefined
        ? after(current, input.tool_input ?? {})
        : patched(current, edited.patch)
    const why = denial(project, edited.rel, next, current)
    if (why === null) continue
    console.error(`basalt hook: denied. ${why}`)
    return 2
  }
  return 0
}

/** Runs one hook event; the caller turns a throw into exit 2. */
export function runHookEvent(event: HookEventName, project: Project, input: HookInput): number {
  if (event === 'post-edit') return postEdit(project, input)
  if (event === 'stop') return stop(project, input)
  return preEdit(project, input)
}
