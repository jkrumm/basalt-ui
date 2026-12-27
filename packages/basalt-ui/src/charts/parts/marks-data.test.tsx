/**
 * The data forms of the small marks (Issue 3614): the toned strip's paint, the tick and capsule
 * shapes, the shared focus walking them, the sparkline's comparison and threshold, the meter's
 * target, segments and parts, and the ring with its words beside it.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { Meter } from '../../ui/meter'
import { Ring } from '../../ui/progress'
import { useChartFocus } from '../focus'
import type { MiniBarPoint } from '../contract'
import { MiniBars } from '../../core/spark/mini-bars'
import { Sparkline } from '../../core/spark/sparkline'
import { sparkGeometry } from '../../core/spark/compile-spark'

afterEach(cleanup)

const RUNS: readonly MiniBarPoint[] = [
  { value: 40, tone: 'good', label: '10:00', text: 'Succeeded' },
  { value: 90, tone: 'bad', label: '11:00', text: 'Failed' },
  { tone: 'neutral', label: '12:00', text: 'Skipped' },
  { value: 20, tone: 'good', label: '13:00', text: 'Succeeded' },
]

const marks = (el: ParentNode): HTMLElement[] => [
  ...el.querySelectorAll<HTMLElement>('[data-slot="spark-bar"]'),
]

describe('a toned strip', () => {
  test('draws the common state and neutral quiet, every exception full, and lights none', () => {
    const { container } = render(
      <MiniBars form="capsules" points={RUNS} height={24} sentence="4 runs, 1 failed" />,
    )
    expect(marks(container).map((m) => /bg-\S+/.exec(m.className)?.[0])).toEqual([
      'bg-good/55',
      'bg-bad',
      'bg-muted-foreground/55',
      'bg-good/55',
    ])
    expect(container.querySelector('[data-lit]')).toBeNull()
  })

  test('a capsule is as tall as its value, and an item without one is a dot', () => {
    const { container } = render(
      <MiniBars form="capsules" points={RUNS} height={24} sentence="4 runs" />,
    )
    const [first, second, skipped] = marks(container)
    expect(second?.style.height).toBe('100%')
    expect(Number.parseFloat(first?.style.height ?? '')).toBeCloseTo((40 / 90) * 100, 3)
    expect(skipped?.hasAttribute('data-skipped')).toBe(true)
  })

  test('ticks are one per item, with or without a value', () => {
    const { container } = render(
      <MiniBars
        form="ticks"
        points={[{ tone: 'good' }, { tone: 'bad' }, { tone: 'info' }]}
        height={16}
        sentence="3 hosts, 1 failing"
      />,
    )
    expect(marks(container)).toHaveLength(3)
    expect(
      container.querySelector('[data-slot="mini-bars"]')?.getAttribute('aria-describedby'),
    ).toBeNull()
  })

  test('a tick tells its state by height as well as hue: neutral < common < exception < bad', () => {
    const { container } = render(
      <MiniBars
        form="ticks"
        points={[{ tone: 'neutral' }, { tone: 'good' }, { tone: 'warn' }, { tone: 'bad' }]}
        height={16}
        sentence="4 hosts"
      />,
    )
    expect(marks(container).map((m) => m.style.height)).toEqual(['40%', '60%', '80%', '100%'])
    const { container: other } = render(
      <MiniBars
        form="ticks"
        common="info"
        points={[{ tone: 'good' }, { tone: 'info' }]}
        height={16}
        sentence="2 hosts"
      />,
    )
    expect(marks(other).map((m) => m.style.height)).toEqual(['80%', '60%'])
  })

  test('is named by its sentence and hides its marks', () => {
    const { getByRole, container } = render(
      <MiniBars form="ticks" points={RUNS} height={16} sentence="4 runs, 1 failed" />,
    )
    expect(getByRole('img').getAttribute('aria-label')).toBe('4 runs, 1 failed')
    expect(container.querySelector('[data-slot="spark-plot"]')?.getAttribute('aria-hidden')).toBe(
      'true',
    )
  })

  test('with a label row the arrows walk the items and the readout says each', () => {
    const { container } = render(
      <MiniBars
        form="capsules"
        points={RUNS}
        height={40}
        sentence="4 runs"
        axisLabels={['Old', '', 'New']}
      />,
    )
    const strip = container.querySelector('[data-slot="mini-bars"]') as HTMLElement
    fireEvent.keyDown(strip, { key: 'Home' })
    fireEvent.keyDown(strip, { key: 'ArrowRight' })
    expect(container.querySelector('[data-slot="chart-readout"]')?.textContent).toBe(
      'Failed · 11:00',
    )
    expect(container.querySelector('[data-slot="spark-live"]')?.textContent).toBe('11:00: Failed')
  })
})

describe('a strip on the shared focus', () => {
  function Page(): ReactElement {
    const focus = useChartFocus(RUNS, {
      announce: (run) => (typeof run === 'object' && run !== null ? (run.text ?? '') : ''),
    })
    return (
      <div>
        <MiniBars form="ticks" points={RUNS} height={16} sentence="4 runs" focus={focus} />
        <p data-testid="reading">
          {focus.readout('All runs', (run) =>
            typeof run === 'object' && run !== null ? `${run.label} ${run.text}` : '',
          )}
        </p>
        {focus.live}
      </div>
    )
  }

  test('arrow keys walk the items, the page readout follows and the others dim', () => {
    const { container, getByTestId, getByRole } = render(<Page />)
    const strip = getByRole('group')
    expect(strip.getAttribute('aria-label')).toBe('4 runs')
    act(() => void fireEvent.keyDown(strip, { key: 'ArrowRight' }))
    expect(getByTestId('reading').textContent).toBe('10:00 Succeeded')
    act(() => void fireEvent.keyDown(strip, { key: 'ArrowRight' }))
    expect(getByTestId('reading').textContent).toBe('11:00 Failed')
    expect(container.querySelectorAll('[data-index][data-dimmed]')).toHaveLength(3)
    expect(container.querySelector('[data-slot="spark-live"]')).toBeNull()
    act(() => void fireEvent.keyDown(strip, { key: 'Escape' }))
    expect(getByTestId('reading').textContent).toBe('All runs')
  })
})

describe('a sparkline with a comparison and a threshold', () => {
  const line = (height: number): ReactElement => (
    <Sparkline
      points={[100, 99, 100, 98]}
      compare={[99.8, 99.9, 99.7, 99.6]}
      threshold={{ value: 99.5, label: 'SLO 99.5%', breach: 'below' }}
      height={height}
      sentence="Success rate, below the 99.5% objective twice"
    />
  )

  test('draws both lines, the rule and a dot on each breach', () => {
    const { container } = render(line(72))
    expect(container.querySelector('[data-slot="spark-compare"]')).not.toBeNull()
    expect(container.querySelector('[data-slot="spark-threshold"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-slot="spark-breach"]')).toHaveLength(2)
    expect(container.querySelector('[data-slot="spark-threshold-label"]')?.textContent).toBe(
      'SLO 99.5%',
    )
  })

  test('a cell box keeps the line and the dots and drops the rule’s name', () => {
    const { container } = render(line(24))
    expect(container.querySelectorAll('[data-slot="spark-breach"]')).toHaveLength(2)
    expect(container.querySelector('[data-slot="spark-threshold-label"]')).toBeNull()
  })
})

describe('a sparkline past its threshold', () => {
  const rule = { value: 80, label: '80 %', breach: 'above' } as const
  const draw = (points: readonly (number | { value: number; at: Date })[], tone?: 'bad') =>
    render(
      <Sparkline
        points={points}
        threshold={tone === undefined ? rule : { ...rule, tone }}
        height={56}
        sentence="CPU load"
        format={(v) => `${v} %`}
      />,
    )
  const marks = (container: HTMLElement) => ({
    dots: container.querySelectorAll('[data-slot="spark-breach"]').length,
    stretches: container.querySelectorAll('[data-slot="spark-breach-run"]'),
  })
  const summary = (container: HTMLElement): string =>
    container.querySelector('[data-slot="sparkline"] .sr-only')?.textContent ?? ''

  test('a run of five draws no dot and one toned stretch', () => {
    const { container } = draw([10, 90, 91, 92, 93, 94, 20, 30])
    const { dots, stretches } = marks(container)
    expect(dots).toBe(0)
    expect(stretches).toHaveLength(1)
    const path = stretches[0]!
    expect(path.getAttribute('data-tone')).toBe('warn')
    expect(path.getAttribute('d')?.match(/[ML]/g)).toHaveLength(5)
  })

  test('a long run in a pooled series is still one stretch, not a dot per kept point', () => {
    // 300 samples pool to about 120 points that keep each bucket's peak and dip: both breach here.
    const points = Array.from({ length: 300 }, (_, i) =>
      i >= 100 && i < 200 ? 90 + (i % 7) : 10 + (i % 5),
    )
    const { container } = draw(points)
    const { dots, stretches } = marks(container)
    expect(dots).toBe(0)
    expect(stretches).toHaveLength(1)
    expect(summary(container)).toContain('Above 80 % in 33% of the samples')
  })

  test('a short run that pooling cut to one point is still a stretch, not a dot', () => {
    // Samples 4 and 5 breach in one bucket of 3: the bucket keeps its dip (10) and its peak (96).
    const points = Array.from({ length: 300 }, (_, i) => (i === 3 ? 95 : i === 4 ? 96 : 10))
    const { container } = draw(points)
    const { dots, stretches } = marks(container)
    expect(dots).toBe(0)
    expect(stretches).toHaveLength(1)
    // The one point that pooling kept has a half step of line on each side: M, L, L.
    const xs = [...(stretches[0]!.getAttribute('d') ?? '').matchAll(/[ML]([\d.]+),/g)].map((m) =>
      Number(m[1]),
    )
    expect(xs).toHaveLength(3)
    expect(xs[1]! - xs[0]!).toBeCloseTo(xs[2]! - xs[1]!, 1)
  })

  test('a single breach between two that do not draws one dot and no stretch', () => {
    const { container } = draw([10, 20, 95, 30, 40])
    const { dots, stretches } = marks(container)
    expect(dots).toBe(1)
    expect(stretches).toHaveLength(0)
  })

  test('a run, a single breach and a gap each count apart; the rule’s tone paints the stretch', () => {
    const { container } = draw([90, 91, 10, 92, 10, 93, 94], 'bad')
    const { dots, stretches } = marks(container)
    expect(dots).toBe(1)
    expect(stretches).toHaveLength(1)
    expect(stretches[0]!.getAttribute('data-tone')).toBe('bad')
    // Two runs in one path: two moves.
    expect(stretches[0]!.getAttribute('d')?.match(/M/g)).toHaveLength(2)
  })

  test('the summary says how long the series was past the rule when the samples have times', () => {
    const hour = 3_600_000
    const start = Date.UTC(2026, 11, 18)
    const points = Array.from({ length: 12 }, (_, i) => ({
      value: i >= 2 && i <= 8 ? 90 : 10,
      at: new Date(start + i * hour),
    }))
    const { container } = draw(points)
    expect(summary(container)).toContain('Above 80 % for 6 hr')
  })

  test('the summary says the share of samples when the rows carry no times', () => {
    const { container } = draw([10, 90, 91, 20])
    expect(summary(container)).toContain('Above 80 % in 50% of the samples')
  })

  test('a series that never breaks the rule adds nothing to its summary', () => {
    const { container } = draw([10, 20, 30])
    expect(summary(container)).toBe('Min 10 %, max 30 %, last 30 %')
  })
})

describe('the meter’s forms', () => {
  test('a target draws a tick and puts the readout beside the track', () => {
    const { container, getByRole } = render(
      <Meter value={4.3} max={6} target={2.5} sentence="ROAS 4.3x against a 2.5x target" />,
    )
    expect(getByRole('meter').getAttribute('aria-label')).toBe('ROAS 4.3x against a 2.5x target')
    expect(getByRole('meter').getAttribute('data-layout')).toBe('inline')
    const tick = container.querySelector('[data-meter-target]') as HTMLElement
    expect(Number.parseFloat(tick.style.getPropertyValue('--tick'))).toBeCloseTo((2.5 / 6) * 100, 3)
  })

  test('segments are equal, toned and counted', () => {
    const { container, getByRole } = render(
      <Meter
        sentence="2 of 3 goals met, revenue behind"
        verdict="At risk"
        caption="2/3 met"
        segments={[
          { label: 'Margin', tone: 'good' },
          { label: 'Revenue', tone: 'bad' },
          { label: 'Returns', tone: 'good' },
        ]}
      />,
    )
    expect(getByRole('img').getAttribute('aria-label')).toBe('2 of 3 goals met, revenue behind')
    expect(container.querySelector('[data-readout]')?.textContent).toBe('At risk2/3 met')
    expect(
      [...container.querySelectorAll('[data-segment]')].map((s) => /bg-\S+/.exec(s.className)?.[0]),
    ).toEqual(['bg-good/55', 'bg-bad', 'bg-good/55'])
  })

  test('parts are as wide as their share and the legend keys them', () => {
    const { container } = render(
      <Meter
        sentence="9 failed runs: 7 failed, 2 timed out"
        legend
        parts={[
          { label: 'Failed', value: 7, tone: 'bad' },
          { label: 'Timed out', value: 2, tone: 'warn' },
        ]}
      />,
    )
    const [failed] = [...container.querySelectorAll<HTMLElement>('[data-part]')]
    expect(Number.parseFloat(failed?.style.getPropertyValue('--part') ?? '')).toBeCloseTo(
      (7 / 9) * 100,
      3,
    )
    expect(container.querySelector('[data-meter-legend]')?.textContent).toBe('7 Failed2 Timed out')
  })
})

describe('a ring with its words beside it', () => {
  test('writes the value and the word, and is named by the sentence', () => {
    const { getByRole } = render(
      <Ring
        value={64}
        sentence="Intent 64 of 100, medium"
        beside={{ value: '64', label: 'Medium' }}
      />,
    )
    expect(getByRole('progressbar').getAttribute('aria-label')).toBe('Intent 64 of 100, medium')
    expect(getByRole('progressbar').textContent).toBe('64Medium')
  })
})

describe('a mark keeps the data it reduces for display', () => {
  const LONG = 720

  test('past the pooling cap the comparison is read at the places the points kept', () => {
    const now = Array.from({ length: LONG }, (_, i) => ({
      value: i === 101 ? 999 : i % 7,
      label: `point ${i}`,
    }))
    // Each point's comparison is its own place, so a wrong pairing reads another number.
    const before = Array.from({ length: LONG }, (_, i) => i)
    const { container } = render(
      <Sparkline
        points={now}
        compare={before}
        height={56}
        axisLabels={['Start', 'Now', 'End']}
        format={(v) => String(v)}
        sentence="Calls per hour against the day before"
      />,
    )
    const spark = container.querySelector<HTMLElement>('[data-slot="sparkline"]')!
    fireEvent.keyDown(spark, { key: 'Home' })
    for (let i = 0; i < 80; i++) {
      fireEvent.keyDown(spark, { key: 'ArrowRight' })
      const read = container.querySelector('[data-slot="chart-readout"]')?.textContent ?? ''
      const [, point, other] = /point (\d+), compared with (\d+)/.exec(read) ?? []
      expect(point).toBeDefined()
      expect(Number(other)).toBe(Number(point))
    }
  })

  test('a threshold above the cap judges breaches by its own value', () => {
    const dots = (breach: 'above' | 'below'): number => {
      const { container } = render(
        <Sparkline
          points={[5, 15, 25]}
          cap={12}
          threshold={{ value: 20, label: 'Limit 20', breach }}
          height={56}
          sentence="Load against a limit of 20"
        />,
      )
      const n = container.querySelectorAll('[data-slot="spark-breach"]').length
      cleanup()
      return n
    }
    expect(dots('above')).toBe(1)
    // 5 and 15 are consecutive breaches: one toned stretch and no dot.
    expect(dots('below')).toBe(0)
  })

  test('a pooled series ends on its own last point, and the summary reads every point', () => {
    const points = Array.from({ length: 300 }, (_, i) => [5, 9, 7][i % 3]!)
    points[299] = 6
    const { container } = render(
      <Sparkline points={points} height={30} format={(v) => String(v)} sentence="Queue depth" />,
    )
    const spark = container.querySelector('[data-slot="sparkline"]')!
    const summary = container.querySelector(`[id="${spark.getAttribute('aria-describedby')}"]`)
    expect(summary?.textContent).toBe('Min 5, max 9, last 6')
    const line = container.querySelector('[data-slot="spark-line"]')!.getAttribute('d')!
    const geometry = sparkGeometry({ values: [5, 9, 6], width: 100, height: 30, padY: 3 })
    expect(line.split('L').at(-1)?.split(',')[1]).toBe(
      String(Math.round(geometry.y(6) * 100) / 100),
    )
  })

  test('a tick with a tone and no value is a state, a skipped capsule says so, a null is a gap', () => {
    const said = (form: 'ticks' | 'capsules'): string[] => {
      const { container } = render(
        <MiniBars
          points={[{ tone: 'bad', label: 'db-1' }, null]}
          form={form}
          height={24}
          axisLabels={['Start', 'Now', 'End']}
          sentence="Two hosts"
        />,
      )
      const bars = container.querySelector('[data-slot="mini-bars"]')!
      const read = ['Home', 'End'].map((key) => {
        fireEvent.keyDown(bars, { key })
        return container.querySelector('[data-slot="chart-readout"]')?.textContent ?? ''
      })
      cleanup()
      return read
    }
    expect(said('ticks')).toEqual(['bad · db-1', '—'])
    expect(said('capsules')).toEqual(['skipped · db-1', '—'])
  })

  test('an inline proportion bar gives its legend and cause a line of their own', () => {
    const { container } = render(
      <Meter
        parts={[{ label: 'Direct', value: 3, tone: 'accent' }]}
        layout="inline"
        legend
        cause="Counted at noon"
        sentence="Orders by channel"
      />,
    )
    const meter = container.querySelector('[data-name="meter"][data-form="parts"]')!
    expect(meter.className).toContain('flex-wrap')
    const own = [...meter.children].filter((el) => el.className.includes('basis-full'))
    expect(own).toHaveLength(2)
  })

  test('a shared strip takes Escape only while it has an unpinned focus to let go', () => {
    const heard: string[] = []
    function Strip() {
      const focus = useChartFocus(['a', 'b'], { announce: (d) => d })
      return <MiniBars points={[1, 2]} height={24} focus={focus} sentence="Two runs" />
    }
    // A key the strip consumes stops at React's root, so the document never hears it.
    const hear = (e: Event): void => void heard.push((e as KeyboardEvent).key)
    const { container } = render(<Strip />)
    document.addEventListener('keydown', hear)
    const strip = container.querySelector('[data-slot="mini-bars"]')!
    expect(fireEvent.keyDown(strip, { key: 'Escape' })).toBe(true)
    expect(heard).toEqual(['Escape'])
    act(() => void fireEvent.keyDown(strip, { key: 'Home' }))
    heard.length = 0
    expect(fireEvent.keyDown(strip, { key: 'Escape' })).toBe(false)
    expect(heard).toEqual([])
    document.removeEventListener('keydown', hear)
  })

  test('the mean of a pooled series is the mean of every point', () => {
    const points = Array.from({ length: 480 }, (_, i) => (i % 4 === 3 ? 100 : 10))
    const { container } = render(
      <Sparkline points={points} reference="mean" height={100} sentence="Load" />,
    )
    const at = Number(container.querySelector('[data-slot="spark-reference"]')?.getAttribute('y1'))
    const geometry = sparkGeometry({ values: [10, 100], width: 100, height: 100, padY: 3 })
    expect(at).toBeCloseTo(geometry.y(32.5), 0)
  })

  test('pooled toned bars keep the exception, however small', () => {
    const points: MiniBarPoint[] = Array.from({ length: 200 }, (_, i) =>
      i === 101 ? { value: 1, tone: 'bad' } : { value: 50, tone: 'good' },
    )
    const { container } = render(
      <MiniBars points={points} height={24} sentence="200 runs, 1 failed" />,
    )
    expect(container.querySelectorAll('[data-slot="spark-bar"][data-tone="bad"]')).toHaveLength(1)
  })
})
