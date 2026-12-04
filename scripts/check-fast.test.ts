import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * `make check-fast` is the lead's check and runs after every change a lead authors, in the mini's test slots. The
 * browser suites belong to the pull request's CI run (scripts/ci-plan.ts), which `make merge-guard` demands green on the
 * exact head: one of them back in `check-fast` proves the same head twice. `make -n` prints the recipes, sub-makes too.
 */
const ROOT = new URL('..', import.meta.url).pathname

function recipes(target: string, args: readonly string[] = [], path = process.env.PATH): string {
  // a make that runs this suite hands its flags and overrides down in these
  const env = { ...process.env }
  for (const name of [
    'MAKEFLAGS',
    'MFLAGS',
    'MAKELEVEL',
    'MAKEOVERRIDES',
    'CI_SPLIT',
    'CHECK_WHOLE',
  ])
    delete env[name]
  // make -n still runs a recipe line that calls $(MAKE), the slot run in front of it included: never queue for a slot here
  env.FACTORY_SLOT_ACTIVE = '1'
  if (path !== undefined) env.PATH = path
  const out = spawnSync('make', ['-n', target, ...args], { cwd: ROOT, encoding: 'utf8', env })
  if (out.status !== 0) throw new Error(`make -n ${target} failed: ${out.stderr}`)
  return out.stdout
}

const BROWSER_SUITES: readonly [string, RegExp][] = [
  ['layout', /test:layout|tests\/layout\/bunfig\.toml/],
  ['quality matrix', /tests\/quality\/matrix/],
  ['Astro matrix', /playground-astro\/scripts\/(measure|site-pages)\.ts/],
]

describe('the check tiers', () => {
  test('check-fast runs the reached unit tests and no browser suite', () => {
    const fast = recipes('check-fast')
    expect(fast).toContain('scripts/unit-test.ts --changed')
    expect(fast).toContain('check-pack')
    for (const [suite, pattern] of BROWSER_SUITES)
      expect({ suite, runs: pattern.test(fast) }).toEqual({ suite, runs: false })
  })

  test('check-fast runs its cheap gates before the unit step, so a red there costs no unit run', () => {
    const fast = recipes('check-fast')
    const unit = fast.indexOf('scripts/unit-test.ts --changed')
    expect(unit).toBeGreaterThan(-1)
    for (const gate of [
      'check-coverage.ts',
      'check-agent-doc-drift.ts',
      'check-contract-frozen.ts',
      'guard-completeness.ts',
      'sync > /dev/null',
    ]) {
      const at = fast.indexOf(gate)
      expect({ gate, before: at > -1 && at < unit }).toEqual({ gate, before: true })
    }
  })

  test('check-fast runs the pack test only when scripts/pack-select.ts says the diff can change the tarball', () => {
    expect(recipes('check-fast')).toContain('check-pack-fast')
    expect(recipes('check-pack-fast')).toContain('scripts/pack-select.ts')
    expect(recipes('check-pack')).toContain('bun run pack-test')
  })

  // The factory places whatever command is slotted under a declared step's name, and the step host returns no file.
  test('the static and pack slots take only their verdict-only targets', () => {
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    // one caller of static (check-fast), two of pack (check, check-pack-fast): a caller that loses its slot fails here
    for (const [slot, target, callers] of [
      ['static', 'check-static', 1],
      ['pack', 'check-pack', 2],
    ] as const) {
      const taken = [...makefile.matchAll(new RegExp(`\\$\\(call slot,${slot}\\)([^;\\n]*)`, 'g'))]
      expect({ slot, callers: taken.length }).toEqual({ slot, callers })
      for (const [, command] of taken)
        expect(command?.trim()).toBe(`$(MAKE) --no-print-directory ${target}`)
    }
  })

  // a step host returns no app build, and the layout suite serves one that lies there instead of building it
  test('check-fast removes the old app builds before the static step', () => {
    const fast = recipes('check-fast')
    const removed = fast.indexOf('rm -rf apps/playground/dist apps/expression/dist')
    expect(removed).toBeGreaterThan(-1)
    expect(fast.indexOf('bun run pre:static')).toBeGreaterThan(removed)
  })

  test('check-fast builds the package here, before the static step reads its dist', () => {
    const fast = recipes('check-fast')
    const build = fast.indexOf('cd packages/basalt-ui && bun run build')
    expect(build).toBeGreaterThan(-1)
    expect(fast.indexOf('bun run pre:static')).toBeGreaterThan(build)
  })

  test('check runs the pack test whole', () => {
    const full = recipes('check')
    expect(full).toContain('bun run pack-test')
    expect(full).not.toContain('pack-select')
  })

  test('check runs every browser suite whole when asked, and where no factory slot is installed', () => {
    // the directories without a factory, with make itself kept on the path wherever it lives
    const bin = mkdtempSync(join(tmpdir(), 'no-factory-'))
    try {
      const make = spawnSync('sh', ['-c', 'command -v make'], { encoding: 'utf8' }).stdout.trim()
      symlinkSync(make, join(bin, 'make'))
      const kept = (process.env.PATH ?? '')
        .split(':')
        .filter((dir) => !existsSync(join(dir, 'factory')))
      const noFactory = [bin, ...kept].join(':')
      for (const full of [recipes('check', ['CHECK_WHOLE=1']), recipes('check', [], noFactory)]) {
        for (const [suite, pattern] of BROWSER_SUITES)
          expect({ suite, runs: pattern.test(full) }).toEqual({ suite, runs: true })
        expect(full).toContain('QUALITY_MATRIX=sampled')
        expect(full).toContain('ASTRO_PARTS=all')
      }
    } finally {
      rmSync(bin, { recursive: true, force: true })
    }
  })

  // A slot lasts 30 minutes and the whole layout suite takes 18 to 53: a whole run in a slot ends at the timeout
  // with nothing proven, so a slotted `check` and `layout` run the selections CI's pull request run runs.
  test('check and layout run the selected browser suites where a factory slot is installed', () => {
    const bin = mkdtempSync(join(tmpdir(), 'fake-factory-'))
    try {
      writeFileSync(join(bin, 'factory'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
      const path = `${bin}:${process.env.PATH ?? ''}`
      const full = recipes('check', [], path)
      expect(full).toContain('layout-fast')
      expect(full).toContain('QUALITY_MATRIX=reached')
      expect(full).not.toContain('QUALITY_MATRIX=sampled')
      expect(full).not.toContain('ASTRO_PARTS=all')
      expect(full).not.toContain('test:layout ')
      const layout = recipes('layout', [], path)
      expect(layout).toContain('scripts/layout-select.ts')
      expect(layout).not.toContain('test:layout ')
      expect(recipes('layout', ['CHECK_WHOLE=1'], path)).toContain('test:layout')
    } finally {
      rmSync(bin, { recursive: true, force: true })
    }
  })
})
