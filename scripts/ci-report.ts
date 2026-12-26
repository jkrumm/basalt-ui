#!/usr/bin/env bun
/**
 * What a red full run says (.github/workflows/ci.yml, job `ci`, a step that runs when a job failed on master or on a dispatch): the
 * first failing test or cell, the jobs and steps that failed, and the commits since the last green full run, so whoever reads the run
 * (the factory files a signal for a red run on master, project.yaml `signals.github.checks`) starts at the cause, not at 19 job logs.
 *
 * Usage: GH_TOKEN=... GITHUB_REPOSITORY=... GITHUB_RUN_ID=... bun scripts/ci-report.ts [<log-dir>...]
 * Each <log-dir> holds shard logs (layout-shard-*.log, quality-matrix-shard-*.log); a failed job with none (the unit suite, the static
 * jobs) is read from its job log through the API.
 */
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { runRanLess } from './ci-proven'

export interface JobStep {
  name: string
  conclusion: string | null
}
export interface Job {
  id: number
  name: string
  conclusion: string | null
  steps: JobStep[]
}

/** The first `(fail)` line of a bun log (a test or a matrix cell), or null. */
export function firstFailingTest(log: string): string | null {
  const line = log.split('\n').find((l) => l.startsWith('(fail) '))
  return line ? line.replace(/^\(fail\) /, '').replace(/ \[[\d.]+m?s\]$/, '') : null
}

/** The first line a job log blames when no test did: an `error:` line or a GitHub `##[error]` line. */
export function firstError(log: string): string | null {
  const line = log.split('\n').find((l) => /(^|\s)(error:|##\[error\])/.test(l))
  return line
    ? line
        .replace(/^\S+\s/, '')
        .trim()
        .slice(0, 300)
    : null
}

/** The jobs that failed, with the steps that failed in each, in the order the run lists them. */
export function failedJobs(jobs: readonly Job[]): { name: string; steps: string[] }[] {
  return jobs
    .filter((job) => job.conclusion === 'failure')
    .map((job) => ({
      name: job.name,
      steps: job.steps.filter((s) => s.conclusion === 'failure').map((s) => s.name),
    }))
}

export interface Report {
  runUrl: string
  sha: string
  failed: { name: string; steps: string[] }[]
  /** the first failing test or cell with the job that ran it, or what the first failed job's log blames */
  first: { job: string; text: string } | null
  lastGreen: string | null
  commits: string[]
}

export function render(report: Report): string {
  const lines = [`## Red full run on ${report.sha.slice(0, 8)}`, '']
  lines.push(
    report.first
      ? `**First failure:** \`${report.first.text}\` (${report.first.job})`
      : '**First failure:** no failing test line found; read the failed jobs below',
    '',
    '**Failed jobs:**',
    ...report.failed.map(
      (job) => `- ${job.name}${job.steps.length > 0 ? `: ${job.steps.join(', ')}` : ''}`,
    ),
    '',
  )
  if (report.lastGreen === null)
    lines.push('**Since the last green full run:** no green full run found on master.')
  else {
    lines.push(`**Commits since the last green full run (${report.lastGreen.slice(0, 8)}):**`)
    lines.push(
      ...(report.commits.length > 0
        ? report.commits.map((c) => `- ${c}`)
        : ['- none: the same head ran green before; a flake or an environment change']),
    )
  }
  return lines.join('\n') + '\n'
}

export interface GreenRun {
  headSha: string
  event: string
  databaseId: number
  displayTitle: string
}

/**
 * The head of the newest green run a red one is compared with, or null. The runs come newest first; in a burst of
 * pushes a newer commit's run is green before an older one's is red, so only an ancestor of the red commit counts.
 */
export function lastGreenHead(
  runs: readonly GreenRun[],
  red: { sha: string; event: string; runId: string },
  ports: {
    isAncestor(ancestor: string, of: string): boolean
    ranLess(runId: number): boolean | null
  },
): string | null {
  const green = runs.find(
    (run) =>
      provesAsMuch(red.event, run.event) &&
      String(run.databaseId) !== red.runId &&
      ports.isAncestor(fullRunHead(run), red.sha) &&
      // a push that stood on its pull request's run proved only that selection, a release commit's the static jobs and the unit suite
      (run.event !== 'push' || ports.ranLess(run.databaseId) === false),
  )
  return green ? fullRunHead(green) : null
}

// ── the command line ───────────────────────────────────────────────────────

function gh(args: string[]): string | null {
  const out = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return out.status === 0 ? out.stdout : null
}

function git(args: string[]): string | null {
  const out = spawnSync('git', args, { encoding: 'utf8' })
  return out.status === 0 ? out.stdout.trim() : null
}

function logsUnder(dir: string): { name: string; text: string }[] {
  const out: { name: string; text: string }[] = []
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir).toSorted()) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) out.push(...logsUnder(path))
    else if (entry.endsWith('.log'))
      out.push({ name: entry.replace(/\.log$/, ''), text: readFileSync(path, 'utf8') })
  }
  return out
}

/**
 * The runs whose green says the master head before a red run was whole. A red full run (the nightly, a dispatch) is held to the
 * last green full run; a red push run, which proves the unit and layout suites and the matrices' core, to any green run of master.
 */
export function provesAsMuch(redEvent: string, greenEvent: string): boolean {
  const full = ['schedule', 'workflow_dispatch']
  return full.includes(greenEvent) || (!full.includes(redEvent) && greenEvent === 'push')
}

/**
 * The commit a run proved: a push run's or the nightly's head, and for a dispatch the sha its title names (`CI full run of <sha>`),
 * because a dispatch runs on the tip of its ref while it checks out the sha it was given.
 */
export function fullRunHead(run: { event: string; headSha: string; displayTitle: string }): string {
  if (run.event !== 'workflow_dispatch') return run.headSha
  return /CI full run of ([0-9a-f]{40})/.exec(run.displayTitle)?.[1] ?? run.headSha
}

if (import.meta.main) {
  const repo = process.env['GITHUB_REPOSITORY'] ?? ''
  const runId = process.env['GITHUB_RUN_ID'] ?? ''
  // the commit this run tested: a dispatch names it (`inputs.sha`), the workflow passes it here
  const sha = process.env['CI_HEAD_SHA'] || (process.env['GITHUB_SHA'] ?? '')
  const jobsJson = gh([
    'api',
    `repos/${repo}/actions/runs/${runId}/jobs?per_page=100`,
    '--jq',
    '.jobs',
  ])
  const jobs = jobsJson ? (JSON.parse(jobsJson) as Job[]) : []
  const failed = failedJobs(jobs)

  const shardLogs = process.argv.slice(2).flatMap((dir) => logsUnder(dir))
  let first: Report['first'] = null
  for (const log of shardLogs) {
    const text = firstFailingTest(log.text)
    if (text) {
      first = { job: log.name, text }
      break
    }
  }
  for (const job of jobs.filter((j) => j.conclusion === 'failure')) {
    if (first) break
    const text = gh(['api', `repos/${repo}/actions/jobs/${job.id}/logs`])
    const line = text ? (firstFailingTest(text.replace(/^\S+Z /gm, '')) ?? firstError(text)) : null
    if (line) first = { job: job.name, text: line }
  }

  // the last green run that proves as much as this one: master's runs, newest first, before this one
  const runs = gh([
    'run',
    'list',
    '--workflow',
    'ci.yml',
    '--branch',
    'master',
    '--status',
    'success',
    '--limit',
    // a day of master holds more than thirty push runs, and the green nightly behind a red one is further back
    '100',
    '--json',
    'headSha,event,databaseId,displayTitle',
  ])
  const green = lastGreenHead(
    runs ? (JSON.parse(runs) as GreenRun[]) : [],
    { sha, event: process.env['GITHUB_EVENT_NAME'] ?? 'push', runId },
    {
      isAncestor: (ancestor, of) => git(['merge-base', '--is-ancestor', ancestor, of]) !== null,
      ranLess: (id) => runRanLess(repo, id),
    },
  )
  const commits = green
    ? (git(['log', '--format=%h %an %s', `${green}..${sha}`]) ?? '')
        .split('\n')
        .filter(Boolean)
        .slice(0, 40)
    : []
  const text = render({
    runUrl: `https://github.com/${repo}/actions/runs/${runId}`,
    sha,
    failed,
    first,
    lastGreen: green,
    commits,
  })
  console.log(text)
  if (process.env['GITHUB_STEP_SUMMARY']) appendFileSync(process.env['GITHUB_STEP_SUMMARY'], text)
}
