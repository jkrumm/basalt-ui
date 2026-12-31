/**
 * Tauri pins older than the ones `init --tauri` writes. A warning of check 3, never a failure: the
 * app's `src-tauri/` is its own, so nothing else reports a release it has not taken.
 */
import { relative, resolve } from 'node:path'

import { workspaceAbove } from '../init/tauri'
import { TAURI_API, TAURI_CLI } from '../init/tauri-target'
import { parseBase } from '../peers'
import { compareVersions, readText } from './types'

/** A `package.json`'s directory and what it declares. */
type Declared = { dir: string; deps: Record<string, string> }

/** A Cargo dependency line: its crate, and the version or `workspace = true` it declares. */
type CrateDep = { section: string; name: string; version: string | null; workspace: boolean }

const DEPS_SECTION = /(?:^|[.-])dependencies$/
const DEPS_SUBTABLE = /(?:^|[.-])dependencies\.([\w-]+)$/

function crateDeps(toml: string): CrateDep[] {
  const found: CrateDep[] = []
  let section = ''
  for (const line of toml.split('\n')) {
    const header = /^\s*\[([^\]]*(?:\][^\]]*)*?)\]\s*(?:#.*)?$/.exec(line)
    if (header) {
      section = header[1] ?? ''
      continue
    }
    const entry = /^\s*([\w-]+)(?:\.(version|workspace))?\s*=\s*(.*)$/.exec(line)
    if (entry === null) continue
    const [, key = '', dotted, value = ''] = entry
    const table = DEPS_SUBTABLE.exec(section)?.[1]
    // `[dependencies.tauri]` names the crate in the header and its keys below.
    if (table !== undefined && key !== 'version' && key !== 'workspace') continue
    if (table === undefined && !DEPS_SECTION.test(section)) continue
    const field = table === undefined ? dotted : key
    const version =
      field === 'version' || (field === undefined && value.startsWith('"'))
        ? /^"([^"]*)"/.exec(value)?.[1]
        : /\bversion\s*=\s*"([^"]*)"/.exec(value)?.[1]
    const workspace =
      field === 'workspace' ? value.startsWith('true') : /\bworkspace\s*=\s*true\b/.test(value)
    found.push({ section, name: table ?? key, version: version ?? null, workspace })
  }
  return found
}

/** The lowest version a requirement admits, its missing parts zero; null when it names none. */
function lowest(spec: string): string | null {
  const bare = spec.replace(/^\s*(?:[=^~]|>=)?\s*/, '')
  const parsed = parseBase(bare)
  if (parsed === null) return null
  const pre = /^v?[\d.]+(-[0-9A-Za-z.-]+)/.exec(bare)?.[1] ?? ''
  return `${parsed.base.join('.')}${pre}`
}

const prerelease = (version: string): string => version.slice(version.indexOf('-') + 1)

/** `compareVersions`, then the prerelease tails: `alpha.9` is older than `alpha.10`. */
function isOlder(version: string, shipped: string): boolean {
  const order = compareVersions(version, shipped)
  if (order !== 0) return order < 0
  return (
    version.includes('-') &&
    prerelease(version).localeCompare(prerelease(shipped), 'en', { numeric: true }) < 0
  )
}

/** `[workspace.dependencies]` of the Cargo workspace `init` would join from `dir`. */
function workspaceDeps(root: string, dir: string): CrateDep[] {
  const manifest = workspaceAbove(dir, root)?.manifest ?? ''
  return crateDeps(manifest).filter((d) => d.section.startsWith('workspace.'))
}

/** One line per `tauri` or `@tauri-apps` pin older than the shipped one. */
export function tauriPinWarnings(
  root: string,
  pkgRoot: string,
  packages: readonly Declared[],
): string[] {
  const warnings: string[] = []
  const check = (name: string, spec: string, shipped: string, file: string): void => {
    const version = lowest(spec)
    if (version === null) {
      warnings.push(`${file}: cannot compare ${name} "${spec}" with the shipped ${shipped}`)
    } else if (isOlder(version, shipped)) {
      warnings.push(`${file}: ${name} ${spec} is older than the shipped ${shipped}`)
    }
  }
  const shown = (dir: string, file: string): string => relative(root, resolve(dir, file))

  for (const { dir, deps } of packages) {
    for (const { name, version } of [TAURI_CLI, TAURI_API]) {
      const spec = deps[name]
      if (spec !== undefined) check(name, spec, version, shown(dir, 'package.json'))
    }
  }

  const apps = packages.flatMap(({ dir }) => {
    const manifest = readText(dir, 'src-tauri/Cargo.toml')
    return manifest === null ? [] : [{ dir, manifest }]
  })
  if (apps.length === 0) return warnings
  const template = readText(pkgRoot, 'agent/templates/tauri/Cargo.toml.tpl')
  if (template === null) return [...warnings, 'the shipped Cargo.toml.tpl is unreadable']
  const shipped = new Map(
    crateDeps(template).flatMap(({ name, version }) => {
      const pin = version === null ? null : lowest(version)
      return name.startsWith('tauri') && pin !== null ? [[name, pin] as const] : []
    }),
  )
  for (const { dir, manifest } of apps) {
    const file = shown(dir, 'src-tauri/Cargo.toml')
    for (const dep of crateDeps(manifest)) {
      const pin = shipped.get(dep.name)
      if (pin === undefined) continue
      if (dep.version !== null) check(dep.name, dep.version, pin, file)
      else if (dep.workspace) {
        const inherited = workspaceDeps(root, dir).find((d) => d.name === dep.name)
        if (inherited === undefined) {
          warnings.push(
            `${file}: ${dep.name} is inherited from a workspace that does not declare it`,
          )
        } else if (inherited.version !== null) {
          check(dep.name, inherited.version, pin, `${file} (workspace)`)
        }
      }
    }
  }
  // A crate is often declared twice, in `dependencies` and `dev-dependencies`.
  return [...new Set(warnings)]
}
