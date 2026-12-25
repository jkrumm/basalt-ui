/**
 * The wiring a monorepo install can get wrong while every placed file is current: whether a session
 * at the repo root is led to the app's AGENTS.md and DESIGN.md (part of check 6).
 */
import { existsSync } from 'node:fs'
import { relative, resolve } from 'node:path'

import { findRepoRoot } from '../project'
import { AGENTS_FILE, agentsPath, designPath } from '../manifest'
import type { Manifest } from '../manifest'
import { readText } from './types'

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Whether `text` names the repo-relative `path` (a link, a code span or bare), not a longer path ending in it. */
const names = (text: string, path: string): boolean =>
  new RegExp(`(?<![\\w./-])(?:\\./)?${escaped(path)}(?![\\w-])`).test(text)

/**
 * An agent that starts at the repo root reads the root AGENTS.md only, so an app's own AGENTS.md
 * and DESIGN.md below it are linked from there. A file at the repo root itself needs no link.
 */
export function rootLinkFindings(root: string, manifest: Manifest): string[] {
  const repo = findRepoRoot(root)
  const nested = [agentsPath(manifest), designPath(manifest)]
    .map((path) => resolve(root, path))
    .filter((abs) => existsSync(abs))
    .map((abs) => relative(repo, abs).replaceAll('\\', '/'))
    .filter((rel) => rel.includes('/') && !rel.startsWith('..'))
  if (nested.length === 0) return []
  const host = readText(repo, AGENTS_FILE)
  const unlinked = nested.filter((rel) => !names(host ?? '', rel))
  if (unlinked.length === 0) return []
  const links = unlinked.map((rel) => `[${rel}](${rel})`).join(' and ')
  const state = host === null ? 'is missing, so' : 'does not link'
  const what = host === null ? `nothing leads to ${unlinked.join(' and ')}` : unlinked.join(' and ')
  return [
    `the repo root ${AGENTS_FILE} ${state} ${what}: a session at the root never reads them; add a line outside any basalt block such as "Before you edit the app, read ${links}." (basalt-app setup: Root links)`,
  ]
}
