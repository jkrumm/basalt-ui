/**
 * Checks 8-9: the edit-time loop and its formatter fence. Check 8 is black-box: for each harness
 * with a shell hook (`.claude/settings.json`, `.codex/hooks.json`) it reads the command the file
 * registers, runs it the way the harness does (from a subdirectory, with `CLAUDE_PROJECT_DIR` set
 * for Claude Code, an apply_patch event for Codex) on a seeded offender, and expects a finding and the
 * routing note back.
 * A harness with a plugin file (OpenCode, Pi) gets the same probe: the file must be the shipped one,
 * and a stand-in host loads it and fires its after-write event on the offender.
 * `hook: false` passes only with no shim and no entry left. Check 9 asks the formatter (`bun fmt`,
 * or oxfmt before Bun 1.5) whether it would touch a managed path.
 */
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  rmdirSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

import { BUN_FMT_ARGS, bunLints, bunVersion } from '../../lint/bin'
import { DEFAULT_OFFENDER, SEEDED_FILE } from '../../lint/weakened'
import { findBasaltInstall } from '../project'
import { installAllCommand } from '../package-manager'
import { commandFor } from '../lint/settings'
import {
  HARNESS_NAMES,
  harnessesOf,
  HOOK_ADAPTERS,
  HOOK_TARGETS,
  placedDirs,
  placementFor,
} from '../harness'
import type { HookAdapter, HookTarget } from '../harness'
import { readIfExists } from '../source-text'

const readText = (root: string, path: string): string | null => readIfExists(resolve(root, path))
import { renderAdapter, renderManaged } from '../sync/render'
import { siblingOf } from '../sync/sibling'
import { OXLINT_PRESET, STYLELINT_PRESET } from './wiring'
import { fail, lintRoots, need, pass, readJson, rootsOf, Skip, verdictOf } from './types'
import type { Check } from './types'

export const SETTINGS_PATH = '.claude/settings.json'
const SHIM = '.basalt/hook.mjs'

/** The hook event each shim argument is registered under. */
const EVENTS = [
  ['PostToolUse', 'post-edit'],
  ['Stop', 'stop'],
  ['PreToolUse', 'pre-edit'],
] as const

/** Every command registered under `event` whose text names the shim. */
function shimCommands(settings: Record<string, unknown>, event: string): string[] {
  const hooks = settings['hooks'] as Record<string, unknown> | undefined
  const entries = hooks?.[event]
  if (!Array.isArray(entries)) return []
  return entries
    .flatMap((entry: { hooks?: unknown }) => (Array.isArray(entry?.hooks) ? entry.hooks : []))
    .flatMap((hook: { command?: unknown }) =>
      typeof hook?.command === 'string' && hook.command.includes(SHIM) ? [hook.command] : [],
    )
}

/** The bin `package.json` declares, as a file that exists. */
function binResolves(root: string): string | null {
  const install = findBasaltInstall(root)
  if (install.dir === null) {
    return `basalt-ui does not resolve from here: run \`${installAllCommand(root)}\``
  }
  const bin = readJson(install.dir, 'package.json')?.['bin']
  const target =
    typeof bin === 'string'
      ? bin
      : typeof bin === 'object' && bin !== null
        ? (bin as Record<string, string>)['basalt-ui']
        : undefined
  return target !== undefined && existsSync(resolve(install.dir, target))
    ? null
    : `the basalt-ui bin does not exist in ${install.dir}: run \`${installAllCommand(root)}\``
}

/** The event a harness sends for a write of `file`: Claude Code names the file, Codex sends a patch. */
const writeEvent = (target: HookTarget, file: string, cwd: string): string =>
  JSON.stringify({
    hook_event_name: 'PostToolUse',
    ...(target.harness === 'codex'
      ? {
          tool_name: 'apply_patch',
          tool_input: { command: `*** Begin Patch\n*** Update File: ${file}\n*** End Patch\n` },
        }
      : { tool_name: 'Write', tool_input: { file_path: file } }),
    cwd,
    // One session per probe: the shim sends its routing note once per session.
    session_id: `basalt-doctor-${target.harness}`,
  })

/**
 * The stand-in host of a plugin file: it loads the file the way its harness does, fires the event
 * that follows a write of `argv[3]` and prints the text the model would read. Run with Node as a
 * module, so the probe copy is `.mjs` whatever the app's `package.json` declares.
 */
const PLUGIN_HOST = `
import { pathToFileURL } from 'node:url'
const [harness, plugin, file, cwd] = process.argv.slice(1)
const { default: loaded } = await import(pathToFileURL(plugin).href)
const handlers = {}
const on = (name, handler) => void (handlers[name] = handler)
let parts
if (harness === 'opencode') {
  await loaded.setup({ location: { directory: cwd }, tool: { hook: on } })
  const call = { tool: 'write', status: 'completed', sessionID: 'basalt-doctor-opencode', input: { path: file }, result: { content: [] } }
  await handlers['execute.after'](call)
  parts = call.result.content
} else {
  loaded({ on })
  const ctx = { cwd, sessionManager: { getSessionId: () => 'basalt-doctor-pi' } }
  const result = await handlers['tool_result']({ toolName: 'write', input: { path: file }, isError: false, content: [] }, ctx)
  parts = result?.content ?? []
}
process.stdout.write(parts.map((p) => p.text).join('\\n'))
`

/** The plugin file as `sync` would write it, or why the tree's copy is not that. */
function staleAdapter(root: string, pkgRoot: string, adapter: HookAdapter): string | null {
  const text = readText(root, adapter.path)
  if (text === null) return `${adapter.path} is missing: run \`basalt-ui sync\``
  return text === renderAdapter(pkgRoot, adapter)
    ? null
    : `${adapter.path} is older or hand-edited: run \`basalt-ui sync\``
}

/** Drives one plugin file inside `shadow`; a finding line, or what came back instead. */
function probeAdapter(
  root: string,
  shadow: string,
  adapter: HookAdapter,
  file: string,
  cwd: string,
): string | null {
  const copy = resolve(shadow, adapter.path.replace(/\.js$/, '.mjs'))
  mkdirSync(dirname(copy), { recursive: true })
  cpSync(resolve(root, adapter.path), copy)
  const run = spawnSync(
    'node',
    ['--input-type=module', '-e', PLUGIN_HOST, adapter.harness, copy, file, cwd],
    { cwd, encoding: 'utf8', timeout: 120_000 },
  )
  if (run.error !== undefined)
    throw new Skip(`could not run node on ${adapter.path}: ${run.error.message}`)
  if (run.status === 0 && FINDING.test(run.stdout)) {
    return ROUTING.test(run.stdout) ? null : noRouting(adapter.path)
  }
  const said = `${run.stdout}${run.stderr}`.trim()
  return run.status === 0
    ? `${adapter.path}: the seeded offender passed the hook: the guard is off${said === '' ? '' : ` (${said.split('\n')[0]})`}`
    : `${adapter.path}: the plugin exited ${run.status}: ${said.slice(-200) || '(no output)'}`
}

const check8 = (name: string): Check => ({
  id: 8,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    if (siblingOf(ctx.root, manifest) !== null)
      return pass('a sibling install registers no hook: the root install and `check-v3` hold it')
    if (lintRoots(manifest).length === 0)
      return pass('no declared root runs lint, so no hook is required')
    const placement = placementFor(manifest)
    const findings: string[] = []
    if (manifest.hook === false) {
      const files = [SHIM, ...HOOK_ADAPTERS.map((a) => a.path)]
      const left = [...files, ...HOOK_TARGETS.map((t) => t.path)].filter((path) => {
        const text = readText(ctx.root, path)
        return text !== null && (path === SHIM || text.includes(SHIM))
      })
      return left.length > 0
        ? fail(
            `hook: false, yet ${left.join(', ')} still ${left.length === 1 ? 'holds' : 'hold'} the basalt hook: run \`basalt-ui sync\``,
          )
        : pass(
            'hook: false in .basalt/manifest.json: no edit hook runs; `basalt-ui lint` carries the check',
          )
    }
    if (placement.hooks.length === 0 && placement.adapters.length === 0) {
      const names =
        harnessesOf(manifest)
          .map((h) => HARNESS_NAMES[h])
          .join(', ') || 'no harness'
      return pass(`${names}: no edit hook to place; \`basalt-ui lint --changed\` carries the check`)
    }
    const probes: [HookTarget, string][] = []
    for (const target of placement.hooks) {
      const settings = readJson(ctx.root, target.path)
      if (settings === null) {
        findings.push(`${target.path} is missing or not JSON: run \`basalt-ui sync\``)
        continue
      }
      for (const [event, arg] of EVENTS) {
        const commands = shimCommands(settings, event)
        const current = commands.find((c) => c === commandFor(target.harness, arg))
        if (current === undefined) {
          findings.push(
            commands.length === 0
              ? `${target.path}: ${event} registers no ${SHIM} ${arg} hook: run \`basalt-ui sync\``
              : `${target.path}: ${event} registers an older or hand-edited shim command: run \`basalt-ui sync\``,
          )
        } else if (arg === 'post-edit') probes.push([target, current])
      }
    }
    for (const adapter of placement.adapters) {
      const stale = staleAdapter(ctx.root, ctx.pkgRoot, adapter)
      if (stale !== null) findings.push(stale)
    }
    const bin = binResolves(ctx.root)
    if (bin !== null) findings.push(bin)
    if (findings.length > 0 || probes.length + placement.adapters.length === 0)
      return verdictOf(findings, '')

    const [root = '.'] = lintRoots(manifest)
    const subRel = rootsOf(manifest).find(([r]) => r !== '.')?.[0] ?? '.basalt'
    const shadow = shadowInstall(
      ctx.root,
      rootsOf(manifest).map(([r]) => r),
    )
    const sub = resolve(shadow, subRel)
    const seeded = resolve(shadow, root, SEEDED_FILE)
    try {
      mkdirSync(sub, { recursive: true })
      writeFileSync(seeded, DEFAULT_OFFENDER.content, 'utf8')
      const passed: string[] = []
      for (const [target, probe] of probes) {
        const run = spawnSync('/bin/sh', ['-c', probe], {
          cwd: sub,
          env: { ...process.env, CLAUDE_PROJECT_DIR: shadow },
          input: writeEvent(target, seeded, sub),
          encoding: 'utf8',
          timeout: 120_000,
        })
        if (run.error !== undefined)
          throw new Skip(`could not run the command ${target.path} registers: ${run.error.message}`)
        const out = `${run.stdout}${run.stderr}`.trim()
        if (run.status === 2 && FINDING.test(out)) {
          if (ROUTING.test(out)) passed.push(target.path)
          else findings.push(noRouting(target.path))
          continue
        }
        findings.push(
          run.status === 0
            ? `${target.path}: the seeded offender passed the hook (exit 0): the guard is off${out === '' ? '' : ` (${out.split('\n')[0]})`}`
            : `${target.path}: the hook exited ${run.status} with no finding: ${out.split('\n').find((l) => l.startsWith('basalt hook:')) ?? (out.slice(-200) || '(no output)')}`,
        )
      }
      for (const adapter of placement.adapters) {
        const finding = probeAdapter(ctx.root, shadow, adapter, seeded, sub)
        if (finding === null) passed.push(adapter.path)
        else findings.push(finding)
      }
      return verdictOf(
        findings,
        `the seeded offender returned a finding from ${subRel} through ${passed.join(' and ')}`,
      )
    } finally {
      rmSync(shadow, { recursive: true, force: true })
    }
  },
})

/**
 * A copy of the install the probe can write into: the config files and `.basalt/` copied, `node_modules`
 * linked (the root's and the one beside each declared root), the declared roots empty. The seeded offender lives here, never in a declared root, so a
 * lint run, a watcher or a build of the real roots never sees it. Caller removes the directory.
 */
export function shadowInstall(root: string, roots: readonly string[]): string {
  const shadow = mkdtempSync(resolve(tmpdir(), 'basalt-doctor-'))
  const rootHeads = new Set(roots.map((r) => r.split('/')[0]))
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const name = entry.name
    if (rootHeads.has(name) && name !== '.basalt') continue
    const from = resolve(root, name)
    const to = resolve(shadow, name)
    if (name === 'node_modules') {
      symlinkSync(from, to)
    } else if (name === '.basalt' || (entry.isFile() && CONFIG_FILE.test(name))) {
      cpSync(from, to, { recursive: true })
    } else if (entry.isSymbolicLink() && CONFIG_FILE.test(name) && linksToFile(from)) {
      // Copied by its target: the link itself would point into the real tree, or nowhere.
      copyFileSync(from, to)
    }
  }
  for (const r of roots) {
    mkdirSync(resolve(shadow, r), { recursive: true })
    // The shim looks for the bin beside each declared root, then in every directory above it.
    for (let at = r; at !== '.' && at !== ''; at = dirname(at)) {
      const modules = resolve(root, at, 'node_modules')
      const link = resolve(shadow, at, 'node_modules')
      if (existsSync(modules) && !existsSync(link)) symlinkSync(modules, link)
    }
  }
  return shadow
}

/** False for a link to a directory or to nothing. */
function linksToFile(path: string): boolean {
  try {
    return statSync(path).isFile()
  } catch (error) {
    // ELOOP: a link that ends in itself points at nothing too.
    if (['ENOENT', 'ELOOP'].includes((error as NodeJS.ErrnoException).code ?? '')) return false
    throw error
  }
}

/** The top-level files lint and the hook read: dotfiles and config-like `json`, `jsonc`, `mjs`, `cjs` and `ts` files. */
const CONFIG_FILE = /^\.|\.(?:jsonc?|[cm]js|ts)$/

/** A finding line: `src/pages/a.tsx:41 basalt/class-policy: ...` (guardrails section 8). */
const FINDING = /:\d+\s+basalt\/[a-z][\w-]*:/

/** The shim's routing note: the first UI edit of a session names the skill to load. */
const ROUTING =
  /basalt hook: this is a basalt-ui (?:app|site)\. Load the basalt-(?:design|site) skill/

const noRouting = (path: string): string =>
  `${path}: the first UI edit got no routing note naming a basalt skill: run \`basalt-ui sync\``

/** Resolves `node_modules/.bin/<name>` from `dir` upward. */
function findBin(dir: string, name: string): string | null {
  for (let at = dir; ; at = dirname(at)) {
    const path = resolve(at, 'node_modules/.bin', name)
    if (existsSync(path)) return path
    if (dirname(at) === at) return null
  }
}

/** A probe file in a path the formatter must not touch, unformatted on purpose. */
const UNFORMATTED = '{"a":1,\n"b":   2}\n'

const probeIn = (dir: string): string => `${dir}/basalt-doctor-probe.json`

const check9 = (name: string): Check => ({
  id: 9,
  name,
  run: (ctx) => {
    const manifest = need(ctx)
    const version = ctx.options.bunVersion === undefined ? bunVersion() : ctx.options.bunVersion
    const bun = bunLints(version)
    const formatter = bun ? 'bun' : findBin(ctx.root, 'oxfmt')
    if (formatter === null)
      throw new Skip('oxfmt does not resolve, so the formatter fence cannot be probed')
    const prefix = bun ? BUN_FMT_ARGS : []
    const name = bun ? 'bun fmt' : 'oxfmt'
    // 0: formatted (not ignored, and cannot tell), 1: listed (not ignored), 2: nothing to format
    // because every target was ignored. Only an ignored path is covered.
    const ignored = (paths: readonly string[]): boolean => {
      const run = spawnSync(formatter, [...prefix, '--list-different', ...paths], {
        cwd: ctx.root,
        encoding: 'utf8',
      })
      if (run.error !== undefined) throw new Skip(`${name} could not run: ${run.error.message}`)
      return run.status === 2 && /Expected at least one target/.test(`${run.stdout}${run.stderr}`)
    }
    // One run answers for every path when the fence holds; else each is asked alone, to be named.
    const unfenced = (paths: readonly string[]): string[] =>
      paths.length === 0 || ignored(paths) ? [] : paths.filter((path) => !ignored([path]))
    const findings: string[] = []
    const sibling = siblingOf(ctx.root, manifest)
    const layer = renderManaged(ctx.pkgRoot, manifest, sibling).length > 0
    const placement = placementFor(manifest)
    // A sibling's rules, skills and subagents sit at the repo root, which the root install's formatter owns.
    const placed = sibling === null ? placedDirs(placement) : []
    const dirs = ['.basalt', ...(layer ? placed : [])]
    const made: string[] = []
    try {
      for (const dir of dirs) {
        for (let at = resolve(ctx.root, dir); !existsSync(at); at = dirname(at)) made.push(at)
        mkdirSync(resolve(ctx.root, dir), { recursive: true })
        writeFileSync(resolve(ctx.root, probeIn(dir)), UNFORMATTED, 'utf8')
      }
      const open = unfenced(dirs.map(probeIn))
      for (const dir of dirs) {
        if (open.includes(probeIn(dir)))
          findings.push(`${dir}/ is not in the formatter ignore list`)
      }
    } finally {
      for (const dir of dirs) rmSync(resolve(ctx.root, probeIn(dir)), { force: true })
      // Deepest first, so a parent made for one probe is empty when its turn comes.
      for (const dirPath of made.toSorted((a, b) => b.length - a.length)) {
        try {
          rmdirSync(dirPath)
        } catch {
          // not empty: someone else's file, leave it
        }
      }
    }
    // A plugin file is fenced by name, so it is asked about by name.
    const plugins = sibling === null && layer ? placement.adapters.map((a) => a.path) : []
    const present = [OXLINT_PRESET, STYLELINT_PRESET, ...plugins].filter((path) =>
      existsSync(resolve(ctx.root, path)),
    )
    for (const path of unfenced(present)) {
      findings.push(`${path} is not in the formatter ignore list`)
    }
    return verdictOf(
      findings.map((f) => `${f}: add it to ignorePatterns in the oxfmt config or .prettierignore`),
      `${name} skips .basalt/, the presets and the managed agent paths`,
    )
  },
})

export const hookChecks: Check[] = [check8('hook'), check9('formatter-ignore')]
