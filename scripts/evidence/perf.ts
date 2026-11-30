/**
 * Perf lane (quality-contract section 6, P9): counted React commits for one route switch and for a
 * 12-card `StatCard` ticker grid, held to `tests/quality/perf/budget.json`. Never milliseconds as a
 * gate: `ms` rows are recorded only.
 *
 * Two fixtures, each run in a child with `BASALT_PERF=1` and turned into summary rows; a failed run fails the lane.
 *   - `perf.test.tsx` (happy-dom, compiler off, fake clock): counted React commits, gated by `budget.json`.
 *   - `chart-frames.test.ts` (the layout bunfig, real Chrome): mount and hover frame times per chart kind,
 *     SVG and canvas. Recorded, never gated.
 * `make check` never runs it: the test file does nothing without the flag.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Lane, LaneResult } from './types'

const ROOT = resolve(import.meta.dirname, '../..')
const HAPPY_DOM_TEST = 'packages/basalt-ui/tests/quality/perf/perf.test.tsx'
const FRAMES_TEST = 'packages/basalt-ui/tests/quality/frames/chart-frames.test.ts'
// The layout bunfig, not the root one: the root preloads happy-dom, which breaks the harness's fetch.
const LAYOUT_BUNFIG = './packages/basalt-ui/tests/layout/bunfig.toml'
const FRAMES_UNIT = 'ms (recorded, not gated)'

type FrameCell = {
  kind: string
  n: number
  renderer: string
  mountMs: number | null
  hoverP50: number | null
  hoverP95: number | null
}

type Entry = {
  commits: number
  perUnit: number[]
  ms: number
  ceiling: number
  firstMeasurement: boolean
}

const UNIT: Record<string, string> = {
  ticker: 'commits per tick',
  'route-switch': 'commits per switch',
  'tree-scroll': 'commits per scroll step (10,000 nodes)',
}

export const perf: Lane = async (ctx): Promise<LaneResult> => {
  const dir = await mkdtemp(join(tmpdir(), 'basalt-perf-'))
  const out = join(dir, 'report.json')
  try {
    const proc = Bun.spawn(['bun', 'test', HAPPY_DOM_TEST], {
      cwd: ROOT,
      env: { ...process.env, BASALT_PERF: '1', BASALT_PERF_OUT: out },
      stdout: 'inherit',
      stderr: 'inherit',
    })
    if ((await proc.exited) !== 0) throw new Error(`perf fixtures failed (${HAPPY_DOM_TEST})`)
    const framesOut = join(dir, 'frames.json')
    const frames = Bun.spawn(
      ['bun', `--config=${LAYOUT_BUNFIG}`, 'test', '--timeout', '600000', FRAMES_TEST],
      {
        cwd: ROOT,
        env: { ...process.env, BASALT_PERF: '1', BASALT_PERF_FRAMES_OUT: framesOut },
        stdout: 'inherit',
        stderr: 'inherit',
      },
    )
    if ((await frames.exited) !== 0) throw new Error(`perf frames failed (${FRAMES_TEST})`)
    const frameCells = (JSON.parse(await readFile(framesOut, 'utf8')) as { cells: FrameCell[] })
      .cells
    const report = JSON.parse(await readFile(out, 'utf8')) as Record<string, Entry>
    const names = Object.keys(report).toSorted()
    const summary: LaneResult['summary'] = []
    for (const name of names) {
      const entry = report[name]!
      summary.push(
        { metric: `${name} commits`, value: entry.commits, unit: UNIT[name] ?? 'commits' },
        { metric: `${name} ceiling`, value: entry.ceiling, unit: 'commits' },
        {
          metric: `${name} duration (recorded, not gated)`,
          value: Math.round(entry.ms * 100) / 100,
          unit: 'ms',
        },
      )
    }
    for (const c of frameCells) {
      const base = `frames ${c.kind} ${c.n} ${c.renderer}`
      summary.push(
        { metric: `${base} mount`, value: c.mountMs ?? 'timed out', unit: FRAMES_UNIT },
        { metric: `${base} hover p50`, value: c.hoverP50 ?? 'timed out', unit: FRAMES_UNIT },
        { metric: `${base} hover p95`, value: c.hoverP95 ?? 'timed out', unit: FRAMES_UNIT },
      )
    }
    return { lane: 'perf', summary, detail: { label: ctx.label, report, frames: frameCells } }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
