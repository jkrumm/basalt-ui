import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  PULL_STEP,
  STATIC_JOBS,
  awaitPush,
  changeOf,
  firstParents,
  judge,
  judgeDispatch,
  ranLess,
  releaseAssetsIn,
  report,
  reportDispatch,
  runsOfPull,
  testedCommit,
} from './ci-proven'
import type { ProofRun } from './release-proof.ts'
import type { Change, ProvenPorts, PullRun, Run, RunJob } from './ci-proven'

const run = (over: Partial<Run> = {}): Run => ({
  id: 1,
  status: 'completed',
  conclusion: 'success',
  url: 'u',
  event: 'push',
  headSha: 'older',
  ...over,
})

const LEAD = 'packages/basalt-ui/.changes/unreleased/lead.md'
const ROW = 'docs/plan/sweep-b/done/a.yaml'
const change = (files: string[] | null, over: Partial<Change> = {}): Change => ({
  ahead: true,
  subjects: ['fix: x'],
  files,
  ...over,
})

const earlierRun = (over: Partial<PullRun> = {}): PullRun => ({
  ...run({ id: 9, event: 'pull_request' }),
  headSha: 'earlier',
  tree: 'tree',
  ...over,
})

const RELEASED = Date.parse('2026-12-30T12:00:00Z')
const fullRun = (headSha: string, minutes = 10): ProofRun => ({
  id: 1,
  event: 'workflow_dispatch',
  status: 'completed',
  conclusion: 'success',
  headSha,
  createdAt: new Date(RELEASED - (minutes + 20) * 60_000).toISOString(),
  updatedAt: new Date(RELEASED - minutes * 60_000).toISOString(),
})

const ports = (over: Partial<ProvenPorts> = {}): ProvenPorts => ({
  branchRuns: () => [run()],
  ranLess: () => false,
  jobsOf: () => [],
  change: () => change(['src/a.ts']),
  fullRuns: () => [],
  proofRuns: () => ({ full: [fullRun('before')], push: [] }),
  chain: () => ['before', 'earlier'],
  commitTime: () => RELEASED,
  releaseAssets: () =>
    releaseAssetsIn(readFileSync(join(import.meta.dir, '../.releaserc.json'), 'utf8')),
  pullsOf: () => [
    {
      number: 7,
      headSha: 'head',
      headRef: 'branch',
      headRepo: 'o/r',
      createdAt: '2026-01-01T00:00:00Z',
      mergeSha: 'sha',
      merged: true,
    },
  ],
  treeOf: () => 'tree',
  tip: () => 'sha',
  contains: () => true,
  runsOn: () => [run({ id: 2, event: 'pull_request' })],
  pullRuns: () => [],
  ...over,
})

const verdict = (over: Partial<ProvenPorts> = {}) =>
  judge({ ports: ports(over), sha: 'sha', before: 'before' })

describe('judge', () => {
  it('stands on the green pull request run of an identical tree', () => {
    expect(verdict()).toMatchObject({ stands: true, pull: 7, run: { id: 2 } })
    expect(report(verdict()).output).toBe('run=2\nkind=pull\n')
  })

  it.each<[string, Partial<ProvenPorts>]>([
    ['a direct push', { pullsOf: () => [] }],
    ['another tree', { treeOf: (sha) => sha }],
    ['a head without the previous tip', { contains: () => false }],
    [
      'a head with no green run',
      { runsOn: () => [run({ event: 'pull_request', conclusion: 'failure' })] },
    ],
    ['a red master', { branchRuns: () => [run({ conclusion: 'failure' })] }],
    ['no run of master that ran the jobs', { ranLess: () => true }],
    ['unreadable runs', { branchRuns: () => null }],
    ['unreadable jobs', { ranLess: () => null }],
    ['unreadable pulls', { pullsOf: () => null }],
    ['an unreadable history', { contains: () => null }],
    ['an unreadable tip', { tip: () => null }],
    ['an unreadable list of what the tip adds', { tip: () => 'tip', change: () => null }],
    ['an unreadable comparison with the tip', { tip: () => 'tip', contains: () => null }],
  ])('runs every job on %s', (_, over) => {
    expect(verdict(over).stands).toBe(false)
    expect(report(verdict(over)).output).toBe('run=\n')
  })

  it('stands without jobs on a commit behind the tip that contains it, naming the tip', () => {
    const found = verdict({ tip: () => 'tip', pullsOf: () => [] })
    expect(found).toMatchObject({ stands: true, tip: 'tip' })
    expect(report(found).output).toBe('run=tip:tip\nkind=tip\n')
    expect(report(found).summary).toContain('`tip`')
  })

  it.each<[string, string[] | null]>([
    ['the lockfile', ['bun.lock']],
    ["the package's source", ['packages/basalt-ui/src/css/tokens.css']],
    ['more files than GitHub lists', null],
  ])('judges a push behind the tip itself when it changes %s', (_, files) => {
    const behind = (over: Partial<ProvenPorts> = {}) =>
      verdict({
        tip: () => 'tip',
        // the push changes `files`, the tip on top of it a module no part but its own reaches
        change: (base) => change(base === 'before' ? files : ['apps/playground/src/a.ts']),
        ...over,
      })
    expect(behind({ pullsOf: () => [] }).stands).toBe(false)
    expect(behind()).toMatchObject({ stands: true, pull: 7 })
  })

  it('judges a commit that is the tip as before', () => {
    expect(verdict({ tip: () => 'sha' })).toMatchObject({ stands: true, pull: 7, run: { id: 2 } })
    expect(
      verdict({
        tip: () => 'sha',
        runsOn: () => [run({ event: 'pull_request', conclusion: 'failure' })],
      }).stands,
    ).toBe(false)
  })

  it('falls back to the commit own proof when the tip does not contain it', () => {
    expect(verdict({ tip: () => 'tip', contains: () => false }).stands).toBe(false)
    expect(verdict({ tip: () => 'tip', contains: (head) => head === 'head' })).toMatchObject({
      stands: true,
      pull: 7,
    })
  })

  it('runs every job behind the tip while master is red: a jobless success would read as a green master', () => {
    expect(
      verdict({ tip: () => 'tip', branchRuns: () => [run({ conclusion: 'failure' })] }).stands,
    ).toBe(false)
  })

  it('passes over a push the tip covers: it is no green full run of master', () => {
    const covered = verdict({ branchRuns: () => [run({ id: 3 })], ranLess: () => true })
    expect(covered.stands).toBe(false)
    const behind = verdict({
      branchRuns: () => [run({ id: 3 }), run({ id: 1 })],
      ranLess: (id) => id === 3,
    })
    expect(behind).toMatchObject({ stands: true, pull: 7 })
  })

  it('stands over an unfinished earlier run of master when the tree has its own green run', () => {
    const branchRuns = () => [
      run({ id: 3, status: 'in_progress', conclusion: '', url: 'pending' }),
      run(),
    ]
    const found = verdict({ branchRuns, ranLess: () => false })
    expect(found).toMatchObject({ stands: true, pull: 7, unfinished: 'pending' })
    expect(report(found).summary).toContain('pending')
    expect(verdict({ branchRuns, ranLess: (id) => id === 3 })).toMatchObject({ stands: true })
  })

  it('runs every job over an unfinished earlier run of master when the tree has no proof', () => {
    const branchRuns = () => [run({ id: 3, status: 'in_progress', conclusion: '' }), run()]
    const noProof = { branchRuns, ranLess: () => false }
    expect(verdict({ ...noProof, contains: () => false }).stands).toBe(false)
    expect(verdict({ ...noProof, runsOn: () => [] }).stands).toBe(false)
    expect(report(verdict({ ...noProof, contains: () => false })).output).toBe('run=\n')
  })

  it('runs every job when the last finished run of master that ran them is red, behind an unfinished one', () => {
    const branchRuns = () => [
      run({ id: 3, status: 'in_progress', conclusion: '' }),
      run({ id: 2, conclusion: 'failure' }),
      run({ id: 1 }),
    ]
    expect(verdict({ branchRuns, ranLess: () => false }).stands).toBe(false)
  })

  it('takes the newest pull request run of the head, not any green one', () => {
    const runsOn = () => [
      run({ event: 'pull_request', conclusion: 'failure' }),
      run({ event: 'pull_request' }),
    ]
    expect(verdict({ runsOn }).stands).toBe(false)
  })

  const unfinished = () => [run({ event: 'pull_request', status: 'in_progress', conclusion: '' })]

  it.each<[string, ProvenPorts['runsOn']]>([
    ['no run', () => []],
    ['an unfinished run', unfinished],
    ['a cancelled run', () => [run({ event: 'pull_request', conclusion: 'cancelled' })]],
  ])('stands on an earlier head of the same tree when the merged head has %s', (_, runsOn) => {
    const found = verdict({ runsOn, pullRuns: () => [earlierRun()] })
    expect(found).toMatchObject({ stands: true, head: 'earlier', run: { id: 9 } })
    expect(report(found).summary).toContain('earlier')
  })

  it.each<[string, Partial<ProvenPorts>]>([
    ['another tree', { pullRuns: () => [earlierRun({ tree: 'other' })] }],
    ['a red run', { pullRuns: () => [earlierRun({ conclusion: 'failure' })] }],
    [
      'a red run newer than the green one',
      { pullRuns: () => [earlierRun({ conclusion: 'failure' }), earlierRun()] },
    ],
    ['an unreadable lookup', { pullRuns: () => null }],
  ])('runs every job on %s on the earlier head', (_, over) => {
    expect(verdict({ runsOn: unfinished, ...over }).stands).toBe(false)
  })

  it('never passes over a red run of the merged head for an earlier green one', () => {
    const runsOn = () => [run({ event: 'pull_request', conclusion: 'failure' })]
    expect(verdict({ runsOn, pullRuns: () => [earlierRun()] }).stands).toBe(false)
  })

  it('sees a red run behind a newer one that stood on a proof', () => {
    const branchRuns = () => [run({ id: 3 }), run({ id: 4, conclusion: 'failure' })]
    expect(verdict({ branchRuns, ranLess: (id) => id === 3 }).stands).toBe(false)
  })
})

describe('a window of runs that all stood on proofs', () => {
  const proofs = Array.from({ length: 30 }, (_, i) =>
    run({ id: 100 - i, headSha: i === 29 ? 'oldest' : `p${i}` }),
  )
  const nightly = run({ id: 200, event: 'schedule', headSha: 'nightly' })
  const whole = STATIC_JOBS.map((name) => ({ name, status: 'completed', conclusion: 'success' }))
  // master in order: ancient, oldest, nightly, sha, later
  const order = ['ancient', 'oldest', 'nightly', 'sha', 'later']
  const window = (over: Partial<ProvenPorts> = {}) =>
    verdict({
      branchRuns: () => proofs,
      ranLess: () => true,
      fullRuns: () => [nightly],
      jobsOf: () => whole,
      contains: (head, ancestor) =>
        head === 'head' || order.indexOf(ancestor) <= order.indexOf(head),
      ...over,
    })

  it('stands a proven merge on a newer green full run', () => {
    expect(window()).toMatchObject({ stands: true, pull: 7 })
  })

  it('passes over an unfinished full run and a dispatch that left jobs out', () => {
    const fullRuns = () => [
      run({ id: 202, status: 'in_progress', conclusion: '' }),
      run({ id: 201, event: 'workflow_dispatch', headSha: 'nightly' }),
      nightly,
    ]
    expect(window({ fullRuns, jobsOf: (id) => (id === 201 ? [] : whole) }).stands).toBe(true)
  })

  it.each<[string, Partial<ProvenPorts>]>([
    ['a red one', { fullRuns: () => [run({ id: 201, conclusion: 'failure' }), nightly] }],
    ['none', { fullRuns: () => [] }],
    ['an unreadable list', { fullRuns: () => null }],
    ['unreadable jobs', { jobsOf: () => null }],
    ['one that left the static jobs out', { jobsOf: () => [] }],
    ['one older than the window', { fullRuns: () => [{ ...nightly, headSha: 'ancient' }] }],
    ['one the pushed commit does not hold', { fullRuns: () => [{ ...nightly, headSha: 'later' }] }],
  ])('runs every job with %s', (_, over) => {
    expect(window(over).stands).toBe(false)
  })

  it('runs every job on a red push run in the window, whatever the full run says', () => {
    const branchRuns = () => [...proofs, run({ id: 1, conclusion: 'failure' })]
    expect(window({ branchRuns }).stands).toBe(false)
  })
})

describe('testedCommit', () => {
  const sha = 'a'.repeat(40)
  const of = (event: string, displayTitle: string) =>
    testedCommit({ event, displayTitle, headSha: 'tip' })

  it('takes the commit a dispatch names, and none when its title names no full sha', () => {
    expect(of('workflow_dispatch', `CI full run of ${sha}`)).toBe(sha)
    expect(of('workflow_dispatch', 'CI full run of aaaaaaa')).toBe('')
  })

  it('keeps the head of a push run, whatever its title says', () => {
    expect(of('push', `CI full run of ${sha}`)).toBe('tip')
  })
})

describe('a push of notes', () => {
  const direct = (over: Partial<ProvenPorts> = {}) => verdict({ pullsOf: () => [], ...over })

  it('runs job `notes` alone for the release lead and plan rows, with no pull request', () => {
    const found = direct({ change: () => change([LEAD, ROW]) })
    expect(found).toEqual({ stands: true, notes: true })
    expect(report(found).output).toBe('run=notes\nkind=notes\n')
  })

  it.each<[string, Partial<ProvenPorts>]>([
    [
      'a fragment beside the lead',
      { change: () => change([LEAD, LEAD.replace('lead.md', 'Fixed-1.yaml')]) },
    ],
    ['other prose', { change: () => change(['docs/v3/CONTRACT.md']) }],
    ['the old plan file', { change: () => change(['docs/plan.yaml']) }],
    ['a code file', { change: () => change([ROW, 'scripts/ci-plan.ts']) }],
    ['a list GitHub cut off', { change: () => change(null) }],
    ['a rewritten history', { change: () => change([ROW], { ahead: false }) }],
    ['no file at all', { change: () => change([]) }],
    ['an unreadable comparison', { change: () => null }],
    [
      'a red master',
      { change: () => change([ROW]), branchRuns: () => [run({ conclusion: 'failure' })] },
    ],
    [
      'a red run of notes',
      {
        change: () => change([LEAD]),
        branchRuns: () => [run({ id: 3, conclusion: 'failure' }), run()],
        ranLess: (id) => id === 3,
      },
    ],
    ['a master with no recent judged run', { change: () => change([ROW]), ranLess: () => true }],
    [
      'a cancelled run since the last judged one',
      {
        change: () => change([ROW]),
        branchRuns: () => [run({ id: 3, conclusion: 'cancelled' }), run()],
      },
    ],
  ])('runs every job on %s', (_, over) => {
    expect(report(direct(over)).output).toBe('run=\n')
  })

  it('stands over an unfinished run of master, which files its own red', () => {
    const branchRuns = () => [
      run({ id: 3, status: 'in_progress', conclusion: '', url: 'pending' }),
      run(),
    ]
    expect(direct({ change: () => change([LEAD]), branchRuns })).toMatchObject({
      notes: true,
      unfinished: 'pending',
    })
  })

  it('does not stand a code commit on a tip that adds only notes: nothing would judge it', () => {
    const behind = (tipAdds: string[], over: Partial<ProvenPorts> = {}) =>
      verdict({
        tip: () => 'tip',
        change: (base) => change(base === 'sha' ? tipAdds : ['src/a.ts']),
        ...over,
      })
    expect(behind([LEAD], { pullsOf: () => [] }).stands).toBe(false)
    expect(behind([LEAD])).toMatchObject({ stands: true, pull: 7 })
    expect(behind([LEAD, 'src/b.ts'], { pullsOf: () => [] })).toMatchObject({ tip: 'tip' })
  })
})

describe('a release commit', () => {
  const STAMPS = [
    'apps/playground/.basalt/manifest.json',
    'apps/playground/AGENTS.md',
    'apps/playground/src/tokens.css',
    'bun.lock',
    'packages/basalt-ui/.changes/3.60.0.md',
    LEAD,
    'packages/basalt-ui/CHANGELOG.md',
    'packages/basalt-ui/package.json',
  ]
  const release = (
    over: Partial<ProvenPorts> = {},
    files = STAMPS,
    subjects = ['chore: release 3.60.0'],
  ) =>
    report(verdict({ pullsOf: () => [], change: () => change(files, { subjects }), ...over }))
      .output

  it('leaves out the browser suites on a parent with a green full run, also when no recent run was judged', () => {
    expect(release()).toBe('run=\nmode=stamp\n')
    expect(release({ ranLess: () => true })).toBe('run=\nmode=stamp\n')
  })

  /** a parent with no full run of its own: `earlier` has one that ended `minutes` before the release commit */
  const byAncestor = (minutes: number) =>
    release({
      proofRuns: () => ({
        full: [fullRun('earlier', minutes)],
        push: [{ ...fullRun('before'), event: 'push' }],
      }),
    })

  it('takes a parent proven by an ancestor, up to 75 minutes before the release commit', () => {
    expect(byAncestor(74)).toBe('run=\nmode=stamp\n')
    expect(byAncestor(76)).toBe('run=\n')
  })

  it.each<[string, string]>([
    ['one more file', release({}, [...STAMPS, 'packages/basalt-ui/src/index.ts'])],
    [
      'a file beside a listed directory',
      release({}, [...STAMPS, 'packages/basalt-ui/.changes-x/a.md']),
    ],
    ['two commits', release({}, STAMPS, ['fix: x', 'chore: release 3.60.0'])],
    ['another subject', release({}, STAMPS, ['chore: release the brake'])],
    ['an unproven parent', release({ proofRuns: () => ({ full: [], push: [] }) })],
    ['unreadable full runs', release({ proofRuns: () => ({ full: null, push: null }) })],
    ['a release commit of unknown time', release({ commitTime: () => null })],
    ['a red master', release({ branchRuns: () => [run({ conclusion: 'failure' })] })],
  ])('runs every job on %s', (_, output) => {
    expect(output).toBe('run=\n')
  })
})

describe('firstParents', () => {
  const commit = (sha: string, ...parents: string[]) => ({
    sha,
    parents: parents.map((parent) => ({ sha: parent })),
  })

  it('follows the first parent alone', () => {
    const listed = [commit('c', 'b', 'x'), commit('x', 'a'), commit('b', 'a'), commit('a')]
    expect(firstParents(listed, 'c')).toEqual(['c', 'b', 'a'])
  })

  it('is nothing for an unreadable list or one without the commit', () => {
    expect(firstParents(null, 'c')).toBeNull()
    expect(firstParents([commit('a')], 'c')).toBeNull()
  })
})

const job = (
  name: string,
  conclusion: string | null = 'success',
  steps: RunJob['steps'] = [],
): RunJob => ({
  name,
  status: conclusion === null ? 'in_progress' : 'completed',
  conclusion,
  steps,
})
const skipped = [job('plan', 'skipped'), job('ci', 'skipped')]
const STATIC = STATIC_JOBS.map((name) => job(name))
const ran = [job('plan'), ...STATIC, job('layout (1/4)'), job('ci')]
const onPull = [job('proven', 'success', [{ name: PULL_STEP, conclusion: 'success' }]), ...skipped]
const onTip = [job('proven', 'success', [{ name: PULL_STEP, conclusion: 'skipped' }]), ...skipped]
const asNotes = [...onTip, job('notes')]

describe('ranLess', () => {
  it.each<[string, RunJob[], boolean]>([
    ['a run that stood on a proof', onPull, true],
    ['a run of notes', asNotes, true],
    ["a release commit's green", [job('plan'), ...STATIC, job('ci')], true],
    ["a release commit's red", [job('plan'), ...STATIC, job('ci', 'failure')], false],
    ['a run of every job', ran, false],
    ['a run still judging', [job('proven', null)], false],
  ])('%s', (_, jobs, less) => {
    expect(ranLess(jobs)).toBe(less)
  })
})

describe('judgeDispatch', () => {
  /** master's push runs newest first, as [commit, its jobs]; `between` is what lies from an older commit to the head */
  const dispatch = (pushes: [string, RunJob[] | null][], between: Change | null = change([LEAD])) =>
    judgeDispatch({
      sha: 'head',
      ports: ports({
        branchRuns: () => pushes.map(([headSha], id) => run({ id, headSha })),
        jobsOf: (id) => pushes[id]![1],
        change: () => between,
      }),
    }).reduced

  it("leaves out what the commit's own push run proved, or the pull request run it stood on", () => {
    expect(dispatch([['head', ran]])).toBe(true)
    expect(
      dispatch([
        ['newer', asNotes],
        ['head', onPull],
      ]),
    ).toBe(true)
  })

  it('takes the proof of an ancestor when only notes lie between', () => {
    expect(
      dispatch([
        ['head', asNotes],
        ['parent', onPull],
      ]),
    ).toBe(true)
    expect(
      dispatch([
        ['head', asNotes],
        ['notes', asNotes],
        ['older', ran],
      ]),
    ).toBe(true)
  })

  it.each<[string, [string, RunJob[] | null][], Change | null]>([
    ['a commit with no push run', [['other', ran]], change([LEAD])],
    [
      'a push contained in the tip',
      [
        ['head', onTip],
        ['parent', ran],
      ],
      change(['src/a.ts']),
    ],
    [
      'a push contained in the tip, over a proven parent',
      [
        ['head', onTip],
        ['parent', ran],
      ],
      change([LEAD]),
    ],
    [
      'a red static job',
      [['head', [job('checks', 'failure'), ...STATIC.slice(1)]]],
      change([LEAD]),
    ],
    [
      'a static job still running',
      [['head', [...STATIC.slice(1), job('checks', null)]]],
      change([LEAD]),
    ],
    ['unreadable jobs', [['head', null]], change([LEAD])],
    [
      'notes over an unproven parent',
      [
        ['head', asNotes],
        ['parent', onTip],
      ],
      change([LEAD]),
    ],
    [
      'notes over a parent with a red job',
      [
        ['head', asNotes],
        ['parent', [job('unit', 'failure')]],
      ],
      change([LEAD]),
    ],
    [
      'notes over a proven commit with code between',
      [
        ['head', asNotes],
        ['parent', ran],
      ],
      change([LEAD, 'src/a.ts']),
    ],
    [
      'notes over a comparison that cannot be read',
      [
        ['head', asNotes],
        ['parent', ran],
      ],
      null,
    ],
    [
      'red notes over a proven parent',
      [
        ['head', [...onTip, job('notes', 'failure')]],
        ['parent', ran],
      ],
      change([LEAD]),
    ],
    ['notes with no older run', [['head', asNotes]], change([LEAD])],
  ])('runs every job on %s', (_, pushes, between) => {
    expect(dispatch(pushes, between)).toBe(false)
  })

  it('passes over a cancelled run of the commit', () => {
    const branchRuns = () => [run({ id: 2, headSha: 'head', conclusion: 'cancelled' })]
    expect(
      judgeDispatch({ sha: 'head', ports: ports({ branchRuns, jobsOf: () => ran }) }).reduced,
    ).toBe(false)
  })

  it('names the mode only when it leaves jobs out', () => {
    expect(reportDispatch({ reduced: true, reason: 'r' }).output).toBe('run=\nmode=browser\n')
    expect(reportDispatch({ reduced: false, reason: 'r' }).output).toBe('run=\n')
  })
})

describe('awaitPush', () => {
  const sleeps = async (states: (RunJob[] | null)[], status = 'in_progress') => {
    let slept = 0
    await awaitPush({
      sha: 'head',
      tries: 5,
      sleep: async () => void slept++,
      ports: ports({
        branchRuns: () => [run({ headSha: 'head', status, conclusion: '' })],
        jobsOf: () => states[Math.min(slept, states.length - 1)]!,
      }),
    })
    return slept
  }
  const judging = [job('proven', null)]

  it('waits until the push is judged, and through its notes job', async () => {
    expect(await sleeps([judging, judging, onPull])).toBe(2)
    expect(await sleeps([judging, [...onTip, job('notes', null)], asNotes])).toBe(2)
  })

  it('does not wait for a push that runs its jobs, one that ended, or one it cannot read', async () => {
    expect(await sleeps([[job('proven'), job('plan', null)]])).toBe(0)
    expect(await sleeps([onTip], 'completed')).toBe(0)
    expect(await sleeps([null])).toBe(0)
  })

  it('gives up after its tries', async () => {
    expect(await sleeps([judging])).toBe(5)
  })
})

describe('changeOf', () => {
  const compared = (
    files: { filename: string; previous_filename?: string }[],
    status = 'ahead',
  ) => ({
    status,
    commits: [{ commit: { message: 'docs: x\n\nbody' } }],
    files,
  })

  it('reads a rename as both its paths, so code moved under docs/plan is no note', () => {
    expect(changeOf(compared([{ filename: ROW, previous_filename: 'src/a.ts' }]))).toEqual({
      ahead: true,
      subjects: ['docs: x'],
      files: [ROW, 'src/a.ts'],
    })
  })

  it('has no list where GitHub cut it off, and nothing for an answer that is no comparison', () => {
    const many = Array.from({ length: 300 }, (_, i) => ({ filename: `docs/plan/${i}.yaml` }))
    expect(changeOf(compared(many))?.files).toBeNull()
    expect(changeOf(compared([], 'diverged'))?.ahead).toBe(false)
    expect(changeOf(null)).toBeNull()
    expect(changeOf({ message: 'Not Found' })).toBeNull()
  })
})

describe('runsOfPull', () => {
  const pull = ports().pullsOf('sha')![0]!
  const listed = (over: Partial<Parameters<typeof runsOfPull>[0][number]> = {}) => ({
    id: 1,
    status: 'completed',
    conclusion: 'success',
    html_url: 'u',
    event: 'pull_request',
    created_at: '2026-01-02T00:00:00Z',
    head_sha: 'earlier',
    head_commit: { tree_id: 'tree' },
    head_repository: { full_name: 'o/r' },
    ...over,
  })

  it('leaves out a fork and a run from before the pull request', () => {
    const runs = [
      listed(),
      listed({ id: 2, head_repository: { full_name: 'fork/r' } }),
      listed({ id: 3, created_at: '2025-12-31T00:00:00Z' }),
    ]
    expect(runsOfPull(runs, pull)).toMatchObject([{ id: 1, headSha: 'earlier', tree: 'tree' }])
  })

  it('reads nothing when a run names no tree or the head repository is gone', () => {
    expect(runsOfPull([listed({ head_commit: null })], pull)).toBeNull()
    expect(runsOfPull([listed()], { ...pull, headRepo: null })).toBeNull()
  })
})

describe('the workflow', () => {
  const workflow = readFileSync(join(import.meta.dir, '../.github/workflows/ci.yml'), 'utf8')

  // The tip may have stood on a proof and writes no verdict, so a red of an older push run is filed on it.
  it('files a red push run on the newest master head, a late green one on its own commit', () => {
    expect(workflow).toContain(
      'if [ "$GITHUB_EVENT_NAME" = push ] && [ "$RUN_SHA" != "$head" ] && [ "$STATE" = success ]; then head="$RUN_SHA"; fi',
    )
  })

  const jobText = (name: string): string =>
    workflow.split(/^  (?=[a-z]+:$)/m).find((text) => text.startsWith(`${name}:\n`)) ?? ''

  it('checks out what the judge imports', () => {
    const script = readFileSync(join(import.meta.dir, 'ci-proven.ts'), 'utf8')
    const imported = [...script.matchAll(/from '\.\/([\w-]+)(?:\.ts)?'$/gm)].map((m) => m[1])
    expect(imported).not.toHaveLength(0)
    for (const name of imported) expect(jobText('proven')).toContain(`scripts/${name}.ts\n`)
  })

  it('marks a push that stood on a pull request run, by the step a dispatch reads', () => {
    expect(jobText('proven')).toContain(
      `- name: ${PULL_STEP}\n        if: steps.judge.outputs.kind == 'pull'\n`,
    )
  })

  it('judges only a dispatch that names a commit: one that names none stays whole, as the nightly', () => {
    expect(jobText('proven')).toContain(
      "if: github.event_name == 'push' || (github.event_name == 'workflow_dispatch' && inputs.sha != '')",
    )
  })

  // A whole-history fetch has stalled past the limit of `ci` and cancelled a green run.
  it('checks out the head alone in the summary job, and fetches history for the report of a red run', () => {
    const ci = jobText('ci')
    expect(ci).not.toContain('fetch-depth')
    expect(ci).toContain(
      'git fetch --unshallow --no-tags origin "$CI_HEAD_SHA"\n          bun scripts/ci-report.ts',
    )
  })

  it('runs the notes checks in a job whose red is not swallowed', () => {
    const notes = jobText('notes')
    expect(notes).toContain("if: needs.proven.outputs.kind == 'notes'")
    expect(notes).not.toContain('continue-on-error')
    expect(notes).toContain('bunx commitlint --from "$BEFORE_SHA" --to "$GITHUB_SHA"')
    expect(notes).toContain('bun scripts/check-legacy-names.ts')
  })

  // A skipped `proven` (every pull request) would otherwise skip the jobs downstream of it.
  it('gates plan, parts and ci with a status function of their own', () => {
    expect(workflow).toContain("if: ${{ !cancelled() && needs.proven.outputs.run == '' }}")
    expect(workflow).toContain("if: ${{ !cancelled() && needs.plan.result == 'success' }}")
    expect(workflow).toContain("if: ${{ always() && needs.proven.outputs.run == '' }}")
  })
})
