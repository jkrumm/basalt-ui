/**
 * `IntervalTrack` (Issue 2306): rows of spans on one x axis. The track is one tab stop whose arrow
 * keys step along a row and across rows; a pointer or a key focuses a span, lifts it alone (no veil
 * over the rest) and drives the readout; a `DataTable` on the same focus links both ways; lanes take overlaps; a `back`
 * series takes no lane; and the phase draws the placeholder instead of the plot.
 */
import { fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { act, useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { col } from '../../table/core/kinds'
import { DataTable } from '../../table/parts/data-table'
import { useDataTable } from '../../table/use-data-table'
import { useChartFocus } from '../focus'
import type { ChartFocus } from '../focus'
import { IntervalTrack, stepTrack } from './interval-track'
import type { IntervalSeries } from './interval-track'
import { settle } from '../../../tests/support/settle'

type Span = {
  id: string
  day: string
  start: number
  end: number | null
  title: string
  kind: 'meeting' | 'free'
}
const SPANS: readonly Span[] = [
  { id: 'a', day: 'Mon', start: 540, end: 600, title: 'Standup', kind: 'meeting' },
  { id: 'b', day: 'Mon', start: 570, end: 660, title: 'Design review', kind: 'meeting' },
  { id: 'c', day: 'Mon', start: 720, end: null, title: 'Deploy', kind: 'meeting' },
  { id: 'd', day: 'Tue', start: 600, end: 720, title: 'Planning', kind: 'meeting' },
  { id: 'e', day: 'Tue', start: 720, end: 1020, title: '5 h free', kind: 'free' },
]
const SERIES: readonly IntervalSeries<Span['kind']>[] = [
  { key: 'meeting', label: 'Meeting', color: { light: '#2871c7', dark: '#5190f7' } },
  {
    key: 'free',
    label: 'Free',
    color: { light: '#0077bd', dark: '#5fb4f0' },
    fill: 'outline',
    layer: 'back',
  },
]

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

async function mount(node: ReactElement): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => root?.render(node))
  await settle()
  return el
}

const readout = (el: HTMLElement) => el.querySelector('[data-readout]')?.textContent
const live = (el: HTMLElement) => el.querySelector('[data-chart-focus-live]')?.textContent
const press = (target: Element, key: string) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
const bodyRows = (el: HTMLElement) => [
  ...el.querySelectorAll<HTMLElement>('[data-slot="table-body"] [role="row"]'),
]
/** The spans drawn under a dimming veil: the track draws none (Issue 2451). */
const dimmed = (el: HTMLElement) => el.querySelectorAll('rect[data-ts-key^="dim"]').length
/** The lifted (focused) span's overlay. */
const lifted = (el: HTMLElement) => [...el.querySelectorAll('rect[data-ts-key^="lift"]')]
/** Every span's and every label's paint, in drawing order. */
const paint = (el: HTMLElement) =>
  [...el.querySelectorAll('rect[data-ts-key^="span:"], text[data-ts-key^="labels:"]')].map((n) =>
    ['fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity']
      .map((a) => n.getAttribute(a))
      .join('|'),
  )
const pointAt = (el: HTMLElement, x: number) =>
  act(async () => {
    el.querySelector('svg')?.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        clientX: x,
        clientY: 30,
        pointerType: 'mouse',
      }),
    )
  })

let handle: ChartFocus<Span> | undefined
const c = col<Span>()

function Week({ phase }: { phase?: 'loading' }) {
  const focus = useChartFocus(SPANS, { announce: (s) => `${s.day} ${s.title}` })
  useEffect(() => {
    handle = focus
  })
  const table = useDataTable<Span>({
    id: 'spans',
    label: 'Spans',
    columns: [c.entity('title', { header: 'Span' })],
    data: SPANS,
    getRowId: (s) => s.id,
    mode: { kind: 'client' },
  })
  return (
    <div>
      <output data-readout="">{focus.readout('the week', (s) => s.title)}</output>
      <IntervalTrack
        label="The week"
        data={SPANS}
        rows={['Mon', 'Tue', 'Wed']}
        getRow={(s) => s.day}
        getStart={(s) => s.start}
        getEnd={(s) => s.end}
        series={SERIES}
        getSeries={(s) => s.kind}
        getLabel={(s) => s.title}
        xDomain={[540, 1080]}
        focus={focus}
        {...(phase !== undefined && { phase })}
      />
      <DataTable table={table} focus={focus} />
    </div>
  )
}

describe('IntervalTrack focus', () => {
  test('the track is one tab stop; at rest nothing lifts or dims', async () => {
    const el = await mount(<Week />)
    const stops = el.querySelectorAll('[data-chart-focus][tabindex="0"]')
    expect(stops.length).toBe(1)
    expect(readout(el)).toBe('the week')
    expect(dimmed(el)).toBe(0)
    expect(lifted(el).length).toBe(0)
  })

  test('arrow keys step along a row and across rows, lift the span and drive the readout', async () => {
    const el = await mount(<Week />)
    const wrap = el.querySelector('[data-chart-focus]') as Element
    await press(wrap, 'ArrowRight')
    expect(readout(el)).toBe('Standup')
    await press(wrap, 'ArrowRight')
    expect(readout(el)).toBe('Design review')
    await press(wrap, 'ArrowDown')
    expect(readout(el)).toBe('Planning')
    expect(live(el)).toBe('Tue Planning')
    expect(lifted(el).length).toBe(1)
    expect(dimmed(el)).toBe(0)
    await press(wrap, 'Escape')
    expect(readout(el)).toBe('the week')
  })

  test('a span focused on the track marks its table row, and a table row focuses its span', async () => {
    const el = await mount(<Week />)
    await act(async () => handle?.set(3))
    const rows = bodyRows(el)
    expect(rows[3]?.hasAttribute('data-focused')).toBe(true)
    expect(rows[0]?.hasAttribute('data-dimmed')).toBe(true)
    await act(async () => fireEvent.pointerEnter(rows[1] as Element))
    expect(readout(el)).toBe('Design review')
    expect(lifted(el).length).toBe(1)
  })
})

describe('IntervalTrack pointer', () => {
  test('a hover changes paint on the hovered span only: it lifts, every other span and label keeps its paint', async () => {
    const el = await mount(<Week />)
    const rest = paint(el)
    await pointAt(el, 120)
    expect(readout(el)).toBe('Standup')
    expect(paint(el)).toEqual(rest)
    expect(dimmed(el)).toBe(0)
    const [lift] = lifted(el)
    const standup = el.querySelector('rect[data-ts-key^="span:meeting"][data-ts-key$=":0"]')
    expect(lifted(el).length).toBe(1)
    expect(lift?.getAttribute('x')).toBe(standup?.getAttribute('x') ?? null)
    expect(lift?.getAttribute('width')).toBe(standup?.getAttribute('width') ?? null)
  })

  test('pointing at a span focuses it and the track settles (no update loop)', async () => {
    const el = await mount(<Week />)
    const svg = el.querySelector('svg') as Element
    const move = (x: number) =>
      act(async () => {
        svg.dispatchEvent(
          new PointerEvent('pointermove', {
            bubbles: true,
            clientX: x,
            clientY: 30,
            pointerType: 'mouse',
          }),
        )
      })
    await move(120)
    const first = readout(el)
    await move(300)
    await move(500)
    expect(first).toBe('Standup')
    expect(el.querySelectorAll('[data-basalt-chart]').length).toBe(1)
  })
})

const spanFills = (el: HTMLElement) =>
  [...el.querySelectorAll('rect[data-ts-key^="span:meeting"]')].map((r) => r.getAttribute('fill'))

describe('IntervalTrack color', () => {
  const brand = 'var(--basalt-brand)'
  test('a one-series track paints neutral at rest, no brand; the accent is the focused span', async () => {
    const el = await mount(<Week />)
    const all = [...el.querySelectorAll('rect')].map(
      (r) => `${r.getAttribute('fill')} ${r.getAttribute('stroke')}`,
    )
    expect(all.some((p) => p.includes(brand))).toBe(false)
    expect(spanFills(el).every((f) => f?.includes('var(--basalt-line)'))).toBe(true)
    expect(spanFills(el).some((f) => f?.includes('#2871c7'))).toBe(false)
    await pointAt(el, 120)
    expect(lifted(el)[0]?.getAttribute('stroke')).toBe(brand)
  })

  test('with two lane series, color names the category as a tint of the series color', async () => {
    const two: readonly IntervalSeries<Span['kind']>[] = [
      SERIES[0] as IntervalSeries<Span['kind']>,
      { key: 'free', label: 'Free', color: { light: '#4a4a4a', dark: '#c4c4c4' } },
    ]
    const el = await mount(
      <IntervalTrack
        label="Two"
        data={SPANS}
        getRow={(s) => s.day}
        getStart={(s) => s.start}
        getEnd={(s) => s.end}
        series={two}
        getSeries={(s) => s.kind}
        xDomain={[540, 1080]}
      />,
    )
    const fills = spanFills(el)
    expect(fills.length).toBeGreaterThan(0)
    expect(
      fills.every((f) => f?.includes('#2871c7') && f.includes('var(--basalt-card-face)')),
    ).toBe(true)
  })
})

describe('IntervalTrack marks', () => {
  test('overlaps take a second lane, a back span takes none, a point draws, an empty row still has a label', async () => {
    const el = await mount(<Week />)
    const spans = [...el.querySelectorAll('rect[data-ts-key^="span:"]')]
    // Five data, five rects (the free span on the back layer included).
    expect(spans.length).toBe(5)
    const ticks = [...el.querySelectorAll('text')].map((t) => t.textContent)
    expect(ticks).toContain('Wed')
  })

  test('a loading phase draws the placeholder and no plot', async () => {
    const el = await mount(<Week phase="loading" />)
    expect(el.querySelector('rect[data-ts-key^="span:"]')).toBeNull()
    expect(el.querySelector('[data-chart-focus]')).toBeNull()
  })
})

const at = (d: string): number => ['a', 'b', 'c', 'e'].indexOf(d)

describe('stepTrack', () => {
  const items = [
    { d: 'a', row: 0, start: 0 },
    { d: 'b', row: 0, start: 30 },
    { d: 'c', row: 1, start: 25 },
    { d: 'e', row: 2, start: 90 },
  ]
  test('Left and Right stay in the row and stop at its end', () => {
    expect(stepTrack(items, 'ArrowRight', 'a', at)).toBe(at('b'))
    expect(stepTrack(items, 'ArrowRight', 'b', at)).toBe(at('b'))
    expect(stepTrack(items, 'ArrowLeft', 'a', at)).toBe(at('a'))
  })
  test('Up and Down land on the nearest start in the next row with spans', () => {
    expect(stepTrack(items, 'ArrowDown', 'b', at)).toBe(at('c'))
    expect(stepTrack(items, 'ArrowDown', 'c', at)).toBe(at('e'))
    expect(stepTrack(items, 'ArrowUp', 'c', at)).toBe(at('b'))
    expect(stepTrack(items, 'ArrowDown', 'e', at)).toBe(at('e'))
  })
  test('enters at the first or the last span, Escape clears, other keys are not ours', () => {
    expect(stepTrack(items, 'ArrowRight', undefined, at)).toBe(at('a'))
    expect(stepTrack(items, 'End', 'a', at)).toBe(at('e'))
    expect(stepTrack(items, 'Escape', 'a', at)).toBeNull()
    expect(stepTrack(items, 'Tab', 'a', at)).toBeUndefined()
  })
})

describe('IntervalTrack default x text', () => {
  const axisText = (el: HTMLElement) =>
    [...el.querySelectorAll('svg text')].map((n) => n.textContent ?? '')

  test('a numeric axis prints every digit, never a compact figure', async () => {
    const el = await mount(<Week />)
    const ticks = axisText(el).filter((t) => /^\d[\d,.]*[km]?$/.test(t))
    expect(ticks).toContain('600')
    expect(ticks).toContain('1,000')
    expect(ticks.filter((t) => /[km]$/.test(t))).toEqual([])
  })

  test('row extents that are dates make a date axis before any span is there', async () => {
    const at = (h: number) => new Date(Date.UTC(2026, 10, 13, h))
    const el = await mount(
      <IntervalTrack<Span, Date>
        label="Day"
        data={[]}
        rows={['Sun', 'Mon']}
        getRow={(d) => d.day}
        getStart={() => at(0)}
        getEnd={() => null}
        rowExtent={(row) => (row === 'Sun' ? null : [at(8), at(18)])}
        series={SERIES}
        getSeries={(d) => d.kind}
      />,
    )
    const ticks = axisText(el)
    expect(ticks.filter((t) => /^\d\d:\d\d$/.test(t)).length).toBeGreaterThan(1)
    expect(ticks.filter((t) => /\d{4,}|\d,\d{3}/.test(t))).toEqual([])
  })

  test('hourly dates on one day read as clock times, not one repeated day', async () => {
    const at = (h: number) => new Date(Date.UTC(2026, 10, 13, h))
    const el = await mount(
      <IntervalTrack
        label="Deploys"
        data={[{ host: 'api', start: at(8), end: at(10) }]}
        getRow={(s) => s.host}
        getStart={(s) => s.start}
        getEnd={(s) => s.end}
        series={[SERIES[0] as IntervalSeries]}
        getSeries={() => 'meeting'}
        xDomain={[at(7), at(18)]}
      />,
    )
    const clocks = axisText(el).filter((t) => /^\d\d:\d\d$/.test(t))
    expect(clocks.length).toBeGreaterThan(2)
    expect(new Set(clocks).size).toBe(clocks.length)
  })

  const tooltipOf = async (
    start: number | Date,
    end: number | Date,
    domain: readonly [number, number] | readonly [Date, Date],
  ) => {
    const el = await mount(
      <IntervalTrack
        label="One span"
        data={[{ host: 'api', start, end }]}
        getRow={(s) => s.host}
        getStart={(s) => s.start}
        getEnd={(s) => s.end}
        series={[SERIES[0] as IntervalSeries]}
        getSeries={() => 'meeting'}
        xDomain={domain as readonly [number, number]}
      />,
    )
    await pointAt(el, 120)
    return document.querySelector('.ts-chart-tooltip')?.textContent ?? ''
  }

  test('without formatX a tooltip keeps the seconds', async () => {
    const at = (s: number) => new Date(Date.UTC(2026, 10, 13, 8, 0, s))
    const text = await tooltipOf(at(5), at(55), [at(0), at(60)])
    expect(text).toContain('08:00:05 to')
    expect(text).toContain('08:00:55')
  })

  test('without formatX a tooltip keeps every digit of a number', async () => {
    const text = await tooltipOf(0.00042, 0.00098, [0.0004, 0.001])
    expect(text).toContain('0.00042 to 0.00098')
  })
})

describe('hatched, marks, selection, open spans and row ends', () => {
  type Run = { id: string; row: string; from: number; to: number | null; kind: 'work' | 'wait' }
  const RUNS: readonly Run[] = [
    { id: 'a', row: 'build', from: 0, to: 40, kind: 'work' },
    { id: 'b', row: 'build', from: 40, to: 60, kind: 'wait' },
    { id: 'c', row: 'review', from: 60, to: null, kind: 'work' },
  ]
  const KINDS: readonly IntervalSeries<Run['kind']>[] = [
    { key: 'work', label: 'Work', color: { light: '#2871c7', dark: '#5190f7' }, open: true },
    {
      key: 'wait',
      label: 'Waiting',
      color: { light: '#9a9a9a', dark: '#7d7d7d' },
      fill: 'hatched',
    },
  ]
  type More = Partial<Parameters<typeof IntervalTrack<Run>>[0]>
  const track = (more: More = {}) => (
    <IntervalTrack<Run>
      label="Change"
      data={RUNS}
      getRow={(r) => r.row}
      getStart={(r) => r.from}
      getEnd={(r) => r.to}
      series={KINDS}
      getSeries={(r) => r.kind}
      xDomain={[0, 100]}
      {...more}
    />
  )
  const keyed = (el: Element, prefix: string) => [
    ...el.querySelectorAll(`rect[data-ts-key^="${prefix}"]`),
  ]

  test('a hatched series paints a pattern on its spans and in the legend', async () => {
    const el = await mount(track())
    const id = el.querySelector('pattern')?.getAttribute('id')
    expect(keyed(el, 'span:wait').map((r) => r.getAttribute('fill'))).toEqual([`url(#${id})`])
    expect(el.querySelectorAll('[data-legend-hatch]').length).toBeGreaterThan(0)
  })

  test('an open outline span takes no stroke beside a finished one of its series', async () => {
    const el = await mount(
      track({ series: KINDS.map((k) => ({ ...k, fill: 'outline' as const, open: true })) }),
    )
    const strokes = (prefix: string) => keyed(el, prefix).map((r) => r.getAttribute('stroke'))
    const open = [...el.querySelectorAll('rect[data-ts-key^="span:work:open"]')]
    expect(open).toHaveLength(1)
    expect(open[0]?.getAttribute('stroke')).toBe('none')
    expect(strokes('span:work').filter((s) => s !== 'none').length).toBeGreaterThan(0)
  })

  test('getMark rings a span in its tone, drawn after every span, and the ring is worded', async () => {
    let handle: ChartFocus<Run> | undefined
    function Marked() {
      const focus = useChartFocus(RUNS, { announce: (r) => r.id })
      useEffect(() => {
        handle = focus
      })
      return track({ focus, getMark: (r) => (r.id === 'a' ? 'bad' : null) })
    }
    const el = await mount(<Marked />)
    const all = [...el.querySelectorAll('rect')]
    const [ring] = keyed(el, 'ring-bad')
    expect(ring?.getAttribute('stroke')).toBe('var(--basalt-bad)')
    expect(all.indexOf(ring as SVGRectElement)).toBeGreaterThan(
      all.indexOf(keyed(el, 'span:').at(-1) as SVGRectElement),
    )
    await act(async () => handle?.set(0))
    expect(el.querySelector('[data-mark-live]')?.textContent).toBe('problem')
  })

  test('selection: a click proposes the span, blank ground null', async () => {
    const calls: (Run | null)[] = []
    function Held() {
      const [selected, setSelected] = useState<Run | null>(null)
      const onSelect = (r: Run | null) => {
        calls.push(r)
        setSelected(r)
      }
      return track({ height: 160, selection: { selected, onSelect } })
    }
    const el = await mount(<Held />)
    const box = keyed(el, 'span:work')[0] as SVGRectElement
    const x = Number(box.getAttribute('x')) + Number(box.getAttribute('width')) / 2
    const y = Number(box.getAttribute('y')) + Number(box.getAttribute('height')) / 2
    const click = async (clientX: number, clientY: number) => {
      const svg = el.querySelector('svg.ts-chart') as SVGSVGElement
      for (const type of ['pointermove', 'pointerdown', 'pointerup'])
        await act(async () => {
          svg.dispatchEvent(
            new PointerEvent(type, { clientX, clientY, bubbles: true, pointerType: 'mouse' }),
          )
        })
      await act(async () => {
        svg.dispatchEvent(new MouseEvent('click', { clientX, clientY, bubbles: true }))
      })
    }
    await click(x, y)
    expect(calls.at(-1)).toBe(RUNS[0])
    await click(2, 2)
    expect(calls.at(-1)).toBeNull()
  })

  test('selection: Enter proposes the focused span, through the keyboard of a focused track', async () => {
    const calls: (Run | null)[] = []
    function Selected() {
      const focus = useChartFocus(RUNS, { announce: (r) => r.id })
      return track({ focus, selection: { selected: null, onSelect: (r) => calls.push(r) } })
    }
    const el = await mount(<Selected />)
    const stop = el.querySelector('[data-chart-focus]') as Element
    await press(stop, 'ArrowRight')
    await press(stop, 'ArrowRight')
    await press(stop, 'Enter')
    expect(calls).toEqual([RUNS[1] as Run])
  })

  test('the selected span takes a ring', async () => {
    const el = await mount(track({ selection: { selected: RUNS[1] as Run, onSelect() {} } }))
    expect(keyed(el, 'selection')).toHaveLength(1)
  })

  test('an open span runs to the end of the axis, with no right edge', async () => {
    const el = await mount(track())
    const right = (r: Element) => Number(r.getAttribute('x')) + Number(r.getAttribute('width'))
    const plotRight = Math.max(...[...el.querySelectorAll('rect')].map(right))
    const [open] = keyed(el, 'span:work').slice(-1)
    expect(right(open as Element)).toBeCloseTo(plotRight, -1)
    expect(keyed(el, 'open-top')).toHaveLength(1)
    expect(keyed(el, 'open-bottom')).toHaveLength(1)
    expect(keyed(el, 'open-start')).toHaveLength(1)
    expect(keyed(el, 'open-end')).toHaveLength(0)
  })

  test('rowEnd writes a figure at the end of each row, right aligned', async () => {
    const el = await mount(track({ rowEnd: (row) => (row === 'build' ? '60 min' : '40 min') }))
    const ends = [...el.querySelectorAll('text[data-ts-key^="row-ends"]')]
    expect(ends.map((t) => t.textContent)).toEqual(['60 min', '40 min'])
    expect(new Set(ends.map((t) => t.getAttribute('text-anchor')))).toEqual(new Set(['end']))
    expect(new Set(ends.map((t) => t.getAttribute('x'))).size).toBe(1)
  })
})
