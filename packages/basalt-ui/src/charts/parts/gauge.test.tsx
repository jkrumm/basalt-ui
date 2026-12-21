import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { Gauge } from './gauge'
import type { GaugeProps, GaugeThreshold } from './gauge'
import { settle } from '../../../tests/support/settle'

const THRESHOLDS: readonly GaugeThreshold[] = [
  { from: 0, tone: 'good', label: 'Healthy' },
  { from: 70, tone: 'warn', label: 'Watch' },
  { from: 90, tone: 'bad', label: 'Critical' },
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

function chart(props: Partial<GaugeProps> = {}): ReactElement {
  return <Gauge label="Load" value={72} thresholds={THRESHOLDS} height={240} {...props} />
}

const meter = (el: HTMLElement) => el.querySelector('[role="meter"]')
const now = (el: HTMLElement) => meter(el)?.getAttribute('aria-valuenow')
const said = (el: HTMLElement) => meter(el)?.getAttribute('aria-valuetext')
const printed = (el: HTMLElement) => [...el.querySelectorAll('svg text')].map((t) => t.textContent)
const arcs = (el: HTMLElement) => [...el.querySelectorAll('svg .ts-chart__arc path')]
const fills = (el: HTMLElement) => arcs(el).map((a) => a.getAttribute('fill'))

describe('Gauge', () => {
  test.each([
    [72, 'var(--basalt-warn)', 'Watch'],
    [89.9, 'var(--basalt-warn)', 'Watch'],
    [90, 'var(--basalt-bad)', 'Critical'],
    [12, 'var(--basalt-good)', 'Healthy'],
  ])('%p reads its band', async (value, fill, word) => {
    const el = await mount(chart({ value }))
    expect(fills(el)).toEqual(['var(--basalt-selected)', fill])
    expect(printed(el)).toEqual([String(value), word])
    expect(said(el)).toContain(word)
  })

  test('the bands are read in any order', async () => {
    const el = await mount(chart({ thresholds: THRESHOLDS.toReversed() }))
    expect(printed(el)).toEqual(['72', 'Watch'])
  })

  test('a value outside the scale clamps the ring and keeps the figure', async () => {
    const full = await mount(chart({ value: 100 }))
    const whole = arcs(full)[1]!.getAttribute('d')
    act(() => root?.unmount())
    const over = await mount(chart({ value: 140 }))
    expect(now(over)).toBe('100')
    expect(arcs(over)[1]!.getAttribute('d')).toBe(whole)
    expect(printed(over)).toEqual(['140', 'Critical'])
    act(() => root?.unmount())
    const under = await mount(chart({ value: -5 }))
    expect(now(under)).toBe('0')
    expect(arcs(under)).toHaveLength(1)
    expect(printed(under)).toEqual(['-5', 'Healthy'])
  })

  test('a max equal to min counts as min + 1', async () => {
    const el = await mount(chart({ min: 5, max: 5, value: 5, thresholds: [] }))
    expect(meter(el)?.getAttribute('aria-valuemax')).toBe('6')
    expect(now(el)).toBe('5')
    expect(el.innerHTML).not.toContain('NaN')
  })

  test('the meter carries the value, its bounds and the formatted figure with the band', async () => {
    const el = await mount(chart({ format: (v) => `${v} pts`, detail: 'of the weekly load' }))
    const node = meter(el)!
    expect(node.getAttribute('aria-label')).toBe('Load')
    expect(node.getAttribute('aria-valuemin')).toBe('0')
    expect(node.getAttribute('aria-valuemax')).toBe('100')
    expect(now(el)).toBe('72')
    expect(said(el)).toBe('72 pts, Watch')
    const detail = document.getElementById(node.getAttribute('aria-describedby')!)
    expect(detail?.textContent).toBe('of the weekly load')
  })

  test('the ring takes no tab stop', async () => {
    const el = await mount(chart())
    expect(el.querySelectorAll('[tabindex="0"]')).toHaveLength(0)
  })

  test('without thresholds the tone colors the ring and no word is printed', async () => {
    const el = await mount(chart({ thresholds: undefined, tone: 'accent' }))
    expect(fills(el)[1]).toBe('var(--basalt-brand-fill)')
    expect(printed(el)).toEqual(['72'])
    expect(said(el)).toBe('72')
  })

  test('no hex is written', async () => {
    const el = await mount(chart())
    expect(el.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })

  test('no reading prints the empty line and no meter, a pending one the placeholder', async () => {
    const el = await mount(chart({ value: null }))
    expect(meter(el)).toBeNull()
    expect(el.textContent).toContain('Nothing plotted')
    act(() => root?.unmount())
    const pending = await mount(chart({ value: undefined, phase: 'loading' }))
    expect(meter(pending)).toBeNull()
    expect(pending.textContent).not.toContain('Nothing plotted')
  })

  test('the detail line keeps its room before the reading', async () => {
    const el = await mount(chart({ value: undefined, phase: 'loading', detail: 'of the budget' }))
    const line = el.querySelector('p')!
    expect(line.textContent).toBe('of the budget')
    expect(line.style.visibility).toBe('hidden')
    expect(line.getAttribute('aria-hidden')).toBe('true')
  })

  test('a long band name shrinks into the ring', () => {
    const long = [{ from: 0, tone: 'warn', label: 'Over the weekly training budget' }] as const
    const size = (html: string) => Number(/font-size="([\d.]+)"[^>]*>Over the/.exec(html)?.[1])
    expect(size(renderToString(chart({ height: 160, thresholds: long })))).toBeLessThan(13)
  })

  test('the server picture draws the ring and the figure', () => {
    const html = renderToString(chart())
    expect(html).toContain('aria-valuenow="72"')
    expect(html).toContain('ts-chart__arc')
    expect(html).toContain('>72<')
  })
})
