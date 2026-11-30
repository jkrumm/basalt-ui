/**
 * The agent harnesses an install serves and where each reads the agent layer. One source (the shipped
 * rules, skills, reviewer, block and hook shim), several placements: a harness that reads a directory
 * another already fills is served by it, never by a second copy. The NAMES are the frozen contract
 * (skill names, rule stems, the reviewer, the block markers, the hook protocol); these directories are
 * not, so a later minor may move one with no migration row (docs/v3/CONTRACT.md sections 7 and 8).
 */
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

export const HARNESSES = ['claude-code', 'codex', 'opencode', 'pi'] as const
export type Harness = (typeof HARNESSES)[number]

export const isHarness = (v: unknown): v is Harness => HARNESSES.includes(v as Harness)

/** What a manifest without the key serves: the one harness every 3.0 install was placed for. */
export const DEFAULT_HARNESSES: readonly Harness[] = ['claude-code']

/** How a subagent file is written for a harness: as shipped, as Codex TOML, or as an OpenCode subagent. */
export type AgentFormat = 'claude' | 'codex' | 'opencode'

/** A hook file a harness reads, and the command form it runs the shim with. */
export type HookTarget = { path: string; harness: 'claude-code' | 'codex' }

/**
 * A harness whose hooks are functions in its own process: `sync` places one managed plugin file that
 * runs the shim with the frozen event JSON. `template` is its half of the file, under
 * `agent/templates/`; the shared runner is the other.
 */
export type HookAdapter = { path: string; harness: 'opencode' | 'pi'; template: string }

export type Placement = {
  /** Where the rules go: Claude Code scopes them by `paths:`, every other harness reads them through the block. */
  rules: string | null
  skills: string[]
  agents: { dir: string; format: AgentFormat }[]
  hooks: HookTarget[]
  adapters: HookAdapter[]
}

/** Every hook file basalt may register in, wanted or not: `sync` strips the entries of one no longer wanted. */
export const HOOK_TARGETS: readonly HookTarget[] = [
  { path: '.claude/settings.json', harness: 'claude-code' },
  { path: '.codex/hooks.json', harness: 'codex' },
]

/** Every plugin file basalt may place, wanted or not: `sync` deletes one no longer wanted. */
export const HOOK_ADAPTERS: readonly HookAdapter[] = [
  {
    path: '.opencode/plugins/basalt-hook.js',
    harness: 'opencode',
    template: 'hook-opencode.js.tpl',
  },
  { path: '.pi/extensions/basalt-hook.js', harness: 'pi', template: 'hook-pi.js.tpl' },
]

/**
 * The directories the layer is placed in for `harnesses`. Claude Code reads `.claude/skills`, Codex
 * and Pi `.agents/skills`, OpenCode either (so it takes whichever is already placed). Pi ships no
 * subagents, so it gets no reviewer file. `hook: false` wires no hook anywhere.
 */
export function placementOf(harnesses: readonly Harness[], hook = true): Placement {
  const has = (h: Harness): boolean => harnesses.includes(h)
  const skills = [
    ...(has('claude-code') ? ['.claude/skills'] : []),
    ...(has('codex') || has('pi') || (has('opencode') && !has('claude-code'))
      ? ['.agents/skills']
      : []),
  ]
  return {
    rules: harnesses.length === 0 ? null : has('claude-code') ? '.claude/rules' : '.agents/rules',
    skills,
    agents: [
      ...(has('claude-code') ? [{ dir: '.claude/agents', format: 'claude' as const }] : []),
      ...(has('codex') ? [{ dir: '.codex/agents', format: 'codex' as const }] : []),
      ...(has('opencode') ? [{ dir: '.opencode/agents', format: 'opencode' as const }] : []),
    ],
    hooks: hook ? HOOK_TARGETS.filter((t) => has(t.harness)) : [],
    adapters: hook ? HOOK_ADAPTERS.filter((a) => has(a.harness)) : [],
  }
}

/** Every directory any placement may write a managed file into (the pre-edit guard and the formatter fence read it). */
export const MANAGED_DIRS: readonly string[] = [
  '.claude/rules',
  '.claude/skills',
  '.claude/agents',
  '.agents/rules',
  '.agents/skills',
  '.codex/agents',
  '.opencode/agents',
]

/** The directories one placement writes into. */
export function placedDirs(placement: Placement): string[] {
  return [
    ...(placement.rules === null ? [] : [placement.rules]),
    ...placement.skills,
    ...placement.agents.map((a) => a.dir),
  ]
}

/** The harnesses a manifest serves: its `harnesses` key, or Claude Code alone when it has none. */
export const harnessesOf = (manifest: { harnesses?: readonly Harness[] }): Harness[] => [
  ...(manifest.harnesses ?? DEFAULT_HARNESSES),
]

/** The placement a manifest asks for: its harnesses, with the hook unless `hook: false`. */
export const placementFor = (manifest: {
  harnesses?: readonly Harness[]
  hook?: boolean
}): Placement => placementOf(harnessesOf(manifest), manifest.hook !== false)

/** Display names, for the block and doctor. */
export const HARNESS_NAMES: Record<Harness, string> = {
  'claude-code': 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
  pi: 'Pi',
}

/** What marks a harness in a repo: its own directory or config file. */
const MARKS: Record<Harness, readonly string[]> = {
  'claude-code': ['.claude', 'CLAUDE.md'],
  codex: ['.codex'],
  opencode: ['.opencode', 'opencode.json', 'opencode.jsonc'],
  pi: ['.pi'],
}

/**
 * The harnesses whose mark sits in `root` or a directory above it, up to `repoRoot`; Claude Code
 * when none does. A file basalt places itself is no mark: `.claude/settings.json` alone is not one,
 * so a second `init` reads the manifest, never this.
 */
export function detectHarnesses(root: string, repoRoot: string): Harness[] {
  const found = new Set<Harness>()
  for (let at = resolve(root); ; at = dirname(at)) {
    for (const harness of HARNESSES) {
      if (MARKS[harness].some((mark) => existsSync(resolve(at, mark)))) found.add(harness)
    }
    if (at === resolve(repoRoot) || dirname(at) === at) break
  }
  return found.size === 0 ? [...DEFAULT_HARNESSES] : HARNESSES.filter((h) => found.has(h))
}
