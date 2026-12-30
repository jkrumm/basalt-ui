import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * `make check-fast` hands its static checks to scripts/static-steps.sh: one `factory slot run --off-mini` with no wait, and on
 * exit 75 (no step host took them) the same make at home, in no slot. Each case runs the script with a fake `factory` and a
 * fake `make` first on the PATH, and reads what each one was asked.
 */
const SCRIPT = join(import.meta.dir, 'static-steps.sh')

function run(opts: { factory?: number; ci?: boolean; noFactory?: boolean }): {
  status: number | null
  calls: string[]
} {
  const dir = mkdtempSync(join(tmpdir(), 'static-steps-'))
  try {
    const log = join(dir, 'calls.log')
    const bin = join(dir, 'bin')
    mkdirSync(bin)
    const make = join(bin, 'make')
    writeFileSync(make, '#!/bin/sh\necho "make $*" >> "' + log + '"\n', { mode: 0o755 })
    if (!opts.noFactory)
      writeFileSync(
        join(bin, 'factory'),
        '#!/bin/sh\necho "factory $* WAIT=$FACTORY_SLOT_WAIT_MS" >> "' +
          log +
          '"\nexit ' +
          String(opts.factory ?? 0) +
          '\n',
        { mode: 0o755 },
      )
    const env: Record<string, string> = { PATH: bin + ':/usr/bin:/bin' }
    if (opts.ci) env.CI = '1'
    const out = spawnSync('/bin/sh', [SCRIPT, make, 'check-static'], {
      env,
      encoding: 'utf8',
    })
    const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []
    return { status: out.status, calls }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const ASKED =
  'factory slot run --off-mini --name basalt-ui static -- make --no-print-directory check-static WAIT=0'

describe('scripts/static-steps.sh', () => {
  // the acceptance: with no step host free the checks start here at once, with no mini slot
  test('no step host takes them: they run at home at once, with one off-mini ask and no mini slot', () => {
    expect(run({ factory: 75 })).toEqual({
      status: 0,
      calls: [ASKED, 'make --no-print-directory check-static'],
    })
  })

  test('a step host takes them, and the mini runs nothing', () => {
    expect(run({ factory: 0 })).toEqual({ status: 0, calls: [ASKED] })
  })

  test('a red is the answer: its exit code stands and it is not run again at home', () => {
    expect(run({ factory: 2 })).toEqual({ status: 2, calls: [ASKED] })
  })

  test('CI runs them where they are, without asking the factory', () => {
    expect(run({ factory: 0, ci: true })).toEqual({
      status: 0,
      calls: ['make --no-print-directory check-static'],
    })
  })

  test('without the factory CLI they run at home', () => {
    expect(run({ noFactory: true })).toEqual({
      status: 0,
      calls: ['make --no-print-directory check-static'],
    })
  })
})
