/**
 * `ChartPanes` (expression cycle 14 contract, Issue 2500): a pane group shares its box by weight.
 * Expression cycle 17 (Issue 2717): above a 160 px floor each, and the group grows to hold the floors.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import { renderToString } from 'react-dom/server'
import type { Box } from '../../core/ports'
import type { ChartStretch, Series } from '../contract'
import { CartesianChart } from './cartesian'
import { ChartCard } from './chart-card'
import { ChartPanes, paneHeights, panesFloorPx } from './chart-panes'
import { RangeNavigator } from './range-navigator'
import {
  chartsIn,
  mountRange,
  pointer,
  press,
  unmountRange,
  xOf,
  yOf,
} from '../../../tests/support/range'

const host = (markup: string): HTMLElement => {
  const el = document.createElement('div')
  el.innerHTML = markup
  return el
}

describe('ChartPanes', () => {
  test('each pane takes its weight as its share, an absent weight is 1, a bad one none', () => {
    const el = host(
      renderToString(
        <ChartPanes
          box={{ height: 'fill', phase: 'ready' }}
          panes={[
            { weight: 3, chart: () => <svg /> },
            { chart: () => <svg /> },
            { weight: -1, chart: () => <svg /> },
          ]}
        />,
      ),
    )
    const panes = [...el.querySelectorAll<HTMLElement>('[data-slot="chart-pane"]')]
    expect(panes.map((p) => p.style.getPropertyValue('--basalt-chart-pane-grow'))).toEqual([
      '3',
      '1',
      '0',
    ])
    expect(el.querySelector('[data-slot="chart-panes"]')?.className).toContain('h-full')
  })

  test('every pane is called with a fill box in the phase of the group', () => {
    const seen: Box[] = []
    renderToString(
      <ChartPanes
        box={{ height: 'fill', phase: 'stale' }}
        panes={[
          { chart: (box) => (seen.push(box), null) },
          { chart: (box) => (seen.push(box), null) },
        ]}
      />,
    )
    expect(seen).toEqual([
      { height: 'fill', phase: 'stale' },
      { height: 'fill', phase: 'stale' },
    ])
  })

  test('the floor of n panes is n times 160 px with 4 px gaps', () => {
    expect([0, 1, 2, 5].map(panesFloorPx)).toEqual([0, 160, 324, 816])
  })

  test('five equal panes in a 288 px box are held at the floor and the group grows', () => {
    expect(paneHeights(288, [1, 1, 1, 1, 1])).toEqual([160, 160, 160, 160, 160])
  })

  test('a pane under the floor is held there, the rest split what is left by weight', () => {
    // n84 at 390: 3:2 of 284 px would leave the daily pane 114 px.
    expect(paneHeights(288, [3, 2])).toEqual([160, 160])
    // 3:1:1 of 600 px: the two light panes fall to 118 px, are held, the heavy one takes 272.
    expect(paneHeights(600, [3, 1, 1])).toEqual([272, 160, 160])
  })

  test('above the floors the weight split is unchanged', () => {
    const [a, b] = paneHeights(420, [3, 2])
    expect(a).toBeCloseTo(249.6, 5)
    expect(b).toBeCloseTo(166.4, 5)
  })

  test('outside a card a pixel box sets the group height, never under its floors', () => {
    const tall = host(
      renderToString(
        <ChartPanes
          box={{ height: 200, phase: 'ready' }}
          panes={[{ chart: () => null }, { chart: () => null }]}
        />,
      ),
    )
    expect(tall.querySelector<HTMLElement>('[data-slot="chart-panes"]')?.style.height).toBe('324px')
  })

  test('outside a card a pixel box sets the group height', () => {
    const el = host(
      renderToString(
        <ChartPanes box={{ height: 320, phase: 'ready' }} panes={[{ chart: () => null }]} />,
      ),
    )
    expect(el.querySelector<HTMLElement>('[data-slot="chart-panes"]')?.style.height).toBe('320px')
  })
})

describe('range across panes', () => {
  afterEach(unmountRange)

  type Row = { d: string; v: number }
  const rows: Row[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d, i) => ({ d, v: i + 1 }))
  const series: Series<Row> = { mark: 'line', key: 'v', label: 'V', y: (r) => r.v }
  const pane = () => (
    <CartesianChart label="V" data={rows} x={{ value: (r: Row) => r.d }} series={[series]} />
  )

  test('a navigator strip takes no part in the range', async () => {
    const day = (i: number): Date => new Date(Date.UTC(2026, 8, 1 + i))
    const days = Array.from({ length: 30 }, (_, i) => ({ t: day(i), v: i }))
    const el = await mountRange(
      <ChartCard
        title="Panes"
        panes={[
          {
            chart: () => (
              <RangeNavigator
                label="Window"
                data={days}
                x={(d) => d.t}
                y={(d) => d.v}
                color={{ light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }}
                window={{ useValue: () => [{ preset: 'all' }, () => {}] }}
                spans={{ all: 'all' }}
              />
            ),
          },
        ]}
        range={{ value: { from: day(2), to: day(5) }, onChange: () => {} }}
      />,
    )
    expect(el.querySelector('[data-basalt-navigator]')).not.toBeNull()
    expect(el.querySelector('[data-basalt-range]')).toBeNull()
  })

  test('a tap in one pane and a second in another take the stretch between', async () => {
    const seen: (ChartStretch<number | Date | string> | null)[] = []
    function Card() {
      const [value, setValue] = useState<ChartStretch<number | Date | string> | null>(null)
      return (
        <ChartCard
          title="Panes"
          panes={[{ chart: pane }, { chart: pane }]}
          range={{
            value,
            onChange: (next) => {
              seen.push(next)
              setValue(next)
            },
          }}
        />
      )
    }
    const [top, bottom] = chartsIn(await mountRange(<Card />))
    await press(top!, xOf(top!, 1, rows.length), 'touch')
    await press(bottom!, xOf(bottom!, 3, rows.length), 'touch')
    expect(seen.at(-1)).toEqual({ from: 'Tue', to: 'Thu' })
  })

  test('a drag in one pane marks both and commits once', async () => {
    const seen: (ChartStretch<number | Date | string> | null)[] = []
    function Card() {
      const [value, setValue] = useState<ChartStretch<number | Date | string> | null>(null)
      return (
        <ChartCard
          title="Panes"
          panes={[{ chart: pane }, { chart: pane }]}
          range={{
            value,
            onChange: (next) => {
              seen.push(next)
              setValue(next)
            },
          }}
        />
      )
    }
    const [top, bottom] = chartsIn(await mountRange(<Card />))
    const y = yOf(top!)
    const clip = top!.querySelector('svg clipPath rect')!
    expect(clip).not.toBeNull()
    await pointer(top!, 'pointerdown', xOf(top!, 1, rows.length), y)
    await pointer(top!, 'pointermove', xOf(top!, 3, rows.length), y)
    expect(bottom!.querySelectorAll('[data-range-veil]')).toHaveLength(2)
    await pointer(top!, 'pointerup', xOf(top!, 3, rows.length), y)
    expect(seen).toEqual([{ from: 'Tue', to: 'Thu' }])
    expect(bottom!.querySelectorAll('[data-range-veil]')).toHaveLength(2)
  })
})
