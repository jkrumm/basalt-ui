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
 *   - the head's newest `pull_request` run of this workflow (cancelled ones aside) is a completed `success`; a head with
 *     no finished run of its own (`factory land` merges a rebase that proved its tree on an earlier head) takes the newest
 *     finished `pull_request` run on another head of the same pull request whose tree is exactly the pushed commit's,
 *   - master's last finished push run that ran the jobs is a success. A run that stood on a proof is passed over. An
 *     unfinished one that may run the jobs does not count against the proof above: its red is filed on the newest master
 *     head when it ends (ci.yml, `Mark the newest master head`). Without such a proof it is a doubt, so a late red is not
 *     hidden behind a green this push does not run. On a red master everything runs.
 * A push whose commit master's tip has already passed, and whose history the tip contains, stands without jobs: the tip's
 * own push judges a tree that holds it (one verdict for the tip, not one per commit of a burst). The tip is judged as above,
 * and a red master runs every job before any of this.
 *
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
  headRef: string
  /** `owner/name` of the repository the head branch is in, null when it is gone */
  headRepo: string | null
  createdAt: string
  /** the pull request's merge commit, null while open */
  mergeSha: string | null
  merged: boolean
}

/** A run of the pull request, with the head it ran on and that head's tree. */
export interface PullRun extends Run {
  headSha: string
  tree: string
}

export interface ProvenPorts {
  /** the commit master's branch points at now; null when it cannot be read */
  tip(): string | null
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
  /** the workflow's `pull_request` runs on every head the pull request had, newest first; null when they cannot be read */
  pullRuns(pull: PullRef): PullRun[] | null
}

export type Verdict =
  | { stands: true; run: Run; head: string; pull: number; unfinished?: string }
  | { stands: true; tip: string; unfinished?: string }
  | { stands: false; reason: string }

const full = (reason: string): Verdict => ({ stands: false, reason })

/** master's push runs, read newest first: whether one forces every job, and the newest unfinished one that may run them. */
interface MasterState {
  /** why every job runs whatever the pushed tree's proof; null when master's last finished judged run is green */
  doubt: string | null
  /** the newest unfinished run of master that may run the jobs */
  pending: Run | null
}

function masterState(ports: ProvenPorts): MasterState {
  const runs = ports.branchRuns()
  if (runs === null) return { doubt: "master's runs cannot be read", pending: null }
  let pending: Run | null = null
  for (const run of runs) {
    if (run.conclusion === 'cancelled') continue
    const done = run.status === 'completed'
    if (done && run.conclusion !== 'success')
      return { doubt: `master's last judged run is ${run.conclusion} (${run.url})`, pending }
    const stood = ports.stoodOnProof(run.id)
    if (stood === null) return { doubt: `the jobs of ${run.url} cannot be read`, pending }
    if (stood) continue
    if (done) return { doubt: null, pending }
    pending ??= run
  }
  return { doubt: 'no recent run of master ran the jobs', pending }
}

const green = (run: Run): boolean => run.status === 'completed' && run.conclusion === 'success'

/** The proof of the push of `sha` over `before`: a green run of the head's pull request, or of an earlier head with the same tree. */
function provenBy({
  ports,
  sha,
  before,
}: {
  ports: ProvenPorts
  sha: string
  before: string
}): Verdict {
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
  const own = runs.filter((run) => run.event === 'pull_request' && run.conclusion !== 'cancelled')
  const notGreen = full(`the newest pull_request run on the head of #${pull.number} is not green`)
  if (own.some((run) => run.status === 'completed')) {
    const [last] = own
    return last && green(last)
      ? { stands: true, run: last, head: pull.headSha, pull: pull.number }
      : notGreen
  }

  const earlier = ports.pullRuns(pull)
  if (earlier === null) return full(`the runs of #${pull.number} cannot be read`)
  const judged = earlier.find(
    (run) => run.tree === tree && run.status === 'completed' && run.conclusion !== 'cancelled',
  )
  if (!judged) return notGreen
  if (!green(judged))
    return full(`the newest finished run of #${pull.number} on this tree is not green`)
  return { stands: true, run: judged, head: judged.headSha, pull: pull.number }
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
  const master = masterState(ports)
  if (master.doubt) return full(master.doubt)
  const tip = ports.tip()
  if (tip === null) return full("master's tip cannot be read")
  if (tip !== sha) {
    const inTip = ports.contains(tip, sha)
    if (inTip === null) return full("master's tip cannot be compared with the commit")
    if (inTip)
      return master.pending
        ? { stands: true, tip, unfinished: master.pending.url }
        : { stands: true, tip }
  }
  const proof = provenBy({ ports, sha, before })
  // A proof of the pushed tree stands over an unfinished run of master; that run's red is filed on the newest head when it ends.
  if (proof.stands) return master.pending ? { ...proof, unfinished: master.pending.url } : proof
  if (!master.pending) return proof
  return full(`${proof.reason}, and an earlier run of master is unfinished (${master.pending.url})`)
}

/** The text of the job summary and the `run` output for a verdict. */
export function report(verdict: Verdict): { output: string; summary: string } {
  if (!verdict.stands) return { output: 'run=\n', summary: `Every job runs: ${verdict.reason}.\n` }
  const unfinished = verdict.unfinished
    ? ` An earlier run of master is unfinished (${verdict.unfinished}); its red is filed on the newest head when it ends.`
    : ''
  if ('tip' in verdict)
    return {
      output: `run=tip:${verdict.tip}\n`,
      summary: `Stands on master's tip \`${verdict.tip}\`: this commit is in its history, and the tip's own push judges a tree that holds it. No job runs for this push.${unfinished}\n`,
    }
  return {
    output: `run=${verdict.run.id}\n`,
    summary: `Stands on the green run of #${verdict.pull} on head \`${verdict.head}\`: the trees are identical. ${verdict.run.url}${unfinished}\n`,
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

interface ListedRun {
  id: number
  status: string
  conclusion: string | null
  html_url: string
  event: string
  created_at: string
  head_sha: string
  head_commit: { tree_id?: string } | null
  head_repository: { full_name: string } | null
}

/** The runs of a head branch that are this pull request's; null when one of them names no tree. */
export function runsOfPull(listed: ListedRun[], pull: PullRef): PullRun[] | null {
  if (pull.headRepo === null) return null
  const own = listed.filter(
    (run) =>
      run.head_repository?.full_name === pull.headRepo &&
      Date.parse(run.created_at) >= Date.parse(pull.createdAt),
  )
  // A run of unknown tree could be the red one on this tree.
  if (own.some((run) => !run.head_commit?.tree_id)) return null
  return own.map((run) => ({
    id: run.id,
    status: run.status,
    conclusion: run.conclusion ?? '',
    url: run.html_url,
    event: run.event,
    headSha: run.head_sha,
    tree: run.head_commit?.tree_id ?? '',
  }))
}

/**
 * A run's `pull_requests` is empty once the pull request is merged, so its runs are those of its head branch since it was
 * opened (a branch has one open pull request at a time). One page: an older run than that is not found, and nothing stands.
 */
function listPullRuns(repo: string, pull: PullRef): PullRun[] | null {
  const branch = encodeURIComponent(pull.headRef)
  const found = gh([
    'api',
    `repos/${repo}/actions/workflows/${WORKFLOW}/runs?event=pull_request&branch=${branch}&per_page=100`,
  ]) as { workflow_runs?: ListedRun[] } | null
  return found?.workflow_runs ? runsOfPull(found.workflow_runs, pull) : null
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
          head: { sha: string; ref: string; repo: { full_name: string } | null }
          created_at: string
          merge_commit_sha: string | null
          merged_at: string | null
        }[]
      ).map((pull) => ({
        number: pull.number,
        headSha: pull.head.sha,
        headRef: pull.head.ref,
        headRepo: pull.head.repo?.full_name ?? null,
        createdAt: pull.created_at,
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
    tip: () =>
      (gh(['api', `repos/${repo}/commits/${ref}`]) as { sha?: string } | null)?.sha ?? null,
    runsOn: (sha) => listRuns(repo, ['--commit', sha]),
    pullRuns: (pull) => listPullRuns(repo, pull),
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
