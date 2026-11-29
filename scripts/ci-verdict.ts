#!/usr/bin/env bun
/**
 * The one result of a CI run (.github/workflows/ci.yml, job `ci`): every job that ran passed, and a job the plan left empty did not run.
 *
 * `needs` is `${{ toJSON(needs) }}`: each job's result. The static jobs, `plan` and `unit` always run and must succeed. The layout,
 * quality-matrix and Astro-matrix jobs run when the plan gave them shards: then they must succeed, and when it gave none they must
 * have been skipped (a skipped job that the plan wanted is a failure, as is a job that ran though the plan said none).
 *
 * Usage: NEEDS='<json>' PLAN='<json>' bun scripts/ci-verdict.ts
 */
import type { Plan } from './ci-plan'

type Needs = Readonly<Record<string, { result: string } | undefined>>

/** The jobs every run needs green. */
export const ALWAYS: readonly string[] = ['plan', 'checks', 'unit', 'node-cli', 'site', 'gate']

export interface Verdict {
  ok: boolean
  lines: string[]
}

export function verdict(needs: Needs, plan: Pick<Plan, 'layout' | 'quality' | 'astro'>): Verdict {
  const lines: string[] = []
  let ok = true
  const expect = (job: string, ran: boolean): void => {
    const result = needs[job]?.result ?? 'missing'
    const want = ran ? 'success' : 'skipped'
    if (result !== want) ok = false
    lines.push(`${job}=${result}${result === want ? '' : ` (expected ${want})`}`)
  }
  for (const job of ALWAYS) expect(job, true)
  expect('layout', plan.layout.shards.length > 0)
  expect('quality-matrix', plan.quality.shards.length > 0)
  expect('astro-matrix', plan.astro.mode !== 'skip')
  return { ok, lines }
}

if (import.meta.main) {
  const needs = JSON.parse(process.env['NEEDS'] ?? '{}') as Needs
  const planned = process.env['PLAN']
  if (!planned) {
    console.error('ci-verdict: PLAN is empty: the plan job did not run')
    process.exit(1)
  }
  const result = verdict(needs, JSON.parse(planned) as Plan)
  console.log(`ci-verdict: ${result.lines.join(' ')}`)
  process.exit(result.ok ? 0 : 1)
}
