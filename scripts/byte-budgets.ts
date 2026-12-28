#!/usr/bin/env bun
/**
 * `make check-fast`'s read of the byte budgets CI alone used to judge: the Astro matrix's (gzip JavaScript and CSS per
 * part, family and island runtime) and basalt-ui.com's (apps/marketing/site-budgets.json). It measures what CI measures,
 * on the same code, without pictures, LCP or layout shift, and only when the branch can move a byte: the parts
 * `scripts/matrix-select.ts --astro` picks (every part for a source change of the package, whose sheets load on every page),
 * the site when it or the package's build inputs changed. Both run even when the first is red, so one run names every breach.
 *
 *   bun scripts/byte-budgets.ts [--base <ref>]   (default origin/master)
 */
import { spawnSync } from 'node:child_process'

/** Paths whose change can move a byte of basalt-ui.com: the site, the package it is built on, the installed tree. */
const SITE_INPUTS = /^(apps\/marketing\/|packages\/basalt-ui\/(src\/|package\.json$)|bun\.lock$)/
const NO_BYTES = /\.test\.tsx?$|\.md$/

export function siteTouched(changed: readonly string[]): boolean {
  return changed.some((file) => SITE_INPUTS.test(file) && !NO_BYTES.test(file))
}

/** The make arguments of each budget read, from matrix-select's answer and the branch's changed files. */
export function byteReads(pick: string, changed: readonly string[]): string[][] {
  const parts = /^ASTRO_PARTS=(\S+)/.exec(pick)?.[1]
  if (parts === undefined && pick !== 'skip')
    throw new Error(`byte-budgets: unreadable matrix selection: ${pick}`)
  return [
    ...(parts === undefined || parts === 'none'
      ? []
      : [['check-astro-bytes', `ASTRO_PARTS=${parts}`]]),
    ...(siteTouched(changed) ? [['check-site-bytes']] : []),
  ]
}

/** A command's stdout; a failure throws, so an unreadable tree never reads as no change. */
function output(cmd: string, args: readonly string[]): string {
  const run = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
  if (run.status !== 0) throw new Error(`byte-budgets: ${cmd} ${args.join(' ')} failed`)
  return run.stdout.trim()
}

if (import.meta.main) {
  const flag = process.argv.indexOf('--base')
  const base = flag > -1 ? process.argv[flag + 1]! : 'origin/master'
  const mergeBase = output('git', ['merge-base', base, 'HEAD'])
  const changed = [
    output('git', ['diff', '--name-only', mergeBase]),
    output('git', ['ls-files', '--others', '--exclude-standard']),
  ]
    .join('\n')
    .split('\n')
    .filter(Boolean)
  const pick = output('bun', ['scripts/matrix-select.ts', '--astro', '--base', base])
  const reads = byteReads(pick, changed)
  if (reads.length === 0)
    console.log('byte-budgets: the branch can move no byte of the Astro matrix or the site')
  const slotted = Bun.which('factory') !== null
  let red = false
  for (const [target, ...vars] of reads) {
    const make = ['make', '--no-print-directory', target!, ...vars]
    const [cmd, ...args] = slotted
      ? [
          'factory',
          'slot',
          'run',
          '--name',
          `basalt-ui ${target!.replace('check-', '')}`,
          '--',
          ...make,
        ]
      : make
    red = spawnSync(cmd!, args, { stdio: 'inherit' }).status !== 0 || red
  }
  process.exit(red ? 1 : 0)
}
