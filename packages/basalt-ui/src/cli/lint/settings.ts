/**
 * The hook entries basalt registers in a harness's hook file (`.claude/settings.json`,
 * `.codex/hooks.json`: the same `hooks` shape) and the merge that adds them (skills-agent-layer
 * 4.2). The file is consumer-owned JSON: a basalt entry is the one whose command names
 * `.basalt/hook.mjs`, it is added or replaced in place, and every other byte stays as written,
 * which is why the merge splices text instead of re-serialising. Unparseable JSON is never written.
 *
 * The hook protocol is frozen (docs/v3/CONTRACT.md section 7): `node .basalt/hook.mjs
 * <pre-edit|post-edit|stop>`, the event JSON on stdin, exit 0 allows, 2 blocks with stderr to the
 * model, anything else allows. The command around it fails open: a shim that does not run allows
 * the edit and prints one line, so a broken release never stops an agent's every edit.
 */
import type { HookTarget } from '../harness'
import { isGuardHookCommand } from '../legacy-2x'

export const SHIM = '.basalt/hook.mjs'
export const SETTINGS_PATH = '.claude/settings.json'
export const CODEX_HOOKS_PATH = '.codex/hooks.json'
export const HOOK_ARGS = ['post-edit', 'stop', 'pre-edit'] as const

/** The event each shim argument is registered under, and the tool matcher it carries per harness. */
const EVENTS = [
  ['PostToolUse', 'post-edit'],
  ['Stop', 'stop'],
  ['PreToolUse', 'pre-edit'],
] as const
const MATCHER: Record<HookTarget['harness'], string> = {
  'claude-code': 'Edit|Write|MultiEdit',
  // Codex reports a file edit as apply_patch and lets a matcher name it Edit or Write too.
  codex: 'apply_patch|Edit|Write',
}

/**
 * Holds the shim's stderr so a node that cannot start prints its own trace nowhere; stdout reaches
 * the harness, including a post-edit additionalContext. Other exits allow the edit with a warning.
 */
const run = (shim: string, arg: string): string =>
  `{ e=$(node "${shim}" ${arg} 2>&1 1>&3); s=$?; case $s in 0|2) [ -z "$e" ] || printf '%s\\n' "$e" >&2; exit $s;; esac; ` +
  "msg='basalt hook: the shim did not run (exit '$s'), so the edit is allowed. Install the dependencies, then run basalt-ui doctor.'; " +
  `printf '%s\\n' "$msg" >&2; ${arg === 'post-edit' ? `printf '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"%s"}}\\n' "$msg"; ` : ''}exit 0; } 3>&1`

/** Claude Code sets `CLAUDE_PROJECT_DIR`; a shim that does not run allows the edit and says so. */
export const hookCommand = (arg: string): string => run(`$CLAUDE_PROJECT_DIR/${SHIM}`, arg)

/** Codex runs a hook in the session cwd, which may sit below the install: walk up to the shim. */
export const codexHookCommand = (arg: string): string =>
  `d="$PWD"; while [ ! -f "$d/${SHIM}" ] && [ "$d" != / ]; do d="$(dirname "$d")"; done; ` +
  run(`$d/${SHIM}`, arg)

/** The command a harness's hook file registers for one shim argument. */
export const commandFor = (harness: HookTarget['harness'], arg: string): string =>
  harness === 'codex' ? codexHookCommand(arg) : hookCommand(arg)

type Entry = { matcher?: string; hooks: { type: 'command'; command: string }[] }

/** Event name to the one entry basalt registers under it. */
export function basaltEntries(
  harness: HookTarget['harness'] = 'claude-code',
): Record<string, Entry> {
  return Object.fromEntries(
    EVENTS.map(([event, arg]) => [
      event,
      {
        ...(event === 'Stop' ? {} : { matcher: MATCHER[harness] }),
        hooks: [{ type: 'command', command: commandFor(harness, arg) }],
      },
    ]),
  )
}

/** The `hooks` object of a hook file holding only the basalt entries. */
export const hooksObject = (
  harness: HookTarget['harness'] = 'claude-code',
): Record<string, Entry[]> =>
  Object.fromEntries(
    Object.entries(basaltEntries(harness)).map(([event, entry]) => [event, [entry]]),
  )

export type MergeResult = { text: string } | { error: string }

// ── a scanner over text that already parsed as JSON ─────────────────────────────────────────────

type Span = { start: number; end: number }
type Member = Span & { key: string; valueStart: number }

const skipSpace = (t: string, i: number): number => {
  let at = i
  while (/\s/.test(t[at] ?? '')) at += 1
  return at
}

/** The end (exclusive) of the value starting at `i`. */
function valueEnd(t: string, i: number): number {
  const first = t[i]
  if (first === '"') {
    let at = i + 1
    while (t[at] !== '"') at += t[at] === '\\' ? 2 : 1
    return at + 1
  }
  if (first === '{' || first === '[') {
    let depth = 0
    let at = i
    for (; at < t.length; at += 1) {
      const c = t[at]
      if (c === '"') at = valueEnd(t, at) - 1
      else if (c === '{' || c === '[') depth += 1
      else if (c === '}' || c === ']') {
        depth -= 1
        if (depth === 0) return at + 1
      }
    }
    return at
  }
  let at = i
  while (at < t.length && !/[\s,}\]]/.test(t[at] ?? '')) at += 1
  return at
}

/** The members of the object starting at `open`, or the elements of the array starting there. */
function children(t: string, open: number): Member[] {
  const object = t[open] === '{'
  const out: Member[] = []
  let at = skipSpace(t, open + 1)
  while (t[at] !== '}' && t[at] !== ']') {
    const start = at
    let key = ''
    if (object) {
      const keyEnd = valueEnd(t, at)
      key = JSON.parse(t.slice(at, keyEnd)) as string
      at = skipSpace(t, skipSpace(t, keyEnd) + 1)
    }
    const end = valueEnd(t, at)
    out.push({ start, end, key, valueStart: at })
    at = skipSpace(t, end)
    if (t[at] === ',') at = skipSpace(t, at + 1)
  }
  return out
}

/** Indentation unit of the file: the first indented line sits one level down, else two spaces. */
const unitOf = (t: string): string => /\n([ \t]+)\S/.exec(t)?.[1] ?? '  '

/** `value` pretty-printed to sit at nesting `depth`. */
const render = (value: unknown, unit: string, depth: number): string =>
  JSON.stringify(value, null, unit).replaceAll('\n', `\n${unit.repeat(depth)}`)

/** Appends `text` as the last child of the container at `open`, `depth` levels down. */
function append(t: string, open: number, text: string, unit: string, depth: number): string {
  const kids = children(t, open)
  const close = valueEnd(t, open) - 1
  const pad = `\n${unit.repeat(depth + 1)}`
  const last = kids.at(-1)
  if (last === undefined) {
    return `${t.slice(0, open + 1)}${pad}${text}\n${unit.repeat(depth)}${t.slice(close)}`
  }
  return `${t.slice(0, last.end)},${pad}${text}${t.slice(last.end)}`
}

/** Every hook command a settings file registers; none when it does not parse (nothing runs it then). */
export function hookCommands(text: string): string[] {
  type Entries = Record<string, { hooks?: { command?: unknown }[] }[] | undefined>
  try {
    const hooks = (JSON.parse(text) as { hooks?: Entries } | null)?.hooks ?? {}
    return Object.values(hooks)
      .flatMap((entries) => (Array.isArray(entries) ? entries : []))
      .flatMap((entry) => (Array.isArray(entry?.hooks) ? entry.hooks : []))
      .flatMap((hook) => (typeof hook?.command === 'string' ? [hook.command] : []))
  } catch {
    return []
  }
}

/** The container at `open` without its child `index`; the separators of the others stay as written. */
function without(t: string, open: number, index: number): string {
  const kids = children(t, open)
  const [at, prev, next] = [kids[index], kids[index - 1], kids[index + 1]]
  if (at === undefined) return t
  if (next !== undefined) return t.slice(0, at.start) + t.slice(next.start)
  if (prev !== undefined) return t.slice(0, prev.end) + t.slice(at.end)
  return t.slice(0, open + 1) + t.slice(valueEnd(t, open) - 1)
}

/** `t` without its first hook command `match` accepts, and every container it leaves empty; null when there is none. */
function dropOneHook(t: string, match: (command: string) => boolean): string | null {
  const root = skipSpace(t, 0)
  const top = children(t, root)
  const hooksAt = top.findIndex((m) => m.key === 'hooks')
  const hooks = top[hooksAt]
  if (hooks === undefined || t[hooks.valueStart] !== '{') return null
  const events = children(t, hooks.valueStart)
  for (const [e, event] of events.entries()) {
    if (t[event.valueStart] !== '[') continue
    const entries = children(t, event.valueStart)
    for (const [i, entry] of entries.entries()) {
      if (t[entry.valueStart] !== '{') continue
      const list = children(t, entry.valueStart).find((m) => m.key === 'hooks')
      if (list === undefined || t[list.valueStart] !== '[') continue
      const commands = children(t, list.valueStart)
      const j = commands.findIndex((el) => {
        const hook = JSON.parse(t.slice(el.start, el.end)) as { command?: unknown } | null
        return typeof hook?.command === 'string' && match(hook.command)
      })
      if (j === -1) continue
      if (commands.length > 1) return without(t, list.valueStart, j)
      if (entries.length > 1) return without(t, event.valueStart, i)
      if (events.length > 1) return without(t, hooks.valueStart, e)
      return without(t, root, hooksAt)
    }
  }
  return null
}

/**
 * `existing` without the PreToolUse (or any) hook 2.x told the repo to register; every other byte as
 * written. Null when there is nothing to drop or the file is not JSON. A command that does more than
 * call the guard is the app's own and stays (`doctor` names it).
 */
export function dropGuardHook(existing: string): string | null {
  try {
    if (typeof JSON.parse(existing) !== 'object') return null
  } catch {
    return null
  }
  return dropHooks(existing, isGuardHookCommand)
}

function dropHooks(existing: string, match: (command: string) => boolean): string | null {
  let t = existing
  for (let next = dropOneHook(t, match); next !== null; next = dropOneHook(t, match)) t = next
  return t === existing ? null : t
}

/**
 * `existing` without every command that names the shim, and the containers that leaves empty;
 * `''` when nothing else is left (the file was basalt's alone), null when there is nothing to drop
 * or the file is not JSON. What `hook: false`, a harness leaving the list and `remove` write.
 */
export function stripHookEntries(existing: string): string | null {
  try {
    if (typeof JSON.parse(existing) !== 'object') return null
  } catch {
    return null
  }
  const t = dropHooks(existing, (command) => command.includes(SHIM))
  if (t === null) return null
  const left = JSON.parse(t) as Record<string, unknown>
  const empty = (v: unknown): boolean =>
    typeof v === 'object' && v !== null && Object.keys(v).length === 0
  return Object.keys(left).every((key) => key === 'hooks' && empty(left[key])) ? '' : t
}

const mixed = (entry: unknown): boolean => {
  const hooks = (entry as { hooks?: { command?: unknown }[] } | null)?.hooks
  return (
    !Array.isArray(hooks) ||
    hooks.some((h) => typeof h?.command !== 'string' || !h.command.includes(SHIM))
  )
}

/**
 * `existing` with the basalt entries added or replaced; a text with every entry current comes back
 * unchanged. A hand-merged entry that holds a basalt command beside a foreign one is left whole and
 * ours is appended, so no foreign command is ever dropped.
 */
export function mergeSettings(
  existing: string | null,
  target: HookTarget = { path: SETTINGS_PATH, harness: 'claude-code' },
): MergeResult {
  const entries = basaltEntries(target.harness)
  if (existing === null || existing.trim() === '') {
    return { text: `${JSON.stringify({ hooks: hooksObject(target.harness) }, null, 2)}\n` }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(existing)
  } catch {
    return { error: `${target.path} is not valid JSON` }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { error: `${target.path} is not a JSON object` }
  }
  const unit = unitOf(existing)
  let t = existing
  for (const [event, entry] of Object.entries(entries)) {
    const root = skipSpace(t, 0)
    const hooks = children(t, root).find((m) => m.key === 'hooks')
    if (hooks === undefined) {
      t = append(t, root, `"hooks": ${render({ [event]: [entry] }, unit, 1)}`, unit, 0)
      continue
    }
    if (t[hooks.valueStart] !== '{') return { error: `${target.path} "hooks" is not an object` }
    const list = children(t, hooks.valueStart).find((m) => m.key === event)
    if (list === undefined) {
      t = append(t, hooks.valueStart, `"${event}": ${render([entry], unit, 2)}`, unit, 1)
      continue
    }
    if (t[list.valueStart] !== '[')
      return { error: `${target.path} hooks.${event} is not an array` }
    const own = children(t, list.valueStart).find((el) => {
      const text = t.slice(el.start, el.end)
      return text.includes(SHIM) && !mixed(JSON.parse(text))
    })
    if (own === undefined) {
      t = append(t, list.valueStart, render(entry, unit, 3), unit, 2)
    } else if (JSON.stringify(JSON.parse(t.slice(own.start, own.end))) !== JSON.stringify(entry)) {
      t = `${t.slice(0, own.start)}${render(entry, unit, 3)}${t.slice(own.end)}`
    }
  }
  return { text: t }
}
