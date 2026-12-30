import { describe, expect, it } from 'bun:test'
import { prove, testedCommit } from './release-proof.ts'
import type { ProofInput, ProofRun } from './release-proof.ts'

const AT = Date.parse('2026-12-30T12:00:00Z')
const ago = (minutes: number): string => new Date(AT - minutes * 60_000).toISOString()

const run = (headSha: string, over: Partial<ProofRun> = {}): ProofRun => ({
  id: 1,
  event: 'workflow_dispatch',
  status: 'completed',
  conclusion: 'success',
  headSha,
  createdAt: ago(40),
  updatedAt: ago(10),
  ...over,
})
const pushed = (headSha: string, over: Partial<ProofRun> = {}): ProofRun =>
  run(headSha, { id: 5, event: 'push', ...over })

const verdict = (over: Partial<ProofInput> = {}) =>
  prove({
    head: 'head',
    at: AT,
    maxAgeMinutes: 60,
    full: [run('old')],
    push: [pushed('head'), pushed('mid')],
    chain: ['head', 'mid', 'old', 'older'],
    ...over,
  })

describe('prove', () => {
  it('takes a green full run on the head', () => {
    expect(verdict({ full: [run('head')], push: [] })).toMatchObject({
      kind: 'proven',
      run: { headSha: 'head' },
    })
  })

  it('takes a green full run on an ancestor 59 minutes old, and refuses one 61 minutes old', () => {
    expect(verdict({ full: [run('old', { updatedAt: ago(59) })] })).toMatchObject({
      kind: 'proven',
      run: { headSha: 'old' },
    })
    expect(verdict({ full: [run('old', { updatedAt: ago(61) })] }).kind).toBe('none')
  })

  it('refuses a 50-minute-old run at the window check and takes it at the last one', () => {
    const full = [run('old', { updatedAt: ago(50) })]
    expect(verdict({ full, maxAgeMinutes: 45 }).kind).toBe('none')
    expect(verdict({ full, maxAgeMinutes: 60 }).kind).toBe('proven')
  })

  it.each<[string, Partial<ProofInput>]>([
    [
      'a red push run between',
      { push: [pushed('head'), pushed('mid', { conclusion: 'failure' })] },
    ],
    ['a red later full run', { full: [run('mid', { id: 2, conclusion: 'failure' }), run('old')] }],
    ['a red full run on the head', { full: [run('head', { conclusion: 'failure' }), run('old')] }],
    [
      'a red later run of an unknown commit',
      { full: [run('', { id: 2, conclusion: 'timed_out' }), run('old')] },
    ],
    ['a red push run of the head', { push: [pushed('head', { conclusion: 'failure' })] }],
    ['a head with no push run', { push: [pushed('mid')] }],
    ['a full run on no ancestor', { full: [run('elsewhere')] }],
  ])('refuses %s', (_, over) => {
    expect(verdict(over).kind).toBe('none')
  })

  it('passes over a red run at or before the proven commit, and a cancelled one after it', () => {
    const push = [
      pushed('head'),
      pushed('mid', { conclusion: 'cancelled' }),
      pushed('old', { conclusion: 'failure' }),
      pushed('older', { conclusion: 'failure' }),
    ]
    expect(verdict({ push }).kind).toBe('proven')
  })

  it("waits for the head's unfinished push run", () => {
    const push = [pushed('head', { status: 'in_progress', conclusion: '' })]
    expect(verdict({ push })).toMatchObject({ kind: 'wait', on: 'push', run: { headSha: 'head' } })
  })

  it('waits for a full run on the head, or on an ancestor started under 60 minutes ago', () => {
    const going = { status: 'in_progress', conclusion: '' }
    expect(verdict({ full: [run('head', going)] })).toMatchObject({ kind: 'wait', on: 'full' })
    expect(verdict({ full: [run('old', going)] })).toMatchObject({ kind: 'wait', on: 'full' })
    expect(verdict({ full: [run('old', { ...going, createdAt: ago(61) })] }).kind).toBe('none')
  })

  it('waits for a run going on an ancestor for 60 minutes, whatever age a proof may have', () => {
    const full = [run('old', { status: 'in_progress', conclusion: '', createdAt: ago(50) })]
    expect(verdict({ full, maxAgeMinutes: 45 })).toMatchObject({ kind: 'wait', on: 'full' })
  })

  it.each<[string, Partial<ProofInput>]>([
    ['the push runs', { push: null }],
    ['the history', { chain: null }],
  ])('counts only a full run on the exact head when %s cannot be read', (_, over) => {
    expect(verdict(over).kind).toBe('none')
    expect(verdict({ ...over, full: [run('head')] }).kind).toBe('proven')
  })

  it('proves nothing when the full runs cannot be read', () => {
    expect(verdict({ full: null }).kind).toBe('none')
  })
})

describe('testedCommit', () => {
  const sha = 'a'.repeat(40)
  it('reads the commit of a dispatch out of its title', () => {
    const of = { event: 'workflow_dispatch', headSha: 'tip' }
    expect(testedCommit({ ...of, displayTitle: `CI full run of ${sha}` })).toBe(sha)
    expect(testedCommit({ ...of, displayTitle: 'CI' })).toBe('')
    expect(testedCommit({ event: 'schedule', headSha: 'tip', displayTitle: '' })).toBe('tip')
  })
})
