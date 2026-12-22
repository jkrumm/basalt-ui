#!/usr/bin/env bun
/**
 * A push to master: does it need the jobs of .github/workflows/ci.yml, or does the pull request's green run already
 * stand for this tree? Job `proven` runs this and skips `plan`, `parts` and `ci` when it names a run.
 *
 * It stands only when
 *   - the pushed commit is the merge commit of exactly one merged pull request (none: a direct push),
 *   - its tree equals the tree of that pull request's head (never "close enough"),
 *   - the head contains the commit master was at before the push (`before`, not the first parent: a rebase merge
 *     rewrites the pull request's own commits), so the head was proven on top of what master was,
 *   - the head's newest `pull_request` run of this workflow (cancelled ones aside) is a completed `success`,
 *   - master's last push run that ran the jobs is a success. A run that stood on a proof is passed over and an unfinished
 *     one that may run the jobs is a doubt, so a late red is not hidden, and on a red master everything runs.
 * Any doubt, a failed lookup included, runs the jobs. The script never fails the run: it writes `run=<id>` (empty: run
 * the jobs) to `$GITHUB_OUTPUT` and the reason to the job summary. The pull request's run is a selection; the whole
 * suites and matrices run in the nightly.
 *
 * `bun scripts/ci-proven.ts` reads GITHUB_SHA, BEFORE_SHA, GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_RUN_ID and gh's token.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const WORKFLOW = 'ci.yml'
/** The job that reports the matrix (ci.yml); skipped in a run that stood on a proof. */
const RESULT_JOB = 'ci'

export interface Run {
  id: number
  status: string
  conclusion: string
  url: string
  event: string
}

export interface PullRef {
  number: number
  headSha: string
  /** the pull request's merge commit, null while open */
  mergeSha: string | null
  merged: boolean
}

export interface ProvenPorts {
  /** master's push runs of this workflow older than the current one, newest first; null when they cannot be read */
  branchRuns(): Run[] | null
  /** whether a run stood on a proof and ran no jobs; null when its jobs cannot be read */
  stoodOnProof(runId: number): boolean | null
  /** the pull requests GitHub associates with a commit; null when they cannot be read */
  pullsOf(sha: string): PullRef[] | null
  /** the tree of a commit; null when it cannot be read */
  treeOf(sha: string): string | null
  /** whether `head` has `ancestor` in its history; null when it cannot be read */
  contains(head: string, ancestor: string): boolean | null
  /** the workflow's runs on a commit, newest first; null when they cannot be read */
  runsOn(sha: string): Run[] | null
}

export type Verdict =
  | { stands: true; run: Run; head: string; pull: number }
  | { stands: false; reason: string }

const full = (reason: string): Verdict => ({ stands: false, reason })

/** Why master's state forces the jobs, or null when its last run that ran them is green. */
function masterDoubt(ports: ProvenPorts): string | null {
  const runs = ports.branchRuns()
  if (runs === null) return "master's runs cannot be read"
  for (const run of runs) {
    if (run.conclusion === 'cancelled') continue
    const done = run.status === 'completed'
    if (done && run.conclusion !== 'success')
      return `master's last judged run is ${run.conclusion} (${run.url})`
    const stood = ports.stoodOnProof(run.id)
    if (stood === null) return `the jobs of ${run.url} cannot be read`
    if (stood) continue
    // A run that may still go red would be hidden behind this one's green.
    return done ? null : `an earlier run of master that may run the jobs is unfinished (${run.url})`
  }
  return 'no recent run of master ran the jobs'
}

/** Whether a green run of the head's pull request stands for the push of `sha` over `before`. The first doubt wins. */
export function judge({
  ports,
  sha,
  before,
}: {
  ports: ProvenPorts
  sha: string
  before: string
}): Verdict {
  const doubt = masterDoubt(ports)
  if (doubt) return full(doubt)

  const pulls = ports.pullsOf(sha)
  if (pulls === null) return full('the pull requests of the commit cannot be read')
  const [pull, ...others] = pulls.filter((p) => p.merged && p.mergeSha === sha)
  if (!pull)
    return full('no merged pull request has this commit as its merge commit (a direct push)')
  if (others.length > 0) return full(`${others.length + 1} pull requests claim this commit`)

  const tree = ports.treeOf(sha)
  if (tree === null) return full('the commit cannot be read')
  const headTree = ports.treeOf(pull.headSha)
  if (headTree === null) return full(`the head ${pull.headSha} of #${pull.number} cannot be read`)
  if (tree !== headTree)
    return full(`the tree of the commit is not that of the head of #${pull.number}`)

  const contained = ports.contains(pull.headSha, before)
  if (contained === null) return full("the head's history cannot be compared")
  if (!contained) return full(`the head of #${pull.number} does not contain ${before}`)

  const runs = ports.runsOn(pull.headSha)
  if (runs === null) return full("the head's runs cannot be read")
  const last = runs.find((run) => run.event === 'pull_request' && run.conclusion !== 'cancelled')
  if (last?.status !== 'completed' || last.conclusion !== 'success')
    return full(`the newest pull_request run on the head of #${pull.number} is not green`)
  return { stands: true, run: last, head: pull.headSha, pull: pull.number }
}

/** The text of the job summary and the `run` output for a verdict. */
export function report(verdict: Verdict): { output: string; summary: string } {
  if (!verdict.stands) return { output: 'run=\n', summary: `Every job runs: ${verdict.reason}.\n` }
  return {
    output: `run=${verdict.run.id}\n`,
    summary: `Stands on the green run of #${verdict.pull}'s head \`${verdict.head}\`: the trees are identical. ${verdict.run.url}\n`,
  }
}

function gh(args: string[]): unknown {
  const out = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (out.status !== 0) return null
  try {
    return JSON.parse(out.stdout)
  } catch {
    return null
  }
}

function listRuns(repo: string, filter: string[]): Run[] | null {
  const listed = gh([
    'run',
    'list',
    '--repo',
    repo,
    '--workflow',
    WORKFLOW,
    ...filter,
    '--limit',
    '30',
    '--json',
    'databaseId,status,conclusion,url,event',
  ])
  if (!Array.isArray(listed)) return null
  return (listed as (Omit<Run, 'id'> & { databaseId: number })[]).map(({ databaseId, ...run }) => ({
    id: databaseId,
    ...run,
  }))
}

/** Whether a run of this workflow skipped its jobs on a proof; null when they cannot be read. */
export function stoodOnProof(repo: string, runId: number): boolean | null {
  const found = gh(['api', `repos/${repo}/actions/runs/${runId}/jobs?per_page=100`]) as {
    jobs?: { name: string; conclusion: string | null }[]
  } | null
  if (!found?.jobs) return null
  return found.jobs.some((job) => job.name === RESULT_JOB && job.conclusion === 'skipped')
}

export function ghPorts({
  repo,
  ref,
  runId,
}: {
  repo: string
  ref: string
  runId: number
}): ProvenPorts {
  return {
    branchRuns: () =>
      listRuns(repo, ['--branch', ref, '--event', 'push'])?.filter((run) => run.id < runId) ?? null,
    stoodOnProof: (id) => stoodOnProof(repo, id),
    pullsOf: (sha) => {
      const pulls = gh(['api', `repos/${repo}/commits/${sha}/pulls`])
      if (!Array.isArray(pulls)) return null
      return (
        pulls as {
          number: number
          head: { sha: string }
          merge_commit_sha: string | null
          merged_at: string | null
        }[]
      ).map((pull) => ({
        number: pull.number,
        headSha: pull.head.sha,
        mergeSha: pull.merge_commit_sha,
        merged: pull.merged_at !== null,
      }))
    },
    treeOf: (sha) => {
      const found = gh(['api', `repos/${repo}/git/commits/${sha}`]) as {
        tree?: { sha?: string }
      } | null
      return found?.tree?.sha ?? null
    },
    contains: (head, ancestor) => {
      const found = gh(['api', `repos/${repo}/compare/${ancestor}...${head}?per_page=1`]) as {
        status?: string
      } | null
      return found?.status ? found.status === 'ahead' || found.status === 'identical' : null
    },
    runsOn: (sha) => listRuns(repo, ['--commit', sha]),
  }
}

if (import.meta.main) {
  const {
    GITHUB_SHA: sha,
    BEFORE_SHA: before,
    GITHUB_REPOSITORY: repo,
    GITHUB_REF_NAME: ref,
    GITHUB_RUN_ID: runId,
  } = process.env
  const verdict =
    sha && before && repo && ref && runId
      ? judge({ ports: ghPorts({ repo, ref, runId: Number(runId) }), sha, before })
      : full('the run environment is incomplete')
  const { output, summary } = report(verdict)
  process.stdout.write(summary)
  if (process.env['GITHUB_OUTPUT']) appendFileSync(process.env['GITHUB_OUTPUT'], output)
  if (process.env['GITHUB_STEP_SUMMARY'])
    appendFileSync(process.env['GITHUB_STEP_SUMMARY'], summary)
}
