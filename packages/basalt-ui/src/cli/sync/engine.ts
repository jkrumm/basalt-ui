/**
 * The placement engine: compare what `render.ts` produced with the tree, then (not under `--check`)
 * write the difference. Render-then-compare on raw bytes, no normalisation. A managed file is
 * `current` when its bytes equal the render, `stale` when they differ but still hash to the digest
 * `sync` recorded (the render moved, nobody edited) or one the committed manifest held earlier
 * (`./history`), `edited` otherwise: never clobbered without
 * `--force` (invariant 24, guardrails E1). A generated file has no local content worth keeping.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

import { sha256 } from '../project'
import { AGENTS_FILE, agentsPath } from '../manifest'
import type { Manifest } from '../manifest'
import { scanBlock, spliceBlock } from './block'
import { everRecorded } from './history'
import { unitPath } from './sibling'
import type { Unit } from './render'

export { AGENTS_FILE }

export type State = 'current' | 'missing' | 'stale' | 'edited'
/** `shadows`: an edited file at a shipped path that basalt never placed (no ledger digest), a file of the consumer's own. */
export type Item = Unit & { state: State; shadows: boolean }
export type Retired = { path: string; state: 'untouched' | 'edited' | 'gone' }
export type Plan = {
  items: Item[]
  retired: Retired[]
  /** The file the block lives in, relative to the install root (`manifest.agents`). */
  agents: string
  /** Generated files no longer placed that are still on disk (the shim, a hook file basalt alone filled). */
  drops: string[]
  /** `text` is the whole host after the splice; `''` deletes a host the block alone filled. */
  block: { state: Exclude<State, 'edited'>; text: string } | { error: string }
}

const readText = (root: string, path: string, repo: string): string | null => {
  try {
    return readFileSync(unitPath(root, repo, path), 'utf8')
  } catch {
    return null
  }
}

/** Whether `sync` wrote these bytes at `path`: the recorded digest, or one committed before it. */
type Wrote = (path: string, current: string, digest: string | undefined) => boolean

function stateOf(
  unit: Unit,
  current: string | null,
  digest: string | undefined,
  wrote: Wrote,
): State {
  if (current === null) return 'missing'
  if (current === unit.content) return 'current'
  return unit.generated === true || wrote(unit.path, current, digest) ? 'stale' : 'edited'
}

/** Reads the tree under `root`; writes nothing. A `null` block takes an existing one out. */
export function planSync(
  root: string,
  manifest: Manifest,
  units: Unit[],
  block: string | null,
  repo: string = root,
  drops: readonly string[] = [],
): Plan {
  const recorded = everRecorded(root)
  const wrote: Wrote = (path, current, digest) => {
    const hash = sha256(current)
    return hash === digest || recorded(path, hash)
  }
  const items = units.map((unit): Item => {
    const current = readText(root, unit.path, repo)
    const state = stateOf(unit, current, manifest.managed[unit.path], wrote)
    return {
      ...unit,
      state,
      shadows: state === 'edited' && manifest.managed[unit.path] === undefined,
    }
  })
  const wanted = new Set(units.map((unit) => unit.path))
  const retired = Object.entries(manifest.managed)
    .filter(([path]) => !wanted.has(path))
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([path, digest]): Retired => {
      const current = readText(root, path, repo)
      const state =
        current === null ? 'gone' : wrote(path, current, digest) ? 'untouched' : 'edited'
      return { path, state }
    })

  const dropped = drops.filter((path) => readText(root, path, repo) !== null)
  const agents = agentsPath(manifest)
  const host = readText(root, agents, repo) ?? ''
  const scan = scanBlock(host, agents)
  if (typeof scan === 'object' && 'error' in scan) {
    return { items, retired, agents, drops: dropped, block: scan }
  }
  if (block === null) {
    const text = scan === 'absent' ? host : cutBlock(host, scan)
    return {
      items,
      retired,
      agents,
      drops: dropped,
      block: { state: text === host ? 'current' : 'stale', text },
    }
  }
  const text = spliceBlock(host, scan, block)
  const state = scan === 'absent' ? 'missing' : text === host ? 'current' : 'stale'
  return { items, retired, agents, drops: dropped, block: { state, text } }
}

/** The host without the block and the blank lines around it; `''` when nothing else is left. */
function cutBlock(host: string, scan: { start: number; end: number }): string {
  const before = host.slice(0, scan.start).trimEnd()
  const after = host
    .slice(scan.end)
    .replace(/^\s*\n/, '')
    .trimEnd()
  const text = [before, after].filter((part) => part !== '').join('\n\n')
  return text === '' ? '' : `${text}\n`
}

/** What `sync` and `doctor` say for a consumer's own file that sits at a shipped path: the name is taken by the shipped layer. */
export function shadowNote(path: string): string {
  const kind = path.includes('/rules/') ? 'rule' : 'file'
  return `your file shadows a shipped ${kind}: rename it, then sync --force`
}

/** Every path a plan would change; `--check` is red on any, a locally edited file included. */
export function differences(plan: Plan): string[] {
  const how = { missing: 'missing', stale: 'out of date', edited: 'edited locally', current: '' }
  const lines = plan.items
    .filter((i) => i.state !== 'current')
    .map((i) => (i.shadows ? `${i.path}: ${shadowNote(i.path)}` : `${i.path}: ${how[i.state]}`))
  for (const r of plan.retired) {
    if (r.state !== 'gone')
      lines.push(`${r.path}: retired${r.state === 'edited' ? ' (edited locally)' : ''}`)
  }
  for (const path of plan.drops) lines.push(`${path}: no longer placed`)
  if ('state' in plan.block && plan.block.state !== 'current') {
    lines.push(`${plan.agents}: basalt block ${how[plan.block.state]}`)
  }
  return lines
}

export type Applied = { written: number; removed: number; left: string[]; manifest: Manifest }

/** The absolute path of a ledger `path`; one that resolves outside its base (`root`, or `repo` for `repo:`) is refused. */
function within(root: string, path: string, repo: string): string {
  const abs = unitPath(root, repo, path)
  const base = path.startsWith('repo:') ? repo : root
  if (relative(base, abs).startsWith('..')) throw new Error(`${path} resolves outside ${base}`)
  return abs
}

function put(root: string, path: string, content: string, repo: string): void {
  mkdirSync(dirname(within(root, path, repo)), { recursive: true })
  writeFileSync(within(root, path, repo), content)
}

/** Removes a file, then each parent directory it leaves empty, up to (not including) its base. */
function remove(root: string, path: string, repo: string): void {
  const base = resolve(path.startsWith('repo:') ? repo : root)
  rmSync(within(root, path, repo), { force: true })
  for (let dir = dirname(within(root, path, repo)); dir !== base; dir = dirname(dir)) {
    if (!existsSync(dir) || readdirSync(dir).length > 0) return
    rmdirSync(dir)
  }
}

/** Writes a plan with no block error. `force` finishes edited managed files and edited retired ones. */
export function applySync(
  root: string,
  manifest: Manifest,
  plan: Plan,
  force: boolean,
  repo: string = root,
): Applied {
  const next: Manifest = { ...manifest, managed: { ...manifest.managed } }
  const applied: Applied = { written: 0, removed: 0, left: [], manifest: next }
  for (const item of plan.items) {
    if (item.state === 'edited' && !force) applied.left.push(item.path)
    else {
      if (item.state !== 'current') {
        put(root, item.path, item.content, repo)
        applied.written++
      }
      if (item.generated !== true) next.managed[item.path] = sha256(item.content)
    }
  }
  for (const { path, state } of plan.retired) {
    if (state === 'edited' && !force) applied.left.push(path)
    else {
      if (state !== 'gone') {
        remove(root, path, repo)
        applied.removed++
      }
      delete next.managed[path]
    }
  }
  for (const path of plan.drops) {
    remove(root, path, repo)
    applied.removed++
  }
  if ('state' in plan.block && plan.block.state !== 'current') {
    if (plan.block.text === '') remove(root, plan.agents, repo)
    else put(root, plan.agents, plan.block.text, repo)
    applied.written++
  }
  return applied
}
