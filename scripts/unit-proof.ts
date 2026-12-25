#!/usr/bin/env bun
/**
 * What the last green `make test-fast` of this worktree proved, so the next one selects from the diff to it
 * (scripts/unit-select.ts `pickUnit`): the git tree of the working copy it ran and every test that was green on it,
 * run then or carried from the proof before. Untracked, in the worktree's own git directory.
 *
 * `--pick` writes it as pending, on the tree as it was picked, not as it is when the run ends; `bun
 * scripts/unit-proof.ts`, which the Makefile runs only after a green run, makes it the proof. A red run leaves the
 * proof of the earlier green tree, never one of its own. So does a run on a stale `dist`: `make test-fast` does not
 * build, and an app test green on the old one says nothing about this tree.
 */
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'

import { fresh } from './build-stamp'

export interface UnitProof {
  tree: string
  tests: readonly string[]
}

function git(root: string, args: string[], env: Record<string, string> = {}): string | null {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } })
  return r.status === 0 ? r.stdout.trim() : null
}

function path(root: string, name: string): string {
  return resolve(root, git(root, ['rev-parse', '--git-path', name]) ?? name)
}

/**
 * The tree of the working copy, untracked files included, written through a throwaway index. The throwaway index is a
 * copy of the real one, stamped with the real one's mtime: git then treats an entry recorded in the same timestamp tick
 * as the index as "racy" and hashes its file again, the rule it applies to its own index. A copy stamped with the
 * current time would hide that, and a same-size rewrite in that tick would keep the old blob.
 */
export function snapshot(root: string): string | null {
  const index = path(root, 'unit-proof.index')
  const own = path(root, 'index')
  try {
    // no index yet: the throwaway one starts empty and `add` hashes every file
    if (existsSync(own)) {
      copyFileSync(own, index)
      const { atime, mtime } = statSync(own)
      utimesSync(index, atime, mtime)
    }
    const env = { GIT_INDEX_FILE: index }
    if (git(root, ['add', '-A'], env) === null) return null
    return git(root, ['write-tree'], env)
  } finally {
    rmSync(index, { force: true })
  }
}

const PROOF = 'unit-proof.json'
const PENDING = 'unit-proof.pending.json'

/** The proof on record, null when there is none or git no longer holds its tree. */
export function readProof(root: string): UnitProof | null {
  const file = path(root, PROOF)
  if (!existsSync(file)) return null
  try {
    const proof = JSON.parse(readFileSync(file, 'utf8')) as UnitProof
    return git(root, ['cat-file', '-e', `${proof.tree}^{tree}`]) === null ? null : proof
  } catch {
    return null
  }
}

/** Replaces what is pending; null drops it, so a run that records nothing cannot prove an earlier pick. */
export function writePending(root: string, proof: UnitProof | null): void {
  const file = path(root, PENDING)
  if (proof) writeFileSync(file, JSON.stringify(proof))
  else rmSync(file, { force: true })
}

/** What `--record` leaves pending: the pick, or nothing when `dist` was not built from this tree. */
export function recordPick(
  root: string,
  proof: UnitProof | null,
  env: NodeJS.ProcessEnv = process.env,
): void {
  // fresh() cuts its paths against an absolute root
  writePending(root, fresh(resolve(root), env) ? proof : null)
}

export function prove(root: string): void {
  const pending = path(root, PENDING)
  if (existsSync(pending)) renameSync(pending, path(root, PROOF))
}

if (import.meta.main) prove(process.cwd())
