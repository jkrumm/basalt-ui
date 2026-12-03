import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'

/**
 * `make check-fast` is the lead's check and runs after every change a lead authors, in the mini's test slots. The
 * browser suites belong to the pull request's CI run (scripts/ci-plan.ts), which `make merge-guard` demands green on the
 * exact head: one of them back in `check-fast` proves the same head twice. `make -n` prints the recipes, sub-makes too.
 */
const ROOT = new URL('..', import.meta.url).pathname

function recipes(target: string): string {
  // a make that runs this suite hands its flags and overrides down in these
  const env = { ...process.env }
  for (const name of ['MAKEFLAGS', 'MFLAGS', 'MAKELEVEL', 'MAKEOVERRIDES', 'CI_SPLIT'])
    delete env[name]
  const out = spawnSync('make', ['-n', target], { cwd: ROOT, encoding: 'utf8', env })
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
    expect(fast).toContain('pack-test')
    expect(fast).toContain('check-static')
    expect(fast).toContain('check-pack')
    for (const [suite, pattern] of BROWSER_SUITES)
      expect({ suite, runs: pattern.test(fast) }).toEqual({ suite, runs: false })
  })

  test('check runs every browser suite', () => {
    const full = recipes('check')
    for (const [suite, pattern] of BROWSER_SUITES)
      expect({ suite, runs: pattern.test(full) }).toEqual({ suite, runs: true })
  })
})
