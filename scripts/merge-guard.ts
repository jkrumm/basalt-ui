#!/usr/bin/env bun
/**
 * The merge guard (`make merge-guard`): what a lead runs just before it merges its pull request, so the exact tree
 * that lands has passed CI. It refuses, with the reason, when
 *   - the PR CI run for HEAD is missing, still running or not green (that run is the selected one: the static jobs and the whole unit suite whole, and the
 *     layout and matrix jobs on what the head's changes reach, scripts/ci-plan.ts; it is still CI green on the exact head. A layout or matrix regression
 *     the selection missed turns the nightly red, or the next master push that runs every job (a proven merge runs none, scripts/ci-proven.ts)),
 *   - a generated file is stale (the generation sync checks `make check` runs),
 *   - the branch is behind `origin/master` and either master's new commits touch a file this branch touches or
 *     master's last finished CI run is not green (rebase, push, let PR CI run again).
 * A head that contains origin/master and is green in PR CI proves the static gates, the whole unit suite, and the layout and matrix tests the change reaches on
 * top of master, not the whole layout suite; a red master alone still does not refuse it, because the PR that fixes master
 * must be able to land (2026-11-10, master was red for 4 hours after a merge that never waited for its own CI, and the
 * guard then refused the fix). A test outside the selection that is red on master stays with the nightly, master's runs that ran every job and the
 * signal they file. A branch behind a green master
 * by commits on other files merges without another 17 min CI round; requiring a rebase there made every lead re-run
 * CI after each landing.
 * The guard fetches origin/master itself, after any wait, and refuses when that fails (`--no-fetch`: it does not fetch).
 * `--wait` first polls the head's PR CI until its newest non-cancelled run has finished (`--wait-minutes <n>`, default
 * 45), so a lead can run the guard right after pushing. Exit 0 when clear, 1 on a refusal (the reasons on stderr), 2 on
 * a usage error.
 */
import { spawnSync } from 'node:child_process'

export interface CiRun {
  status: string
  conclusion: string
  url: string
}

export interface GuardPorts {
  /** `git <args>` in the repo; the trimmed stdout, or null when git exits non-zero */
  git(args: string[]): string | null
  /** the ci.yml pull_request runs for one commit, newest first; null when they cannot be read */
  ciRuns(sha: string): CiRun[] | null
  /** master's ci.yml push runs, newest first; null when they cannot be read */
  masterRuns(): CiRun[] | null
  /** the generation sync checks that fail, as the command that failed; empty when all are in sync */
  staleGenerated(): string[]
}

/**
 * The generation sync checks: what `make regen` writes after a rebase, each with no slot and no browser. The marketing
 * install's manifest needs the built CLI, so PR CI's `site` job holds it (`basalt-ui sync && git diff --exit-code`).
 */
const GENERATION_CHECKS: readonly (readonly string[])[] = [
  ['packages/basalt-ui/scripts/gen-oxlint.ts', '--check'],
  ['packages/basalt-ui/scripts/sync-self.ts', '--check'],
  ['apps/playground-astro/scripts/matrix.ts', '--check-render'],
  ['packages/basalt-ui/scripts/release-migrating.ts', '--check-header'],
]

/**
 * The newest PR CI run for HEAD that was not cancelled (a cancelled run was superseded). A refusal reason, or null
 * when it is green.
 */
export function headNotGreen(sha: string, runs: CiRun[] | null): string | null {
  if (runs === null)
    return 'the PR CI runs cannot be read (gh failed): refusing, a merge needs a green run for HEAD'
  const last = runs.find((run) => run.conclusion !== 'cancelled')
  if (!last)
    return `no PR CI run for HEAD ${sha.slice(0, 12)}: push it to the pull request and wait for ci.yml`
  if (last.status !== 'completed')
    return `PR CI for HEAD ${sha.slice(0, 12)} is still ${last.status} (${last.url}): wait for it`
  if (last.conclusion === 'success') return null
  return `PR CI for HEAD ${sha.slice(0, 12)} is ${last.conclusion} (${last.url}): fix it, push, wait for green`
}

export interface WaitOptions {
  minutes: number
  intervalMs?: number
  sleep(ms: number): Promise<void>
  now(): number
  log(line: string): void
}

/** Polls the head's CI until its newest non-cancelled run is completed, the runs are unreadable, or the time is up. */
export async function awaitHead(ports: GuardPorts, options: WaitOptions): Promise<void> {
  const sha = ports.git(['rev-parse', 'HEAD'])
  if (sha === null) return
  const interval = options.intervalMs ?? 30_000
  const deadline = options.now() + options.minutes * 60_000
  let previous = ''
  for (;;) {
    const runs = ports.ciRuns(sha)
    if (runs === null) return
    const last = runs.find((run) => run.conclusion !== 'cancelled')
    if (last?.status === 'completed') return
    const state = last ? `${last.status} (${last.url})` : 'no run yet'
    if (state !== previous)
      options.log(`merge-guard: waiting for CI on ${sha.slice(0, 7)}: ${state}`)
    previous = state
    if (options.now() + interval > deadline) return
    await options.sleep(interval)
  }
}

const REBASE = 'git fetch origin master && git rebase origin/master, push, and wait for PR CI'

/** The paths changed between two commits, a rename as both its paths; null when git fails. */
const changed = (ports: GuardPorts, from: string, to: string): string[] | null =>
  ports.git(['diff', '--name-only', '--no-renames', from, to])?.split('\n').filter(Boolean) ?? null

/** Why a branch behind origin/master may not merge as it is, or null when it may (or is not behind). */
function behindMaster(ports: GuardPorts): string | null {
  if (ports.git(['rev-parse', '--verify', '-q', 'origin/master']) === null)
    return 'origin/master is unknown: git fetch origin master'
  if (ports.git(['merge-base', '--is-ancestor', 'origin/master', 'HEAD']) !== null) return null
  const base = ports.git(['merge-base', 'origin/master', 'HEAD'])
  if (base === null) return `this branch shares no history with origin/master: ${REBASE}`
  const mine = changed(ports, base, 'HEAD')
  const theirs = changed(ports, base, 'origin/master')
  if (mine === null || theirs === null)
    return `the changed files since ${base.slice(0, 12)} cannot be listed (git diff failed): ${REBASE}`
  const shared = theirs.filter((path) => mine.includes(path))
  if (shared.length > 0)
    return `master moved on files this branch changes (${shared.slice(0, 5).join(', ')}): ${REBASE}`
  const runs = ports.masterRuns()
  const last = runs?.find((run) => run.status === 'completed' && run.conclusion !== 'cancelled')
  if (last?.conclusion !== 'success')
    return `this branch is behind origin/master and master's last finished CI run is ${last?.conclusion ?? 'unknown'}: ${REBASE}`
  return null
}

export function evaluate(ports: GuardPorts): string[] {
  const refusals: string[] = []

  const behind = behindMaster(ports)
  if (behind) refusals.push(behind)

  for (const command of ports.staleGenerated())
    refusals.push(
      `generated files are stale: \`${command}\` failed. Run make regen and commit what it writes`,
    )

  const sha = ports.git(['rev-parse', 'HEAD'])
  const notGreen = sha === null ? 'HEAD cannot be resolved' : headNotGreen(sha, ports.ciRuns(sha))
  if (notGreen) refusals.push(notGreen)
  return refusals
}

const FETCH = ['fetch', '--quiet', 'origin', 'master']

/**
 * One guard run. The fetch comes after the wait: CI takes up to 45 minutes, and master moving during them is what
 * `behindMaster` is there to see. A failed fetch refuses, because origin/master may then be old.
 */
export async function guard(
  ports: GuardPorts,
  options: { fetch: boolean; wait?: WaitOptions },
): Promise<string[]> {
  if (options.wait) await awaitHead(ports, options.wait)
  const unfetched =
    options.fetch && ports.git(FETCH) === null
      ? [
          `origin/master may be stale: \`git ${FETCH.join(' ')}\` failed. Run it, fix what it says, then run the guard again`,
        ]
      : []
  return [...unfetched, ...evaluate(ports)]
}

export function realPorts(cwd: string = process.cwd()): GuardPorts {
  return {
    git(args) {
      const out = spawnSync('git', args, { cwd, encoding: 'utf8' })
      return out.status === 0 ? out.stdout.trim() : null
    },
    ciRuns(sha) {
      const out = spawnSync(
        'gh',
        [
          'run',
          'list',
          '--workflow',
          'ci.yml',
          '--event',
          'pull_request',
          '--commit',
          sha,
          '--limit',
          '10',
          '--json',
          'status,conclusion,url',
        ],
        { cwd, encoding: 'utf8' },
      )
      if (out.status !== 0) return null
      try {
        return JSON.parse(out.stdout) as CiRun[]
      } catch {
        return null
      }
    },
    masterRuns() {
      const out = spawnSync(
        'gh',
        [
          'run',
          'list',
          '--workflow',
          'ci.yml',
          '--branch',
          'master',
          '--event',
          'push',
          '--limit',
          '10',
          '--json',
          'status,conclusion,url',
        ],
        { cwd, encoding: 'utf8' },
      )
      if (out.status !== 0) return null
      try {
        return JSON.parse(out.stdout) as CiRun[]
      } catch {
        return null
      }
    },
    staleGenerated() {
      return GENERATION_CHECKS.filter(
        (args) => spawnSync('bun', [...args], { cwd, stdio: 'ignore' }).status !== 0,
      ).map((args) => `bun ${args.join(' ')}`)
    },
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const flags = ['--no-fetch', '--wait']
  let waitMinutes = 45
  const rest: string[] = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--wait-minutes') {
      rest.push(args[i] as string)
      continue
    }
    const value = args[++i] ?? ''
    if (!/^[1-9]\d*$/.test(value)) {
      console.error('merge-guard: --wait-minutes needs a positive integer')
      process.exit(2)
    }
    waitMinutes = Number(value)
  }
  const unknown = rest.filter((a) => !flags.includes(a))
  if (unknown.length > 0) {
    console.error(`merge-guard: unknown argument ${unknown[0]}`)
    process.exit(2)
  }
  const refusals = await guard(realPorts(), {
    fetch: !rest.includes('--no-fetch'),
    wait: rest.includes('--wait')
      ? {
          minutes: waitMinutes,
          sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
          now: () => Date.now(),
          log: (line) => console.error(line),
        }
      : undefined,
  })
  if (refusals.length > 0) {
    for (const reason of refusals) console.error(`merge-guard: refused: ${reason}`)
    process.exit(1)
  }
  console.log(
    'merge-guard: clear (PR CI green for HEAD, generated files in sync, master not moved under this branch)',
  )
}
