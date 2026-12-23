#!/usr/bin/env bun
/**
 * `bun run test:browser`: the Vitest browser tier as consecutive `--shard` processes, each its own vite and browser.
 * One process over the whole tier holds every file's frames in one renderer and passes the 2048 MiB step budget
 * (docs/validation.md § The browser tier). The sharding lives here, not in the Makefile, so a run by hand is bounded too.
 * A caller's `--shard` (CI's `browser` jobs) or a test file filter runs once, as given. BROWSER_SHARDS=1 is one process.
 */
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

const PACKAGE = join(import.meta.dirname, '..')
const TIER = join(PACKAGE, 'tests/browser')
const SHARDS = 6

/** The argument list of each vitest run: `args` once, or once per shard. */
export function browserRuns(args: string[], files: string[], shards = SHARDS): string[][] {
  // Vitest's own filter rule, a substring of the file's path; a bare number is a flag's value (`--bail 1`).
  const isFileFilter = (arg: string): boolean => {
    const filter = arg.replace(/^\.\//, '').replace(/:\d+$/, '')
    return !arg.startsWith('-') && !/^\d+$/.test(arg) && files.some((file) => file.includes(filter))
  }
  if (shards <= 1 || args.some((arg) => arg.startsWith('--shard') || isFileFilter(arg)))
    return [args]
  return Array.from({ length: shards }, (_, n) => [...args, `--shard=${n + 1}/${shards}`])
}

function run(args: string[]): void {
  const { status } = spawnSync('bun', args, { cwd: PACKAGE, stdio: 'inherit' })
  if (status !== 0) process.exit(status ?? 1)
}

if (import.meta.main) {
  const files = readdirSync(TIER)
    .filter((name) => name.includes('.browser.test.'))
    .map((name) => join(TIER, name))
  const shards = Math.trunc(Number(process.env['BROWSER_SHARDS'])) || SHARDS
  run(['./tests/layout/fixture/tailwind-precompile.ts'])
  for (const args of browserRuns(process.argv.slice(2), files, shards))
    run(['x', 'vitest', 'run', '--config=./tests/browser/vitest.config.ts', ...args])
}
