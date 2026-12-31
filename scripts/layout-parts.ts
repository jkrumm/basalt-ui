#!/usr/bin/env bun
/**
 * The parts of a local layout run (`make layout`, `make layout-fast`), one command per line. The Makefile runs each in a test
 * slot of its own: a slot lasts 30 minutes and the layout files, the harness and the browser tier together take longer, so one
 * slot around all of them ended at the timeout with nothing proven. A green part is answered at once on a rerun of the same tree.
 *
 *   bun scripts/layout-parts.ts [--bail] <file>...
 *   bun scripts/layout-parts.ts [--bail] --all
 *
 * The layout files are packed by CI's measured seconds (scripts/ci-weights.json), in parts of about PART_SECONDS, each run as
 * scripts/ci-lanes.ts local; the harness is one part, then each shard of the browser tier. A part with the earliest of the given
 * files runs first, so the file that failed last still does.
 */
import { readFileSync } from 'node:fs'

import { browserRuns } from '../packages/basalt-ui/scripts/test-browser'
import { localLanes } from './ci-lanes'
import { LAYOUT, listLayoutTests, packLayout } from './ci-plan'
import type { Weights } from './ci-plan'

/** CI seconds of layout files a part holds. A loaded mini or step host takes up to 1.8 times as long (docs/validation.md). */
export const PART_SECONDS = 480

export function layoutParts(files: readonly string[], weights: Weights, bail: boolean): string[] {
  const total = packLayout(files, weights, 1)[0]?.seconds ?? 0
  const parts = localLanes(files, weights, Math.max(1, Math.ceil(total / PART_SECONDS)))
  const flag = bail ? ' --bail' : ''
  return [
    ...parts.map((part) => `bun scripts/ci-lanes.ts local${flag} ${part.files.join(' ')}`),
    `bun run test:layout:harness${flag}`,
    ...browserRuns(bail ? ['--bail=1'] : [], []).map(
      (args) => `bun run test:browser ${args.join(' ')}`,
    ),
  ]
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const files = args.includes('--all')
    ? listLayoutTests(LAYOUT)
    : args.filter((arg) => !arg.startsWith('--'))
  if (files.length === 0) throw new Error('layout-parts: no layout file')
  const { layout } = JSON.parse(readFileSync('scripts/ci-weights.json', 'utf8')) as {
    layout: Weights
  }
  console.log(layoutParts(files, layout, args.includes('--bail')).join('\n'))
}
