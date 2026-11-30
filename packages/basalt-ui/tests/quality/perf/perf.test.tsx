/**
 * The perf lane (quality-contract section 6, P9): counted React commits for a route switch and for
 * a 12-card ticker grid, gated by `budget.json`. Runs only when `BASALT_PERF=1` (`make evidence`
 * sets it through `scripts/evidence/perf.ts`); `make check` never reaches it. Happy-dom, no Chrome:
 * a commit count does not depend on layout.
 */
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, jest, test } from 'bun:test'
import { writeFileSync } from 'node:fs'
import { Profiler } from 'react'

import { installDomShims } from '../../../src/testing/dom-shims'
import { Tree } from '../../../src/ui/tree'
import { settled } from '../../../src/testing/settled'
import {
  CARDS,
  TICK_MS,
  TickerGrid,
  makeRouteApp,
  newClient,
  seedPages,
  seedTicker,
} from './fixtures'
import { commitCounter, ceilingOf, readBudget, recordFirstMeasurement } from './harness'
import type { PerfReport } from './harness'

const enabled = process.env['BASALT_PERF'] === '1'
const report: PerfReport = {}
const TICKS = 5

beforeAll(() => {
  if (enabled) installDomShims()
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

/** Mounts the grid on a fake clock, discards the mount, then returns commits for each of TICKS ticks. */
async function tickerCommits(offender: boolean): Promise<{ perTick: number[]; ms: number }> {
  jest.useFakeTimers({ now: 1_000_000 })
  const client = newClient()
  seedTicker(client)
  const counter = commitCounter()
  await act(async () => {
    render(<TickerGrid client={client} counter={counter} offender={offender} />)
  })
  counter.reset()
  const perTick: number[] = []
  for (let t = 0; t < TICKS; t += 1) {
    const before = counter.count()
    await act(async () => {
      jest.advanceTimersByTime(TICK_MS)
      // Query's notify batch is a 0 ms timer set while the tick fires; bun's clock does not run a
      // timer scheduled inside the advance that was due at its end, so flush it explicitly.
      jest.advanceTimersByTime(0)
    })
    perTick.push(counter.count() - before)
  }
  return { perTick, ms: counter.ms() }
}

function record(name: string, perUnit: number[], ms: number): number {
  const measured = Math.max(...perUnit)
  const firstMeasurement = readBudget()[name] === undefined
  const ceiling = recordFirstMeasurement(name, measured)
  report[name] = { commits: measured, perUnit, ms, ceiling, firstMeasurement }
  return ceiling
}

describe.skipIf(!enabled)('perf lane', () => {
  test('ticker: 12 StatCards on a 1 s ticker commit within the ceiling per tick', async () => {
    const { perTick, ms } = await tickerCommits(false)
    expect(new Set(perTick).size).toBe(1) // deterministic: every tick costs the same
    const ceiling = record('ticker', perTick, ms)
    expect(Math.max(...perTick)).toBeLessThanOrEqual(ceiling)
  })

  test('ticker offender: one extra commit per card per tick breaks the ceiling', async () => {
    const baseline = readBudget()['ticker']?.measured ?? (await tickerCommits(false)).perTick[0]!
    const { perTick } = await tickerCommits(true)
    expect(Math.max(...perTick)).toBeGreaterThanOrEqual(baseline + CARDS)
    expect(Math.max(...perTick)).toBeGreaterThan(ceilingOf(baseline))
  })

  test('route switch: overview to detail commits within the ceiling', async () => {
    const client = newClient()
    seedPages(client)
    const counter = commitCounter()
    const { router, App } = makeRouteApp(client, counter)
    await act(async () => {
      render(<App />)
    })
    await settled({ router, queryClient: client })
    const perSwitch: number[] = []
    let ms = 0
    for (const to of ['/detail', '/', '/detail', '/']) {
      counter.reset()
      await act(async () => {
        await router.navigate({ to })
      })
      await settled({ router, queryClient: client })
      perSwitch.push(counter.count())
      ms += counter.ms()
    }
    expect(new Set(perSwitch).size).toBe(1)
    const ceiling = record('route-switch', perSwitch, ms)
    expect(Math.max(...perSwitch)).toBeLessThanOrEqual(ceiling)
  })

  test('tree: one step of a 10,000-node scroll commits within the ceiling', async () => {
    // happy-dom measures every box as 0; the scroller reports a 600 px viewport.
    const sizes = ['offsetHeight', 'clientHeight'] as const
    const saved = sizes.map(
      (p) => [p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p)] as const,
    )
    for (const p of sizes) {
      Object.defineProperty(HTMLElement.prototype, p, {
        configurable: true,
        get(this: HTMLElement) {
          return this.dataset['slot'] === 'virtual-list' ? 600 : 0
        },
      })
    }
    try {
      const nodes = treeNodes()
      const folders = nodes.flatMap((a) => [a.id, ...(a.children ?? []).map((b) => b.id)])
      const counter = commitCounter()
      await act(async () => {
        render(
          <Profiler id="tree" onRender={counter.onRender}>
            <div style={{ height: 600 }}>
              <Tree
                label="Files"
                items={nodes}
                itemLabel={(n) => n.name}
                itemChildren={(n) => n.children}
                defaultExpanded={folders}
              />
            </div>
          </Profiler>,
        )
      })
      const scroller = document.querySelector<HTMLElement>('[role="tree"]')!
      expect(document.querySelectorAll('[role="treeitem"]').length).toBeLessThan(100)
      const perStep: number[] = []
      let ms = 0
      let slowest = 0
      for (let step = 1; step <= 20; step += 1) {
        counter.reset()
        await act(async () => {
          scroller.scrollTop = step * 1_400
          scroller.dispatchEvent(new Event('scroll'))
        })
        perStep.push(counter.count())
        ms += counter.ms()
        slowest = Math.max(slowest, counter.ms())
      }
      // The virtualizer commits once per step; the sticky parents commit too when their chain changes.
      expect(Math.min(...perStep)).toBeGreaterThan(0)
      const ceiling = record('tree-scroll', perStep, ms)
      report['tree-scroll'] = {
        ...report['tree-scroll']!,
        slowestStepMs: Math.round(slowest * 100) / 100,
      }
      expect(Math.max(...perStep)).toBeLessThanOrEqual(ceiling)
    } finally {
      for (const [p, original] of saved) {
        if (original) Object.defineProperty(HTMLElement.prototype, p, original)
        else Reflect.deleteProperty(HTMLElement.prototype, p)
      }
    }
  })

  test('writes the report the evidence lane reads', () => {
    const out = process.env['BASALT_PERF_OUT']
    if (out) writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`)
    expect(Object.keys(report).length).toBeGreaterThan(0)
  })
})

type PerfNode = { id: string; name: string; children?: readonly PerfNode[] }

/** 20 folders of 10 folders of 49 files: 10,020 nodes, every folder open. */
function treeNodes(): PerfNode[] {
  return Array.from({ length: 20 }, (_, a) => ({
    id: `p${a}`,
    name: `package-${a}`,
    children: Array.from({ length: 10 }, (_, b) => ({
      id: `p${a}/${b}`,
      name: `folder-${b}`,
      children: Array.from({ length: 49 }, (_, c) => ({
        id: `p${a}/${b}/${c}`,
        name: `file-${c}.ts`,
      })),
    })),
  }))
}
