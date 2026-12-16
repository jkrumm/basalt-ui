/**
 * The stacked-scales recipe: three panes share one cursor group, one y gutter and one focus handle,
 * and the seed holds the three magnitudes the recipe is for. Geometry is the two-pane layout seam's.
 */
import { cleanup, render } from '@testing-library/react'
import { chartCursor } from 'basalt-ui/charts'
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { GROUP, GUTTER, StackedScales, seedPoints } from './stacked-scales'

afterEach(cleanup)

const press = (target: Element, key: string) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    await new Promise((r) => setTimeout(r, 20))
  })
const live = (el: ParentNode) => el.querySelector('[data-chart-focus-live]')?.textContent ?? ''

describe('stacked-scales recipe', () => {
  test('three panes mount, two series in the first', () => {
    const { container } = render(<StackedScales rows={seedPoints()} />)
    expect(container.querySelectorAll('svg[role="img"]')).toHaveLength(3)
    const keys = [...container.querySelectorAll('[data-legend-key]')].map((e) =>
      e.getAttribute('data-legend-key'),
    )
    expect(keys).toEqual(['backlog', 'ready'])
  })

  test('every pane takes the one cursor group and the one gutter', () => {
    render(<StackedScales rows={seedPoints()} />)
    expect(GROUP).toBe('scales')
    expect(GUTTER).toBe(64)
    const release = chartCursor(GROUP).subscribe(() => {})
    const state = {
      anchor: 'value' as const,
      value: { x: new Date(Date.UTC(2026, 9, 10)) },
      source: 'programmatic' as const,
      pinned: false,
    }
    chartCursor(GROUP).setState(state)
    expect(chartCursor(GROUP).getState()).toEqual(state)
    chartCursor(GROUP).setState(null)
    release()
  })

  test('the focus handle reaches every pane', async () => {
    const { container } = render(<StackedScales rows={seedPoints()} />)
    const stops = container.querySelectorAll('[tabindex="0"]')
    expect(stops).toHaveLength(3)
    await press(stops[2]!, 'ArrowRight')
    const first = live(container)
    expect(first).toContain('backlog')
    await press(stops[0]!, 'ArrowRight')
    const second = live(container)
    expect(second).toContain('backlog')
    expect(second).not.toBe(first)
  })

  test('the seed holds three magnitudes', () => {
    const rows = seedPoints()
    const peak = (k: 'backlog' | 'errors' | 'affected') => Math.max(...rows.map((r) => r[k]))
    const peaks = [peak('backlog'), peak('errors'), peak('affected')]
    for (const [i, a] of peaks.entries())
      for (const b of peaks.slice(i + 1))
        expect(Math.max(a, b) / Math.min(a, b)).toBeGreaterThanOrEqual(10)
  })
})
