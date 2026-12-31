import { describe, expect, it } from 'bun:test'
import { astroState } from './ci-astro-red'
import type { RunJob } from './ci-proven'

const job = (name: string, conclusion: string | null): RunJob => ({
  name,
  status: conclusion === null ? 'in_progress' : 'completed',
  conclusion,
})

const whole = (...conclusions: (string | null)[]): RunJob[] =>
  conclusions.map((conclusion, i) => job(`whole astro-matrix (${i + 1}/3)`, conclusion))

const state = (...runs: (RunJob[] | null)[]) =>
  astroState(
    runs.map((_, id) => ({ id })),
    (id) => runs[id] ?? null,
  )

describe('astroState', () => {
  it('stays red over later runs that measured one part per family', () => {
    const smoke = [job('astro-matrix', 'success')]
    expect(state(smoke, smoke, whole('success', 'failure', 'success'))).toBe('red')
  })

  it('a later run that measured every part green heals it', () => {
    expect(state(whole('success', 'success', 'success'), whole('failure'))).toBe('green')
  })

  it('passes over a run still going or cancelled, and takes a failed job at once', () => {
    const red = whole('failure', 'success', 'success')
    expect(state(whole('success', null, 'success'), red)).toBe('red')
    expect(state(whole('cancelled', 'cancelled', 'cancelled'), red)).toBe('red')
    expect(state(whole(null, 'failure', null), whole('success'))).toBe('red')
  })

  it('is green where no run measured every part', () => {
    expect(state([job('astro-matrix', 'failure')], [])).toBe('green')
  })

  it('is unknown where a full window holds no run of every part: a red one may lie behind it', () => {
    const smoke = [job('astro-matrix', 'success')]
    expect(astroState([{ id: 1 }, { id: 0 }], () => smoke, 2)).toBe('unknown')
  })

  it('is unknown where the runs or their jobs cannot be read', () => {
    expect(astroState(null, () => [])).toBe('unknown')
    expect(state(null, whole('success'))).toBe('unknown')
  })
})
