import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { shadowNote } from '../packages/basalt-ui/src/cli/sync/engine'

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
  // build-stamp.ts --fresh never trusts a stamp under CI: the recipe keeps its build step whatever the tree's stamp says
  env.CI = '1'
  if (path !== undefined) env.PATH = path
  const out = spawnSync('make', ['-n', target, ...args], { cwd: ROOT, encoding: 'utf8', env })
  if (out.status !== 0) throw new Error(`make -n ${target} failed: ${out.stderr}`)
  return out.stdout
}

function unwrapped(slot: string, role: string): number | null {
  const env = { ...process.env, MAKEFLAGS: '', FACTORY_SLOT_ACTIVE: slot, FACTORY_ROLE: role }
  return spawnSync('make', ['--no-print-directory', 'check-unwrapped'], { cwd: ROOT, env }).status
}

const BROWSER_SUITES: readonly [string, RegExp][] = [
  ['layout', /test:layout|tests\/layout\/bunfig\.toml|layout-parts\.ts/],
  ['quality matrix', /tests\/quality\/matrix/],
  ['Astro matrix', /playground-astro\/scripts\/(measure|site-pages)\.ts/],
]

describe('the check tiers', () => {
  test('check-fast runs the reached unit tests and no browser suite', () => {
    const fast = recipes('check-fast')
    expect(fast).toContain('scripts/unit-test.ts --changed')
    for (const [suite, pattern] of BROWSER_SUITES)
      expect({ suite, runs: pattern.test(fast) }).toEqual({ suite, runs: false })
  })

  // no CI runner can run it (it opens the app's window on a logged-in Mac), so both local gates call it
  test('check-fast and check run both parts of the Tauri scaffold check, the window one on this Mac', () => {
    const step = recipes('check-tauri')
    expect(step).toContain('scripts/tauri-select.ts --base origin/master')
    expect(step).toContain('tauri-scaffold-check.sh wry --headless')
    expect(step).toContain('tauri-scaffold-check.sh wry --window')
    for (const target of ['check-fast', 'check'])
      expect(recipes(target)).toContain('scripts/tauri-select.ts')
    expect(readFileSync(join(ROOT, 'Makefile'), 'utf8')).toMatch(
      /^tauri-window-slot = .*factory slot run --mac --name/m,
    )
  })

  test('check-fast runs its cheap gates before the unit step, so a red there costs no unit run', () => {
    const fast = recipes('check-fast')
    const unit = fast.indexOf('scripts/unit-test.ts --changed')
    expect(unit).toBeGreaterThan(-1)
    for (const gate of [
      'check-coverage.ts',
      'check-agent-doc-drift.ts',
      'sync --force > /dev/null',
    ]) {
      const at = fast.indexOf(gate)
      expect({ gate, before: at > -1 && at < unit }).toEqual({ gate, before: true })
    }
  })

  test('check-fast runs its static gates beside the byte budgets and unit tests, each red still red', () => {
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    expect(makefile).toMatch(/^check-fast-side: check-fast-static check-fast-unit$/m)
    expect(makefile).toMatch(
      /\$\(MAKE\) --no-print-directory -k \$\(SIDE_BY_SIDE\) check-fast-side$/m,
    )
    // the two that take slots keep their order
    expect(makefile).toMatch(/^check-fast-unit: check-fast-budgets$/m)
    expect(makefile).toMatch(/^SIDE_BY_SIDE = .*,-j3 /m)
  })

  test('check-fast runs its one-second gates in front of the build', () => {
    const fast = recipes('check-fast')
    const build = fast.indexOf('cd packages/basalt-ui && bun run build')
    for (const gate of [
      'bun run fmt:check',
      'bun run check-literals',
      'check-legacy-names.ts',
      'check-coverage.ts',
    ]) {
      const at = fast.indexOf(gate)
      expect({ gate, before: at > -1 && at < build }).toEqual({ gate, before: true })
    }
  })

  test('the static gates leave out what the one-second gates have run, and make check runs it all', () => {
    const fast = recipes('check-fast')
    const later = recipes('check-pre-static') + recipes('check-gates')
    expect(recipes('check-static')).not.toContain('bun run pre:first')
    for (const [once, whole] of [
      ['bun run fmt:check', 'bun run pre:first'],
      ['bun run check-literals', 'bun run pre:first'],
      ['check-coverage.ts --check', 'check-coverage.ts --check'],
    ] as const) {
      expect({ once, runs: fast.split(once).length - 1 }).toEqual({ once, runs: 1 })
      expect(later).toContain(whole)
    }
    for (const gate of ['bun run check-test-waits', 'bun run check-budgets'])
      expect(fast).toContain(gate)
  })

  // bun lint and bun check take seconds: they queue for no slot and run once
  test('check-fast runs lint and the type checks once, after the build and before the static gates', () => {
    const fast = recipes('check-fast')
    const lint = fast.indexOf('bun run lint')
    expect(lint).toBeGreaterThan(fast.indexOf('cd packages/basalt-ui && bun run build'))
    expect(lint).toBeLessThan(fast.indexOf('bun run check-budgets'))
    for (const script of ['bun run lint', 'bun run types:bun'])
      expect({ script, runs: fast.split(script).length - 1 }).toEqual({ script, runs: 1 })
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    expect(makefile).not.toMatch(/call slot,[^\n]*check-lint-types/)
    expect(recipes('check-static')).toContain('bun run lint')
    expect(recipes('check-static')).toContain('bun run types:bun')
  })

  test('check runs lint and the type checks', () => {
    const full = recipes('check')
    expect(full).toContain('bun run lint')
    expect(full).toContain('bun run types:bun')
  })

  test('the static gates run the budgets and the app doctors before the later ones', () => {
    const step = recipes('check-static')
    const rest = step.indexOf('bun run pre:rest')
    for (const gate of ['bun run check-budgets', 'sync --force > /dev/null']) {
      const at = step.indexOf(gate)
      expect({ gate, before: at > -1 && at < rest }).toEqual({ gate, before: true })
    }
  })

  // check-fast-side's -j3 reaches check-static through its job server: without these the gates run at once
  test('the static gates run one after another under the job server of check-fast', () => {
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    expect(makefile).toMatch(
      /^ifneq \(\$\(filter check-static,\$\(MAKECMDGOALS\)\),\)\n\.NOTPARALLEL:\nendif$/m,
    )
    // a make of its own takes the job server again, so the two doctors are a line each
    expect(makefile).not.toMatch(/\$\(MAKE\)[^\n]*playground-doctor expression-doctor/)
  })

  // the app doctors force-sync, so they refuse a shadowing file by the words of sync --check: a reworded note would fail open
  test('the app doctors grep the words shadowNote prints', () => {
    const phrase = 'shadows a shipped'
    expect(shadowNote('.claude/rules/a.md')).toContain(phrase)
    expect(recipes('playground-doctor')).toContain(`grep '${phrase}'`)
  })

  // inside an outer slot the whole check is one run, and a red anywhere books all of it as failed
  test('check-fast refuses a lead that wraps it in a slot, and nobody else', () => {
    expect(recipes('check-fast')).toContain('check-fast takes its own test slots')
    expect(unwrapped('1', 'lead')).not.toBe(0)
    expect(unwrapped('', 'lead')).toBe(0)
    expect(unwrapped('1', '')).toBe(0)
  })

  test('check-fast runs no pack test', () => {
    expect(recipes('check-fast')).not.toContain('check-pack')
    expect(recipes('check-fast')).not.toContain('pack-test')
    expect(recipes('check-pack')).toContain('bun run pack-test')
  })

  // in a slot these gates queued for hours a week, and the factory runs one step of an attempt at a time: they take none, so
  // they run beside the steps that do
  test('the static gates take no slot and are no declared step', () => {
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    expect(makefile).not.toMatch(/call slot,[^\n]*check-static/)
    expect(recipes('check-fast')).toContain('bun run check-budgets')
    expect(recipes('check-static')).not.toContain('slot run')
    expect(readFileSync(join(ROOT, 'project.yaml'), 'utf8')).not.toContain('check-static')
  })

  // The factory places whatever command is slotted under a declared step's name, and the step host returns no file.
  test('the pack slot takes only its verdict-only target', () => {
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    // one caller (check): a caller that loses its slot fails here
    const taken = [...makefile.matchAll(/\$\(call slot,pack\)([^;\n]*)/g)]
    expect(taken.map(([, command]) => command?.trim())).toEqual([
      '$(MAKE) --no-print-directory check-pack',
    ])
  })

  // a step host returns no app build, and the layout suite serves one that lies there instead of building it
  test('check-fast removes the old app builds before the static gates', () => {
    const fast = recipes('check-fast')
    const removed = fast.indexOf('rm -rf apps/playground/dist apps/expression/dist')
    expect(removed).toBeGreaterThan(-1)
    expect(fast.indexOf('bun run check-budgets')).toBeGreaterThan(removed)
  })

  // nothing in check-fast reads an app build, and CI's checks and gate jobs build both
  test('check-fast builds no app, check and CI do', () => {
    const app = /bun --filter @basalt-ui\/(playground|expression) build/
    expect(recipes('check-fast')).not.toMatch(app)
    expect(recipes('check-pre')).toMatch(app)
    expect(recipes('ci-gate')).toMatch(app)
  })

  test('check-fast builds the package here, before the static gates read its dist', () => {
    const fast = recipes('check-fast')
    const build = fast.indexOf('cd packages/basalt-ui && bun run build')
    expect(build).toBeGreaterThan(-1)
    expect(fast.indexOf('bun run check-budgets')).toBeGreaterThan(build)
  })

  test('check runs the pack test whole', () => {
    const full = recipes('check')
    expect(full).toContain('bun run pack-test')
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

  // A whole browser run is about an hour of test slots, so a slotted `check` and `layout` run the selections CI's pull request run runs.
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
      expect(full).not.toContain('--all')
      const layout = recipes('layout', [], path)
      expect(layout).toContain('scripts/layout-select.ts')
      expect(layout).not.toContain('--all')
      expect(recipes('layout', ['CHECK_WHOLE=1'], path)).toContain('layout-parts.ts --bail --all')
    } finally {
      rmSync(bin, { recursive: true, force: true })
    }
  })

  // build, gates and playground-builds are one label each, declared as remote steps: a label slotted under two targets, or
  // undeclared, is placed by no declaration, and the build's writes name what a later step reads
  test('build, gates and playground-builds each take one label and one declared remote step', () => {
    const makefile = readFileSync(join(ROOT, 'Makefile'), 'utf8')
    const lines = readFileSync(join(ROOT, 'project.yaml'), 'utf8').split('\n')
    for (const [label, target] of [
      ['build', 'check-build'],
      ['gates', 'check-gates'],
      ['playground-builds', 'check-playground-builds'],
    ] as const) {
      const taken = [...makefile.matchAll(new RegExp(`\\$\\(call slot,${label}\\)([^;\\n]*)`, 'g'))]
      expect({ label, callers: taken.length }).toEqual({ label, callers: 1 })
      expect(taken[0]?.[1]?.trim()).toBe(`$(MAKE) --no-print-directory ${target}`)
      const at = lines.indexOf(`  ${label}:`)
      const body: string[] = []
      for (let i = at + 1; i < lines.length && lines[i]?.startsWith('    '); i++)
        body.push(lines[i] ?? '')
      const step = body.join('\n')
      expect({
        label,
        declared: step.includes(`make: ${target}`) && step.includes('remote: true'),
      }).toEqual({
        label,
        declared: true,
      })
      // the paths a later step reads back from the step host, named in writes
      const returned =
        label === 'build'
          ? ['packages/basalt-ui/dist', 'packages/basalt-ui/llms.txt']
          : label === 'playground-builds'
            ? [
                'apps/playground/dist',
                'apps/expression/dist',
                'apps/playground/.basalt/sources.css',
                'apps/expression/.basalt/sources.css',
              ]
            : []
      const at2 = step.indexOf('writes:')
      const listed = at2 < 0 ? '' : step.slice(at2, step.indexOf(']', at2) + 1)
      expect({ label, missing: returned.filter((path) => !listed.includes(path)) }).toEqual({
        label,
        missing: [],
      })
    }
  })
})
