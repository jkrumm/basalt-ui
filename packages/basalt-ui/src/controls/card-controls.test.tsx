/**
 * A control that changes one card's content sits in that card's head, to the right of the title
 * (`controls` of `CardBand`, `ChartCard`, `DataPanel`). Real geometry is the browser suites; this
 * holds the placement and the wrap below `@regular` (a 390 phone) in the head's own markup. `DataPanel`
 * draws the same `FrameHeadBand` as the two cards below, so its head is covered through it.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { ChartCard } from '../charts/parts/chart-card'
import { Card, CardBand } from '../ui/card'
import { filterSlot } from './filter-slot'
import { useLocalControl } from './local-control'
import { spec } from './spec'

afterEach(cleanup)

const WINDOWS = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 d' },
] as const

/** A segmented window and a switch: the history tabs and the reduce-inactivity toggle of one chart. */
function useHeadControls() {
  const window = useLocalControl<'24h' | '7d'>('24h', {
    key: 'window',
    kind: 'enum',
    options: WINDOWS,
  })
  const quiet = useLocalControl(false, { key: 'quiet', kind: 'boolean' })
  return filterSlot([
    spec(window, 'Window', { as: 'segmented' }),
    spec(quiet, 'Reduce inactivity', { as: 'switch' }),
  ])
}

function Band({ slot }: { slot: 'card' | 'chart' }): ReactElement {
  const controls = useHeadControls()
  return slot === 'chart' ? (
    <ChartCard title="History" chart={() => null} controls={controls} />
  ) : (
    <Card flush>
      <CardBand title="History" controls={controls} />
    </Card>
  )
}

describe.each([
  ['CardBand', 'card'],
  ['ChartCard', 'chart'],
] as const)('%s head controls', (_name, slot) => {
  const head = (container: HTMLElement): HTMLElement =>
    container.querySelector<HTMLElement>('[data-slot="card-band"]')!

  test('sit inside the card head, after the title, and bind the card own content', () => {
    const { container, getByRole } = render(<Band slot={slot} />)
    const band = head(container)
    const controls = band.querySelector<HTMLElement>(`[data-slot="${slot}-controls"]`)!
    expect(controls).not.toBeNull()
    expect(band.contains(controls)).toBe(true)
    expect(controls.querySelectorAll('[data-slot="segmented-item"]')).toHaveLength(2)
    expect(getByRole('switch', { name: 'Reduce inactivity' })).toBeTruthy()
    const children = [...band.children]
    const title = children.find((el) => el.querySelector('h3'))!
    expect(children.indexOf(controls)).toBeGreaterThan(children.indexOf(title))
    expect(
      controls.closest('[data-slot="card"], [data-slot="chart-box"], [data-card]'),
    ).not.toBeNull()
  })

  test('wrap under the title below regular and sit on its right from regular up', () => {
    const { container } = render(<Band slot={slot} />)
    const band = head(container)
    const controls = band.querySelector<HTMLElement>(`[data-slot="${slot}-controls"]`)!
    expect(band.className).toContain('flex-wrap')
    // Below regular the band breaks to a new line before the controls and the controls take it.
    const children = [...band.children]
    const breakEl = children[children.indexOf(controls) - 1]!
    expect(breakEl.getAttribute('aria-hidden')).toBe('true')
    expect(breakEl.className).toContain('basis-full')
    expect(breakEl.className).toContain('@regular:hidden')
    expect(controls.className).toContain('order-1')
    expect(controls.className).toContain('flex-wrap')
    expect(controls.className).toContain('@regular:order-none')
    expect(controls.className).toContain('@regular:shrink-0')
  })
})
