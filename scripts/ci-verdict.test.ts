import { describe, expect, test } from 'bun:test'

import { ALWAYS, verdict } from './ci-verdict'

const ok = (...jobs: string[]) =>
  Object.fromEntries(jobs.map((job) => [job, { result: 'success' }]))
const plan = (layout: number, quality: number, astro: 'skip' | 'all') => ({
  layout: {
    suite: 4,
    selected: 4,
    whole: true,
    reasons: [],
    shards: Array.from({ length: layout }, (_, i) => ({
      n: i + 1,
      of: layout,
      files: [],
      seconds: 0,
    })),
  },
  quality: {
    mode: quality > 0 ? ('all' as const) : ('skip' as const),
    routes: [],
    cells: null,
    reasons: [],
    shards: Array.from({ length: quality }, (_, i) => ({ n: i + 1, of: quality, routes: '' })),
  },
  astro: { mode: astro, parts: [], reasons: [] },
})

describe('verdict', () => {
  test('a whole run is green when every job succeeded', () => {
    expect(
      verdict(ok(...ALWAYS, 'layout', 'quality-matrix', 'astro-matrix'), plan(4, 8, 'all')).ok,
    ).toBe(true)
  })

  test('a job the plan left empty is skipped, and that is green', () => {
    const needs = {
      ...ok(...ALWAYS),
      layout: { result: 'skipped' },
      'quality-matrix': { result: 'skipped' },
      'astro-matrix': { result: 'skipped' },
    }
    expect(verdict(needs, plan(0, 0, 'skip')).ok).toBe(true)
  })

  test('a job the plan wanted that was skipped or cancelled is red', () => {
    for (const result of ['skipped', 'cancelled', 'failure']) {
      const needs = { ...ok(...ALWAYS, 'quality-matrix', 'astro-matrix'), layout: { result } }
      const v = verdict(needs, plan(1, 1, 'all'))
      expect(v.ok).toBe(false)
      expect(v.lines).toContain(`layout=${result} (expected success)`)
    }
  })

  test('a job that ran though the plan left it empty is red', () => {
    const needs = ok(...ALWAYS, 'layout', 'quality-matrix', 'astro-matrix')
    expect(verdict(needs, plan(0, 8, 'all')).ok).toBe(false)
  })

  test('a failed static job, or a missing one, is red', () => {
    const needs = {
      ...ok(...ALWAYS, 'layout', 'quality-matrix', 'astro-matrix'),
      site: { result: 'failure' },
    }
    expect(verdict(needs, plan(1, 1, 'all')).ok).toBe(false)
    const { gate: _gate, ...withoutGate } = ok(
      ...ALWAYS,
      'layout',
      'quality-matrix',
      'astro-matrix',
    )
    expect(verdict(withoutGate, plan(1, 1, 'all')).lines).toContain(
      'gate=missing (expected success)',
    )
  })

  test('a failed plan job is red', () => {
    const needs = {
      ...ok(...ALWAYS, 'layout', 'quality-matrix', 'astro-matrix'),
      plan: { result: 'failure' },
    }
    expect(verdict(needs, plan(1, 1, 'all')).ok).toBe(false)
  })
})
