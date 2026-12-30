#!/usr/bin/env bun
/**
 * Whether a head is proven for a release, the one rule of scripts/release.sh and of the release commit's push
 * (scripts/ci-proven.ts). A head is proven at a time when a green full run (nightly or dispatch) tested it, or when
 *   - a full run on a first-parent ancestor of it ended green at most `maxAgeMinutes` before,
 *   - no full run and no push run for a commit after that one, up to the head, ended in failure,
 *   - the head's own push run ended green (a skipped matrix counts: ci-proven stands on its proof).
 * A list that cannot be read, or an ancestor that cannot be judged, leaves only the green full run on the head itself.
 *
 * `bun scripts/release-proof.ts --branch master --head <sha> --max-age <minutes>` prints one line:
 *   proven <run id> <commit>
 *   wait <run id> full|push <commit> <status>
 *   none <reason>
 */
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'

/** How far back the first-parent line and the runs are read. */
const DEPTH = 100
const MINUTE = 60_000
/** A full run going on an ancestor is waited for when it started at most this long before, whatever age a proof may have. */
const GOING_MINUTES = 60

export interface ProofRun {
  id: number
  event: string
  status: string
  conclusion: string
  /** the commit it tested; empty when it is not known */
  headSha: string
  createdAt: string
  /** when a completed run ended */
  updatedAt: string
}

export type Proof =
  | { kind: 'proven'; run: ProofRun }
  | { kind: 'wait'; on: 'full' | 'push'; run: ProofRun }
  | { kind: 'none'; reason: string }

export interface ProofInput {
  head: string
  /** the time the head is judged at */
  at: number
  maxAgeMinutes: number
  /** the full runs of the branch, newest first; null when they cannot be read */
  full: ProofRun[] | null
  /** the push runs of the branch, newest first; null when they cannot be read */
  push: ProofRun[] | null
  /** the head and its first-parent ancestors, newest first; null when they cannot be read */
  chain: string[] | null
}

/**
 * The commit a run tested. A dispatch runs on the tip of its ref while it checks out the sha it was given, which its title
 * names (ci.yml `run-name`); empty when the title of a dispatch names no full sha, so that run's commit is not known.
 */
export function testedCommit(run: {
  event: string
  headSha: string
  displayTitle: string
}): string {
  if (run.event !== 'workflow_dispatch') return run.headSha
  return /^CI full run of ([0-9a-f]{40})$/.exec(run.displayTitle)?.[1] ?? ''
}

const done = (run: ProofRun): boolean => run.status === 'completed'
const green = (run: ProofRun): boolean => done(run) && run.conclusion === 'success'
const red = (run: ProofRun): boolean =>
  done(run) && !['success', 'cancelled', 'skipped', 'neutral'].includes(run.conclusion)

export function prove({ head, at, maxAgeMinutes, full, push, chain }: ProofInput): Proof {
  const none = (reason: string): Proof => ({ kind: 'none', reason })
  if (full === null) return none('the full runs cannot be read')

  const onHead = full.filter((run) => run.headSha === head)
  const passed = onHead.find(green)
  if (passed) return { kind: 'proven', run: passed }
  const going = onHead.find((run) => !done(run))
  if (going) return { kind: 'wait', on: 'full', run: going }

  const [last] = onHead
  const own = last ? `its full run is ${last.status}/${last.conclusion}` : 'no full run of it'
  if (push === null) return none(`${own}, and the push runs cannot be read`)
  if (chain === null) return none(`${own}, and its history cannot be read`)

  const pushed = push.find((run) => run.headSha === head)
  if (!pushed) return none(`${own}, and it has no push run`)
  if (done(pushed) && !green(pushed))
    return none(`${own}, and its push run is ${pushed.conclusion}`)

  const failed = [...full, ...push].filter(red)
  /** whether a red run stands between the commit of `run` and the head */
  const redAfter = (run: ProofRun): boolean => {
    const after = new Set(chain.slice(0, chain.indexOf(run.headSha)))
    return failed.some(
      (other) => after.has(other.headSha) || (other.headSha === '' && other.id > run.id),
    )
  }
  const onAncestor = full.filter((run) => run.headSha !== head && chain.includes(run.headSha))
  const within = (time: string, minutes: number): boolean =>
    at - Date.parse(time) <= minutes * MINUTE
  const stands = onAncestor.find(
    (run) => green(run) && within(run.updatedAt, maxAgeMinutes) && !redAfter(run),
  )
  if (stands)
    return done(pushed)
      ? { kind: 'proven', run: stands }
      : { kind: 'wait', on: 'push', run: pushed }

  const coming = onAncestor.find(
    (run) => !done(run) && within(run.createdAt, GOING_MINUTES) && !redAfter(run),
  )
  if (coming) return { kind: 'wait', on: 'full', run: coming }
  return none(
    `${own}, and no full run on an ancestor ended green in the last ${maxAgeMinutes} minutes with no red run since`,
  )
}

export interface ListedProofRun extends ProofRun {
  url: string
}

/** The runs of ci.yml the filter asks for, newest first; null when they cannot be read. */
export function listRuns(
  filter: string[],
  { repo, limit = DEPTH }: { repo?: string; limit?: number } = {},
): ListedProofRun[] | null {
  const out = spawnSync(
    'gh',
    [
      'run',
      'list',
      '--workflow',
      'CI',
      ...filter,
      '--limit',
      String(limit),
      '--json',
      'databaseId,event,status,conclusion,url,headSha,displayTitle,createdAt,updatedAt',
      ...(repo ? ['--repo', repo] : []),
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  if (out.status !== 0) return null
  try {
    const listed = JSON.parse(out.stdout || '[]') as (Omit<ListedProofRun, 'id'> & {
      databaseId: number
      displayTitle: string
    })[]
    return listed.map(({ databaseId, displayTitle, ...run }) => ({
      ...run,
      id: databaseId,
      headSha: testedCommit({ ...run, displayTitle }),
    }))
  } catch {
    return null
  }
}

/** Both kinds of full run of the branch, newest first. */
export function listFullRuns(
  branch: string,
  options?: { repo?: string; limit?: number },
): ListedProofRun[] | null {
  const nightly = listRuns(['--branch', branch, '--event', 'schedule'], options)
  const dispatched = listRuns(['--branch', branch, '--event', 'workflow_dispatch'], options)
  return nightly && dispatched && [...nightly, ...dispatched].toSorted((a, b) => b.id - a.id)
}

/** The full and the push runs a proof is judged by. */
export function listProofRuns(branch: string, repo?: string): Pick<ProofInput, 'full' | 'push'> {
  const options = repo ? { repo } : {}
  return {
    full: listFullRuns(branch, options),
    push: listRuns(['--branch', branch, '--event', 'push'], options),
  }
}

function localChain(head: string): string[] | null {
  const out = spawnSync('git', ['rev-list', '--first-parent', '-n', String(DEPTH), head], {
    encoding: 'utf8',
  })
  return out.status === 0 ? out.stdout.split('\n').filter(Boolean) : null
}

function line(proof: Proof): string {
  if (proof.kind === 'proven') return `proven ${proof.run.id} ${proof.run.headSha}`
  if (proof.kind === 'wait')
    return `wait ${proof.run.id} ${proof.on} ${proof.run.headSha} ${proof.run.status}`
  return `none ${proof.reason}`
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      branch: { type: 'string' },
      head: { type: 'string' },
      'max-age': { type: 'string' },
    },
  })
  const { branch, head } = values
  const maxAgeMinutes = Number(values['max-age'])
  if (!branch || !head || !(maxAgeMinutes > 0)) {
    process.stderr.write(
      'usage: release-proof.ts --branch <branch> --head <sha> --max-age <minutes>\n',
    )
    process.exit(2)
  }
  const proof = prove({
    head,
    at: Date.now(),
    maxAgeMinutes,
    ...listProofRuns(branch),
    chain: localChain(head),
  })
  process.stdout.write(`${line(proof)}\n`)
}
