import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { layoutParts, PART_SECONDS } from './layout-parts'

const files = Array.from({ length: 20 }, (_, n) => `tests/${n}.layout.test.ts`)
const weights = Object.fromEntries(files.map((file) => [file, 100]))
const lanes = (parts: string[]) => parts.filter((part) => part.includes('ci-lanes.ts'))
const filesOf = (part: string) => part.split(' ').filter((word) => word.endsWith('.layout.test.ts'))

describe('layoutParts', () => {
  test('keeps every file, in parts of at most PART_SECONDS plus one file', () => {
    const parts = lanes(layoutParts(files, weights, false))
    expect(parts.length).toBe(Math.ceil(2000 / PART_SECONDS))
    for (const part of parts)
      expect(filesOf(part).length * 100).toBeLessThanOrEqual(PART_SECONDS + 100)
    expect(parts.flatMap(filesOf).toSorted()).toEqual(files.map((file) => `./${file}`).toSorted())
  })

  test('runs the part with the first given file first', () => {
    const first = lanes(layoutParts(files.toReversed(), weights, false))[0] ?? ''
    expect(filesOf(first)).toContain('./tests/19.layout.test.ts')
  })

  test('then the harness and the browser tier, a shard a part', () => {
    const rest = layoutParts(files.slice(0, 1), weights, true).slice(1)
    expect(rest).toEqual([
      'bun run test:layout:harness --bail',
      ...[1, 2, 3, 4, 5, 6].map((n) => `bun run test:browser --bail=1 --shard=${n}/6`),
    ])
  })
})

// the recipe itself, with a `factory` that records each slot and fails the second one
describe('make layout', () => {
  test('takes one slot a part and stops at the first red one', () => {
    const bin = mkdtempSync(join(tmpdir(), 'fake-factory-'))
    try {
      const calls = join(bin, 'calls')
      writeFileSync(
        join(bin, 'factory'),
        `#!/bin/sh\necho "$*" >> '${calls}'\n[ "$(wc -l < '${calls}')" -lt 2 ] || exit 7\n`,
        { mode: 0o755 },
      )
      const env = { ...process.env, MAKEFLAGS: '', PATH: `${bin}:${process.env['PATH'] ?? ''}` }
      const run = spawnSync('make', ['-o', 'browser-shell', 'layout', 'CHECK_WHOLE=1'], {
        cwd: join(import.meta.dir, '..'),
        env,
        encoding: 'utf8',
      })
      expect(run.status).not.toBe(0)
      const slots = readFileSync(calls, 'utf8').trim().split('\n')
      expect(slots).toHaveLength(2)
      for (const slot of slots)
        expect(slot).toStartWith(
          'slot run --name basalt-ui layout -- bun scripts/ci-lanes.ts local',
        )
    } finally {
      rmSync(bin, { recursive: true, force: true })
    }
  })
})
