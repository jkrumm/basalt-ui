/**
 * `--help` / `-h` / `help` must short-circuit BEFORE any subcommand dispatch — a read request must
 * never mutate. Regression: `bunx basalt-ui sync --help` used to run `sync` in full (the switch
 * matched `cmd === 'sync'` first and `--help` was just another item in `flags`, ignored).
 */
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

import { EJECT_HELP } from './eject/help'
import { COMMAND_OPTIONS, unknownFlag, USAGE } from './help'
import { run } from './index'
import { MANIFEST_PATH } from './manifest'

let dir: string

beforeEach(() => {
  dir = mkdtempSync(resolve(tmpdir(), 'basalt-help-'))
  writeFileSync(resolve(dir, 'package.json'), JSON.stringify({ name: 'fixture' }))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

/** Captures console.log/console.error so assertions don't depend on terminal state. */
function capture(fn: () => number | Promise<number>): { code: number; log: string } {
  const originalLog = console.log
  const originalError = console.error
  let log = ''
  console.log = (...args: unknown[]) => {
    log += `${args.join(' ')}\n`
  }
  console.error = (...args: unknown[]) => {
    log += `${args.join(' ')}\n`
  }
  try {
    const result = fn()
    if (result instanceof Promise) throw new TypeError('run() returned a Promise in a sync test')
    return { code: result, log }
  } finally {
    console.log = originalLog
    console.error = originalError
  }
}

describe('run() --help short-circuits before dispatch', () => {
  it('`sync --help` prints usage and exits 0 without writing the manifest or any managed file', () => {
    const { code, log } = capture(() => run(['sync', '--help'], dir))
    expect(code).toBe(0)
    expect(log).toContain('Usage: basalt')
    expect(existsSync(resolve(dir, MANIFEST_PATH))).toBe(false)
    // No managed files scaffolded either — a genuinely inert run.
    expect(readdirSync(dir)).toEqual(['package.json'])
  })

  it('`init --help` prints init’s own flags and exits 0 without scaffolding anything', () => {
    const { code, log } = capture(() => run(['init', '--help'], dir))
    expect(code).toBe(0)
    expect(log).toStartWith('init --profile')
    expect(log).toContain('--locales names the languages')
    expect(log).toContain('--harness names the agent harnesses')
    expect(log).not.toContain('sync [--check]')
    expect(existsSync(resolve(dir, MANIFEST_PATH))).toBe(false)
    expect(readdirSync(dir)).toEqual(['package.json'])
  })

  it('`sync -h` (short flag) also short-circuits', () => {
    const { code, log } = capture(() => run(['sync', '-h'], dir))
    expect(code).toBe(0)
    expect(log).toContain('Usage: basalt')
    expect(existsSync(resolve(dir, MANIFEST_PATH))).toBe(false)
  })

  it('`eject --help` prints the eject usage, and the top-level usage lists eject', () => {
    const eject = capture(() => run(['eject', '--help'], dir))
    expect(eject.code).toBe(0)
    expect(eject.log).toContain('Usage: basalt-ui eject <name> --reason')
    expect(eject.log).toContain('--adopt <path>')
    expect(readdirSync(dir)).toEqual(['package.json'])
    expect(capture(() => run(['--help'], dir)).log).toContain('eject <name')
  })

  it('the bare `help` command prints usage and exits 0', () => {
    const { code, log } = capture(() => run(['help'], dir))
    expect(code).toBe(0)
    expect(log).toContain('Usage: basalt')
  })

  it('`--help` with no subcommand prints usage and exits 0', () => {
    const { code, log } = capture(() => run(['--help'], dir))
    expect(code).toBe(0)
    expect(log).toContain('Usage: basalt')
  })

  it('an unknown command (no --help) still prints usage but exits 1', () => {
    const { code, log } = capture(() => run(['bogus'], dir))
    expect(code).toBe(1)
    expect(log).toContain('Usage: basalt')
  })
})

/**
 * `--version` and the unknown-flag gate — one failure mode, two halves.
 *
 * Six consumer repos in one upgrade round reached for `basalt-ui --version` to prove WHICH CLI ran
 * (a `bunx` cache does not re-resolve, so a pinned version and the version that gates you can
 * differ) and got a usage dump with no version in it. The other half is the same shape: an
 * unrecognized FLAG was silently ignored and the command exited 0, so a mistyped gate read as a
 * passing gate.
 */
describe('run() --version and the unknown-flag gate', () => {
  const version = (
    JSON.parse(readFileSync(resolve(import.meta.dir, '../../package.json'), 'utf8')) as {
      version: string
    }
  ).version

  it('`--version` prints the bare resolved version and exits 0', () => {
    const { code, log } = capture(() => run(['--version'], dir))
    expect(code).toBe(0)
    expect(log.trim()).toBe(version)
  })

  it('`-v` and `version` are the same thing', () => {
    expect(capture(() => run(['-v'], dir)).log.trim()).toBe(version)
    expect(capture(() => run(['version'], dir)).log.trim()).toBe(version)
  })

  it('the printed line is greppable on its own — no usage block around it', () => {
    const { log } = capture(() => run(['--version'], dir))
    expect(log).not.toContain('Usage: basalt')
  })

  it('an unrecognized flag exits 1 and NAMES it, on a command that would otherwise pass', () => {
    const { code, log } = capture(() => run(['doctor', '--json'], dir))
    expect(code).toBe(1)
    expect(log).toContain("unrecognized flag '--json'")
    expect(log).toContain('Accepted: (none)')
  })

  it('a near-miss flag does not slip through as a silent no-op', () => {
    const { code, log } = capture(() => run(['doctor', '--fro'], dir))
    expect(code).toBe(1)
    expect(log).toContain("unrecognized flag '--fro'")
  })

  it('a value-taking flag does not make its VALUE look like an unknown flag', () => {
    const out = resolve(dir, 'tokens.css')
    const { code } = capture(() => run(['tokens:css', '--out', out, '--accent', '#0f8a7e'], dir))
    expect(code).toBe(0)
  })

  it('an unknown COMMAND names what it did not understand, above the usage block', () => {
    const { code, log } = capture(() => run(['doctor --from 2.30.0'], dir))
    expect(code).toBe(1)
    expect(log).toContain("unknown command 'doctor --from 2.30.0'")
    expect(log).toContain('Usage: basalt')
  })

  it('`--help` still wins over the flag gate, so a reader can always find out what is accepted', () => {
    const { code, log } = capture(() => run(['doctor', '--json', '--help'], dir))
    expect(code).toBe(0)
    expect(log).toContain('Usage: basalt')
  })
})

describe('per-command help', () => {
  it('prints one block for <command> --help, the synopsis for an unknown command, all for --help', () => {
    const all = capture(() => run(['--help'], dir)).log
    const doctor = capture(() => run(['doctor', '--help'], dir)).log
    expect(doctor).toStartWith('Usage: basalt-ui doctor')
    expect(doctor).toContain('checks on THIS install')
    expect(doctor).not.toContain('tokens:css')
    expect(doctor.length).toBeLessThan(all.length / 5)
    const shot = capture(() => run(['shot', '--help'], dir)).log
    for (const flag of ['--api', '--local-storage', '--header', 'shot detect [--out'])
      expect(shot).toContain(flag)
    const unknown = capture(() => run(['bogus'], dir)).log
    expect(unknown).toContain("unknown command 'bogus'")
    expect(unknown).not.toContain('checks on THIS install')
  })

  it('every dispatched verb has its own help', () => {
    const all = capture(() => run(['--help'], dir)).log
    for (const verb of Object.keys(COMMAND_OPTIONS)) {
      const help = capture(() => run([verb, '--help'], dir)).log
      expect({ verb, own: help.length < all.length / 2 && help.includes(verb) }).toEqual({
        verb,
        own: true,
      })
    }
  })
})

describe('shot detect help', () => {
  it('documents the sub-mode, the exit codes, the severity table and the density rules', () => {
    const { code, log } = capture(() => run(['--help'], dir))
    expect(code).toBe(0)
    expect(log).toContain('shot detect [--out <dir>] [--lint <oxlint-json-file>]')
    expect(log).toContain('0 clean (P2/P3 findings are listed, not failing), 2 a P0 or P1 finding')
    for (const sev of ['P0', 'P1', 'P2', 'P3']) expect(log).toContain(`${sev} `)
    expect(log).toContain('density/cut-names')
    expect(log).not.toContain('score = 100')
  })

  it('states the --out constraint and that routes are separate arguments', () => {
    const { log } = capture(() => run(['--help'], dir))
    expect(log).toContain('--out must resolve inside the project')
    expect(log).toContain('zsh does not word-split')
  })

  it('doctor takes no flag: --from is gone, migrate --from is the upgrade worklist', () => {
    expect(unknownFlag('doctor', ['--from', '2.20.0'])).toBe('--from')
    expect(unknownFlag('migrate', ['--from', '2.20.0', '--profile', 'app'])).toBeNull()
    expect(unknownFlag('doctor', ['--nope'])).toBe('--nope')
  })

  it('accepts --lint on shot and still rejects an unknown flag', () => {
    expect(unknownFlag('shot', ['detect', '--lint', 'oxlint.json'])).toBeNull()
    expect(unknownFlag('shot', ['detect', '--facts', 'src/routes'])).toBeNull()
    expect(unknownFlag('shot', ['detect', '--nope'])).toBe('--nope')
  })
})

describe('basalt-ui --help', () => {
  it('names every verb the dispatcher accepts', () => {
    const dispatcher = readFileSync(resolve(import.meta.dir, 'index.ts'), 'utf8')
    const verbs = [...dispatcher.matchAll(/^ {4}case '([^']+)':/gm)].map((m) => m[1] ?? '')
    expect(verbs).toContain('migrate')
    expect(verbs.length).toBeGreaterThan(8)
    const synopsis = USAGE.slice(0, USAGE.indexOf('\n\n'))
    for (const verb of verbs)
      expect({ verb, listed: synopsis.includes(verb) }).toEqual({ verb, listed: true })
  })

  it('labels no surface experimental and no longer offers doctor --from', () => {
    // The owner's decision of 2026-11-30: no experimental label; an unproven surface is proved in a trial.
    expect(USAGE).not.toMatch(/experimental/i)
    expect(EJECT_HELP).not.toMatch(/experimental/i)
    expect(USAGE).not.toContain('doctor [--from')
  })
})
