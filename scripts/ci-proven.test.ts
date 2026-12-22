import { describe, expect, it } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { judge, report } from './ci-proven'
import type { ProvenPorts, Run } from './ci-proven'

const run = (over: Partial<Run> = {}): Run => ({
  id: 1,
  status: 'completed',
  conclusion: 'success',
  url: 'u',
  event: 'push',
  ...over,
})

const ports = (over: Partial<ProvenPorts> = {}): ProvenPorts => ({
  branchRuns: () => [run()],
  stoodOnProof: () => false,
  pullsOf: () => [{ number: 7, headSha: 'head', mergeSha: 'sha', merged: true }],
  treeOf: () => 'tree',
  contains: () => true,
  runsOn: () => [run({ id: 2, event: 'pull_request' })],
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
  ])('runs every job on %s', (_, over) => {
    expect(verdict(over).stands).toBe(false)
    expect(report(verdict(over)).output).toBe('run=\n')
  })

  it('runs every job while an earlier run that may run the jobs is unfinished', () => {
    const branchRuns = () => [run({ id: 3, status: 'in_progress', conclusion: '' }), run()]
    expect(verdict({ branchRuns, stoodOnProof: () => false }).stands).toBe(false)
    expect(verdict({ branchRuns, stoodOnProof: (id) => id === 3 }).stands).toBe(true)
  })

  it('takes the newest pull request run of the head, not any green one', () => {
    const runsOn = () => [
      run({ event: 'pull_request', conclusion: 'failure' }),
      run({ event: 'pull_request' }),
    ]
    expect(verdict({ runsOn }).stands).toBe(false)
  })

  it('sees a red run behind a newer one that stood on a proof', () => {
    const branchRuns = () => [run({ id: 3 }), run({ id: 4, conclusion: 'failure' })]
    expect(verdict({ branchRuns, stoodOnProof: (id) => id === 3 }).stands).toBe(false)
  })
})

describe('the workflow', () => {
  const workflow = readFileSync(join(import.meta.dir, '../.github/workflows/ci.yml'), 'utf8')

  // A skipped `proven` (every pull request) would otherwise skip the jobs downstream of it.
  it('gates plan, parts and ci with a status function of their own', () => {
    expect(workflow).toContain("if: ${{ !cancelled() && needs.proven.outputs.run == '' }}")
    expect(workflow).toContain("if: ${{ !cancelled() && needs.plan.result == 'success' }}")
    expect(workflow).toContain("if: ${{ always() && needs.proven.outputs.run == '' }}")
  })
})
