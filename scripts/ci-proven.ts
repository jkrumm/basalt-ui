#!/usr/bin/env bun
/**
 * How much of .github/workflows/ci.yml a push to master, or a dispatch that names a commit, still has to run.
 *
 * A push: does the pull request's green run already stand for this tree? Job `proven` runs this and skips `plan`, `parts`
 * and `ci` when it names a run. It stands only when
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
 *     hidden behind a green this push does not run. On a red master everything runs. Where none of the runs read ran the
 *     jobs (all stood on a proof), a green full run vouches for master instead: the newest finished one (nightly or
 *     dispatch) is not red, and one that ran the static jobs and the unit suite tested an ancestor of the pushed commit that
 *     holds the commit of the oldest run read.
 * A commit that is no longer master's tip when it is judged, and that the tip contains, stands without jobs: the tip's
 * own push judges a tree that holds it (one verdict for the tip, not one per commit of a burst). Only on a green master:
 * on a red one it runs everything, because `make merge-guard` reads a jobless success as a green master. Not when all the
 * tip adds is notes (below): the tip then runs no suite, and nothing would judge this commit. Nor when the push itself changes
 * what every Astro part measures (scripts/astro-every-part.ts): the tip's push selects parts from its own range alone, so a
 * burst of merges would measure them nowhere.
 *
 * Notes: on a green master a push of nothing but the release lead and plan rows (`isNote`) runs job `notes` alone, the checks
 * that read those files.
 * A release commit (`chore: release X`, only assets of .releaserc.json) on a parent that was proven when it was made
 * (scripts/release-proof.ts) runs the static
 * jobs and the unit suite, no browser suite (`mode=stamp`). Its green proves less than a push's, so it is passed over
 * wherever master's last green run is looked for (`ranLess`); its red counts.
 * A dispatch that names a commit runs the browser suites and both whole matrices alone (`mode=browser`) when the static jobs and
 * the unit suite are proven on that tree: by the commit's own push run, by the pull request run that push stood on, or by an
 * ancestor's when only notes lie between.
 *
 * Any doubt, a failed lookup included, runs the jobs. The script never fails the run: it writes `run=<id>` (empty: run
 * the jobs), `kind` and `mode` to `$GITHUB_OUTPUT` and the reason to the job summary. The pull request's run is a selection; the whole
 * suites and matrices run in the nightly.
 *
 * `bun scripts/ci-proven.ts` reads GITHUB_SHA, BEFORE_SHA, GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_RUN_ID and gh's token;
 * `DISPATCH_SHA` is the commit a dispatch names.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { movesEveryAstroPart } from './astro-every-part.ts'
import { listFullRuns, listProofRuns, listRuns, prove, testedCommit } from './release-proof.ts'
import type { ProofInput } from './release-proof.ts'

export { testedCommit }

const WORKFLOW = 'ci.yml'
/** The job that reports the matrix (ci.yml); skipped in a run that stood on a proof. */
const RESULT_JOB = 'ci'
/** The one job of a push of notes (ci.yml). */
const NOTES_JOB = 'notes'
/** The step of job `proven` that runs only when the push stood on its pull request's run: how a later dispatch reads that. */
export const PULL_STEP = "Stood on the pull request's run"
/** What a reduced dispatch leaves out: the static jobs and the unit suite, whole on every other run. */
export const STATIC_JOBS = ['checks', 'unit', 'site', 'gate'] as const
/** GitHub lists at most this many files of a comparison and says nothing about the rest. */
const COMPARE_FILES = 300

export interface Run {
  id: number
  status: string
  conclusion: string
  url: string
  event: string
  /** the commit it ran on */
  headSha: string
}

export interface RunJob {
  name: string
  status: string
  conclusion: string | null
  steps?: { name: string; conclusion: string | null }[]
}

/** What `head` adds over `base`. */
export interface Change {
  /** whether `base` is an ancestor of `head` */
  ahead: boolean
  subjects: string[]
  /** every path it touches, a rename as both; null when GitHub cut the list off */
  files: string[] | null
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
  tree: string
}

export interface ProvenPorts {
  /** the commit master's branch points at now; null when it cannot be read */
  tip(): string | null
  /** master's push runs of this workflow older than the current one, newest first; null when they cannot be read */
  branchRuns(): Run[] | null
  /** whether a run proved less than a push that runs its jobs (`ranLess`); null when its jobs cannot be read */
  ranLess(runId: number): boolean | null
  /** the jobs of a run; null when they cannot be read */
  jobsOf(runId: number): RunJob[] | null
  /** what `head` adds over `base`; null when it cannot be read */
  change(base: string, head: string): Change | null
  /** master's full runs of this workflow (nightly and dispatch), newest first, `headSha` the commit tested; null when they cannot be read */
  fullRuns(): Run[] | null
  /** master's full and push runs, as scripts/release-proof.ts judges a release head by them */
  proofRuns(): Pick<ProofInput, 'full' | 'push'>
  /** a commit and its first-parent ancestors, newest first; null when they cannot be read */
  chain(sha: string): string[] | null
  /** when a commit was made, in ms; null when it cannot be read */
  commitTime(sha: string): number | null
  /** the paths a release commit may hold (.releaserc.json) */
  releaseAssets(): string[]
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
  | { stands: true; tip: string }
  | { stands: true; notes: true; unfinished?: string }
  | { stands: false; reason: string; stamp?: true }

const full = (reason: string): Verdict => ({ stands: false, reason })

/** master's push runs, read newest first: whether one forces every job, and the newest unfinished one that may run them. */
interface MasterState {
  /** why every job runs whatever the pushed tree's proof; null when master's last finished judged run is green */
  doubt: string | null
  /** whether the doubt is only that no recent run ran the jobs: no red and nothing unreadable */
  idle?: boolean
  /** whether a run newer than the last judged one was cancelled: its commit may have no verdict */
  cancelled?: boolean
  /** the newest unfinished run of master that may run the jobs */
  pending: Run | null
}

/** For runs of master that all ran less: whether a green full run since the oldest of them judged master in their place. */
function vouched(ports: ProvenPorts, sha: string, oldest: Run): boolean {
  for (const run of ports.fullRuns() ?? []) {
    if (run.status !== 'completed' || run.conclusion === 'cancelled') continue
    if (run.conclusion !== 'success') return false
    const jobs = ports.jobsOf(run.id)
    if (jobs === null) return false
    // a dispatch that left the static jobs and the unit suite out vouches for nothing
    if (!staticGreen(jobs)) continue
    if (!run.headSha) continue
    if (ports.contains(sha, run.headSha) && ports.contains(run.headSha, oldest.headSha)) return true
  }
  return false
}

function masterState(ports: ProvenPorts, sha: string): MasterState {
  const runs = ports.branchRuns()
  if (runs === null) return { doubt: "master's runs cannot be read", pending: null }
  let pending: Run | null = null
  let cancelled = false
  for (const run of runs) {
    if (run.conclusion === 'cancelled') {
      cancelled = true
      continue
    }
    const done = run.status === 'completed'
    if (done && run.conclusion !== 'success')
      return { doubt: `master's last judged run is ${run.conclusion} (${run.url})`, pending }
    const less = ports.ranLess(run.id)
    if (less === null) return { doubt: `the jobs of ${run.url} cannot be read`, pending }
    if (less) continue
    if (done) return { doubt: null, pending, cancelled }
    pending ??= run
  }
  const oldest = runs.at(-1)
  if (oldest && vouched(ports, sha, oldest)) return { doubt: null, pending, cancelled }
  return {
    doubt: 'no recent run of master ran the jobs, and no green full run since vouches for it',
    idle: true,
    pending,
  }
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

/**
 * A path no suite reads: the release's lead sentence and the plan. Other prose is a test's input (docs/v3, docs/agents), a
 * changie fragment a gate's. What reads these too is what job `notes` runs.
 */
const isNote = (path: string): boolean =>
  path === 'packages/basalt-ui/.changes/unreleased/lead.md' || path.startsWith('docs/plan/')

const onlyNotes = (change: Change | null): boolean =>
  change !== null &&
  change.ahead &&
  change.files !== null &&
  change.files.length > 0 &&
  change.files.every(isNote)

/** Whether only a run of every Astro part measures the change; one that cannot be listed may be such a change. */
const movesEveryPart = (change: Change | null): boolean =>
  !change?.files || change.files.some(movesEveryAstroPart)

/** How old the full run of the release commit's parent may be: 60 minutes at the release, and the release run after it. */
const STAMP_AGE_MINUTES = 75

/** Whether the push is one release commit, of release assets alone, on a parent proven when it was made. */
function isStamp(ports: ProvenPorts, before: string, sha: string): boolean {
  const change = ports.change(before, sha)
  if (!change?.ahead || !change.files?.length || change.subjects.length !== 1) return false
  if (!/^chore: release \d+\.\d+\.\d+( |$)/.test(change.subjects[0] ?? '')) return false
  const assets = ports.releaseAssets()
  const isAsset = (path: string): boolean =>
    // a directory is listed bare, as @semantic-release/git takes it
    assets.some((asset) => path.startsWith(`${asset}/`) || new Bun.Glob(asset).match(path))
  if (!change.files.every(isAsset)) return false
  const at = ports.commitTime(sha)
  if (at === null) return false
  const proof = prove({
    head: before,
    at,
    maxAgeMinutes: STAMP_AGE_MINUTES,
    ...ports.proofRuns(),
    chain: ports.chain(before),
  })
  return proof.kind === 'proven'
}

interface Push {
  ports: ProvenPorts
  sha: string
  before: string
}

/** How much the push of `sha` over `before` runs. The first doubt wins. */
export function judge({ ports, sha, before }: Push): Verdict {
  const master = masterState(ports, sha)
  const verdict = master.doubt ? full(master.doubt) : standing({ ports, sha, before }, master)
  if (verdict.stands || (master.doubt && !master.idle)) return verdict
  // The parent's full run is proof of its own, so a master with no recent judged run does not matter here.
  return isStamp(ports, before, sha) ? { ...verdict, stamp: true } : verdict
}

/** Whether something stands for the push, on a master whose last judged run is green. */
function standing({ ports, sha, before }: Push, master: MasterState): Verdict {
  if (!master.cancelled && onlyNotes(ports.change(before, sha)))
    return { stands: true, notes: true, ...(master.pending && { unfinished: master.pending.url }) }
  const tip = ports.tip()
  if (tip === null) return full("master's tip cannot be read")
  if (tip !== sha) {
    const inTip = ports.contains(tip, sha)
    if (inTip === null) return full("master's tip cannot be compared with the commit")
    if (inTip) {
      const later = ports.change(sha, tip)
      if (later === null) return full("what master's tip adds cannot be read")
      if (!onlyNotes(later) && !movesEveryPart(ports.change(before, sha)))
        return { stands: true, tip }
    }
  }
  const proof = provenBy({ ports, sha, before })
  // A proof of the pushed tree stands over an unfinished run of master; that run's red is filed on the newest head when it ends.
  if (proof.stands) return master.pending ? { ...proof, unfinished: master.pending.url } : proof
  if (!master.pending) return proof
  return full(`${proof.reason}, and an earlier run of master is unfinished (${master.pending.url})`)
}

/** The jobs a dispatch that names a commit leaves out, with why. */
export interface Reduction {
  reduced: boolean
  reason: string
}

const concluded = (jobs: RunJob[], name: string, conclusion: string): boolean =>
  jobs.some((job) => job.name === name && job.conclusion === conclusion)

const staticGreen = (jobs: RunJob[]): boolean =>
  STATIC_JOBS.every((name) => concluded(jobs, name, 'success'))

const stoodOnPull = (jobs: RunJob[]): boolean =>
  jobs.some((job) =>
    job.steps?.some((step) => step.name === PULL_STEP && step.conclusion === 'success'),
  )

/** The commit's own push run; a cancelled one judged nothing. */
const ownRun = (runs: Run[], sha: string): number =>
  runs.findIndex((run) => run.headSha === sha && run.conclusion !== 'cancelled')

/** Whether the static jobs and the unit suite are proven on the tree of `sha`, so a dispatch on it runs the rest alone. */
export function judgeDispatch({ ports, sha }: { ports: ProvenPorts; sha: string }): Reduction {
  const whole = (reason: string): Reduction => ({ reduced: false, reason })
  const runs = ports.branchRuns()
  if (runs === null) return whole("master's runs cannot be read")
  const own = ownRun(runs, sha)
  if (own === -1) return whole('the commit has no recent push run')
  for (const run of runs.slice(own)) {
    const isOwn = run.headSha === sha
    if (!isOwn && !onlyNotes(ports.change(run.headSha, sha)))
      return whole(`more than notes lies between ${run.headSha} and the commit`)
    const jobs = ports.jobsOf(run.id)
    if (jobs === null) return whole(`the jobs of ${run.url} cannot be read`)
    if (staticGreen(jobs)) return { reduced: true, reason: `they are green in ${run.url}` }
    if (stoodOnPull(jobs))
      return { reduced: true, reason: `${run.url} stood on the green run of its pull request` }
    if (!concluded(jobs, NOTES_JOB, 'success')) return whole(`${run.url} does not prove them`)
  }
  return whole('no recent push run proves them')
}

/** Whether the push run says all a dispatch asks of it: it proved the static jobs, ended, or runs its jobs. */
function settled(run: Run, jobs: RunJob[]): boolean {
  return (
    run.status === 'completed' ||
    stoodOnPull(jobs) ||
    jobs.some(
      (job) => job.name === NOTES_JOB && job.status === 'completed' && job.conclusion !== 'skipped',
    ) ||
    jobs.some((job) => job.name === 'plan' && job.conclusion !== 'skipped')
  )
}

/**
 * Waits for the commit's push run to be judged: `make release` dispatches within a minute of the merge, while job `proven` of that
 * push still runs. A push that runs its jobs is not waited for: they take longer than this dispatch does.
 */
export async function awaitPush({
  ports,
  sha,
  tries,
  sleep,
}: {
  ports: ProvenPorts
  sha: string
  tries: number
  sleep: () => Promise<void>
}): Promise<void> {
  for (let left = tries; left > 0; left--) {
    const runs = ports.branchRuns()
    if (runs === null) return
    const run = runs[ownRun(runs, sha)]
    const jobs = run ? ports.jobsOf(run.id) : []
    if (jobs === null || (run && settled(run, jobs))) return
    await sleep()
  }
}

export function reportDispatch({ reduced, reason }: Reduction): {
  output: string
  summary: string
} {
  return reduced
    ? {
        output: 'run=\nmode=browser\n',
        summary: `The browser suites and both whole matrices run alone. The static jobs and the unit suite are proven on this tree: ${reason}.\n`,
      }
    : { output: 'run=\n', summary: `Every job runs: ${reason}.\n` }
}

/** The text of the job summary and the outputs for a verdict. */
export function report(verdict: Verdict): { output: string; summary: string } {
  if (!verdict.stands)
    return verdict.stamp
      ? {
          output: 'run=\nmode=stamp\n',
          summary:
            'A release commit on a proven parent: the static jobs and the unit suite run, no browser suite.\n',
        }
      : { output: 'run=\n', summary: `Every job runs: ${verdict.reason}.\n` }
  if ('notes' in verdict)
    return {
      output: 'run=notes\nkind=notes\n',
      summary: `Only the release lead or plan rows changed, on a green master: job \`notes\` runs alone.${unfinishedNote(verdict.unfinished)}\n`,
    }
  if ('tip' in verdict)
    return {
      output: `run=tip:${verdict.tip}\nkind=tip\n`,
      summary: `Stands on master's tip \`${verdict.tip}\`: this commit is in its history, and the tip's own push judges a tree that holds it. No job runs for this push.\n`,
    }
  return {
    output: `run=${verdict.run.id}\nkind=pull\n`,
    summary: `Stands on the green run of #${verdict.pull} on head \`${verdict.head}\`: the trees are identical. ${verdict.run.url}${unfinishedNote(verdict.unfinished)}\n`,
  }
}

const unfinishedNote = (url: string | undefined): string =>
  url
    ? ` An earlier run of master is unfinished (${url}); its red is filed on the newest head when it ends.`
    : ''

function gh(args: string[]): unknown {
  const out = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (out.status !== 0) return null
  try {
    return JSON.parse(out.stdout)
  } catch {
    return null
  }
}

/** How far back the judge of a push reads master's runs. */
const RECENT = 30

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

export function jobsOf(repo: string, runId: number): RunJob[] | null {
  const found = gh(['api', `repos/${repo}/actions/runs/${runId}/jobs?per_page=100`]) as {
    jobs?: RunJob[]
  } | null
  return found?.jobs ?? null
}

/**
 * Whether a push run proved less than one that runs its jobs: it skipped them (on a proof, or for notes), or it was a release
 * commit's, whose green ran no layout suite. An unfinished run is not known to have run less until it skips them.
 */
export function ranLess(jobs: RunJob[]): boolean {
  return (
    concluded(jobs, RESULT_JOB, 'skipped') ||
    (concluded(jobs, RESULT_JOB, 'success') && !jobs.some((job) => job.name.startsWith('layout (')))
  )
}

/** `ranLess` of a run of this workflow; null when its jobs cannot be read. */
export function runRanLess(repo: string, runId: number): boolean | null {
  const jobs = jobsOf(repo, runId)
  return jobs && ranLess(jobs)
}

/** What a comparison of two commits says; null when it is none. */
export function changeOf(compared: unknown): Change | null {
  const found = compared as {
    status?: string
    commits?: { commit: { message: string } }[]
    files?: { filename: string; previous_filename?: string }[]
  } | null
  if (!found?.status || !found.commits || !found.files) return null
  return {
    ahead: found.status === 'ahead',
    subjects: found.commits.map(({ commit }) => commit.message.split('\n')[0] ?? ''),
    files:
      found.files.length >= COMPARE_FILES
        ? null
        : found.files.flatMap((file) => [file.filename, file.previous_filename ?? file.filename]),
  }
}

/** The `assets` of `@semantic-release/git` in .releaserc.json. */
export function releaseAssetsIn(config: string): string[] {
  const { plugins } = JSON.parse(config) as {
    plugins: (string | [string, { assets?: string[] }])[]
  }
  for (const plugin of plugins)
    if (Array.isArray(plugin) && plugin[0] === '@semantic-release/git')
      return plugin[1].assets ?? []
  return []
}

/** The first-parent line of `sha` out of GitHub's list of its history; null when that is none. */
export function firstParents(listed: unknown, sha: string): string[] | null {
  if (!Array.isArray(listed)) return null
  const parents = new Map(
    (listed as { sha: string; parents: { sha: string }[] }[]).map((commit) => [
      commit.sha,
      commit.parents[0]?.sha,
    ]),
  )
  const chain: string[] = []
  for (let next: string | undefined = sha; next && parents.has(next); next = parents.get(next))
    chain.push(next)
  return chain.length > 0 ? chain : null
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
      listRuns(['--branch', ref, '--event', 'push'], { repo, limit: RECENT })?.filter(
        (run) => run.id < runId,
      ) ?? null,
    ranLess: (id) => runRanLess(repo, id),
    jobsOf: (id) => jobsOf(repo, id),
    change: (base, head) => changeOf(gh(['api', `repos/${repo}/compare/${base}...${head}`])),
    fullRuns: () => listFullRuns(ref, { repo, limit: RECENT }),
    proofRuns: () => listProofRuns(ref, repo),
    chain: (sha) => firstParents(gh(['api', `repos/${repo}/commits?sha=${sha}&per_page=100`]), sha),
    commitTime: (sha) => {
      const found = gh(['api', `repos/${repo}/git/commits/${sha}`]) as {
        committer?: { date?: string }
      } | null
      return found?.committer?.date ? Date.parse(found.committer.date) : null
    },
    releaseAssets: () => releaseAssetsIn(readFileSync('.releaserc.json', 'utf8')),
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
    runsOn: (sha) => listRuns(['--commit', sha], { repo, limit: RECENT }),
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
    DISPATCH_SHA: asked,
  } = process.env
  const judged = async (): Promise<{ output: string; summary: string }> => {
    if (!sha || !repo || !ref || !runId) return report(full('the run environment is incomplete'))
    const ports = ghPorts({ repo, ref, runId: Number(runId) })
    if (asked) {
      await awaitPush({ ports, sha: asked, tries: 18, sleep: () => Bun.sleep(10_000) })
      return reportDispatch(judgeDispatch({ ports, sha: asked }))
    }
    return report(before ? judge({ ports, sha, before }) : full('the pushed range is unknown'))
  }
  const { output, summary } = await judged()
  process.stdout.write(summary)
  if (process.env['GITHUB_OUTPUT']) appendFileSync(process.env['GITHUB_OUTPUT'], output)
  if (process.env['GITHUB_STEP_SUMMARY'])
    appendFileSync(process.env['GITHUB_STEP_SUMMARY'], summary)
}
