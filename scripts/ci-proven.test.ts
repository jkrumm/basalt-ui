import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { judge, report, runsOfPull } from './ci-proven'
import type { ProvenPorts, PullRun, Run } from './ci-proven'

const run = (over: Partial<Run> = {}): Run => ({
  id: 1,
  status: 'completed',
  conclusion: 'success',
  url: 'u',
  event: 'push',
  ...over,
})

const earlierRun = (over: Partial<PullRun> = {}): PullRun => ({
  ...run({ id: 9, event: 'pull_request' }),
  headSha: 'earlier',
  tree: 'tree',
  ...over,
})

const ports = (over: Partial<ProvenPorts> = {}): ProvenPorts => ({
  branchRuns: () => [run()],
  stoodOnProof: () => false,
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
    expect(report(verdict()).output).toBe('run=2\n')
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
    ['no run of master that ran the jobs', { stoodOnProof: () => true }],
    ['unreadable runs', { branchRuns: () => null }],
    ['unreadable jobs', { stoodOnProof: () => null }],
    ['unreadable pulls', { pullsOf: () => null }],
    ['an unreadable history', { contains: () => null }],
    ['an unreadable tip', { tip: () => null }],
    ['an unreadable comparison with the tip', { tip: () => 'tip', contains: () => null }],
  ])('runs every job on %s', (_, over) => {
    expect(verdict(over).stands).toBe(false)
    expect(report(verdict(over)).output).toBe('run=\n')
  })

  it('stands without jobs on a commit behind the tip that contains it, naming the tip', () => {
    const found = verdict({ tip: () => 'tip', pullsOf: () => [] })
    expect(found).toMatchObject({ stands: true, tip: 'tip' })
    expect(report(found).output).toBe('run=tip:tip\n')
    expect(report(found).summary).toContain('`tip`')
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
    const covered = verdict({ branchRuns: () => [run({ id: 3 })], stoodOnProof: () => true })
    expect(covered.stands).toBe(false)
    const behind = verdict({
      branchRuns: () => [run({ id: 3 }), run({ id: 1 })],
      stoodOnProof: (id) => id === 3,
    })
    expect(behind).toMatchObject({ stands: true, pull: 7 })
  })

  it('stands over an unfinished earlier run of master when the tree has its own green run', () => {
    const branchRuns = () => [
      run({ id: 3, status: 'in_progress', conclusion: '', url: 'pending' }),
      run(),
    ]
    const found = verdict({ branchRuns, stoodOnProof: () => false })
    expect(found).toMatchObject({ stands: true, pull: 7, unfinished: 'pending' })
    expect(report(found).summary).toContain('pending')
    expect(verdict({ branchRuns, stoodOnProof: (id) => id === 3 })).toMatchObject({ stands: true })
  })

  it('runs every job over an unfinished earlier run of master when the tree has no proof', () => {
    const branchRuns = () => [run({ id: 3, status: 'in_progress', conclusion: '' }), run()]
    const noProof = { branchRuns, stoodOnProof: () => false }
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
    expect(verdict({ branchRuns, stoodOnProof: () => false }).stands).toBe(false)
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
    expect(verdict({ branchRuns, stoodOnProof: (id) => id === 3 }).stands).toBe(false)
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
  it('files a red push run on the newest master head, a green one only on the tip', () => {
    expect(workflow).toContain(
      'if [ "$GITHUB_EVENT_NAME" = push ] && [ "$RUN_SHA" != "$head" ] && [ "$STATE" = success ]; then exit 0; fi',
    )
  })

  it('bases the contract check on the commit before a push', () => {
    expect(workflow).toContain("github.event_name == 'push' && github.event.before")
  })

  // A skipped `proven` (every pull request) would otherwise skip the jobs downstream of it.
  it('gates plan, parts and ci with a status function of their own', () => {
    expect(workflow).toContain("if: ${{ !cancelled() && needs.proven.outputs.run == '' }}")
    expect(workflow).toContain("if: ${{ !cancelled() && needs.plan.result == 'success' }}")
    expect(workflow).toContain("if: ${{ always() && needs.proven.outputs.run == '' }}")
  })
})
