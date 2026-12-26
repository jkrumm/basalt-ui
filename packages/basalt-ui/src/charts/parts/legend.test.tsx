/**
 * The v3 legend: entries as data, in the server HTML, a failed entry reading `common.unavailable`
 * (one string, overridable through the provider's messages), and a failed series through
 * `CartesianChart` drawing nothing while the phase stays ready.
 */
import { describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { IntlScope } from '../../core/provider-props'
import type { LegendEntry, Series, SeriesColor } from '../contract'
import { CartesianChart } from './cartesian'
import { Legend } from './legend'

const pair = (v: string): SeriesColor => ({
  light: `var(--basalt-${v})`,
  dark: `var(--basalt-${v})`,
})
const html = (node: React.ReactNode): HTMLElement => {
  const el = document.createElement('div')
  el.innerHTML = renderToString(node)
  return el
}
const names = (el: HTMLElement): string[] =>
  [...el.querySelectorAll('[data-legend-key]')].map((e) => e.textContent ?? '')

const entries: LegendEntry[] = [
  { key: 'a', label: 'Alpha', color: pair('line') },
  { key: 'b', label: 'Beta', color: pair('line2'), swatch: 'dashed', failed: true },
]

describe('the title of a clipped label', () => {
  test('follows a new label, note and value under the same keys', async () => {
    const width = (name: string, read: (el: HTMLElement) => number) => {
      const was = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        get(this: HTMLElement) {
          return read(this)
        },
      })
      return () => {
        if (was) Object.defineProperty(HTMLElement.prototype, name, was)
        else Reflect.deleteProperty(HTMLElement.prototype, name)
      }
    }
    // A row of 16 characters: what the note and the value take, the label loses.
    const restore = [
      width('scrollWidth', (el) => el.textContent?.length ?? 0),
      width('clientWidth', (el) =>
        Math.min(
          el.textContent?.length ?? 0,
          16 - (el.parentElement?.textContent?.length ?? 0) + (el.textContent?.length ?? 0),
        ),
      ),
    ]
    const el = document.createElement('div')
    document.body.append(el)
    const root = createRoot(el)
    const title = async (entry: Pick<LegendEntry, 'label' | 'failed' | 'value'>) => {
      await act(async () =>
        root.render(<Legend entries={[{ key: 'a', color: pair('line'), ...entry }]} />),
      )
      return el.querySelector('[data-legend-label]')?.getAttribute('title')
    }
    try {
      expect(await title({ label: 'Requests' })).toBeNull()
      expect(await title({ label: 'Requests per second, p95' })).toBe('Requests per second, p95')
      expect(await title({ label: 'Requests per second, p99' })).toBe('Requests per second, p99')
      expect(await title({ label: 'Requests' })).toBeNull()
      expect(await title({ label: 'Requests', failed: true })).toBe('Requests')
      expect(await title({ label: 'Requests' })).toBeNull()
      expect(await title({ label: 'Requests', value: '1,234,567 / min' })).toBe('Requests')
    } finally {
      act(() => root.unmount())
      el.remove()
      for (const undo of restore) undo()
    }
  })
})

describe('Legend', () => {
  test('entries are in the server HTML, with both swatch modes for CSS to pick', () => {
    const el = html(<Legend entries={entries} />)
    expect(names(el)).toEqual(['Alpha', 'Betaunavailable'])
    expect(el.querySelector('[data-basalt-chart-legend="auto"]')).not.toBeNull()
    expect(el.querySelectorAll('[data-legend-key="a"] svg').length).toBe(2)
  })

  test('the row caps the hit area across a wrap: the block axis at the row gap, not the column gap', () => {
    const row = html(<Legend entries={entries} onToggle={() => {}} />).querySelector<HTMLElement>(
      '[data-basalt-chart-legend]',
    )
    expect(row?.style.getPropertyValue('--basalt-hit-gap-block')).toBe(
      'var(--basalt-chart-legend-row-gap, 4px)',
    )
    expect(row?.style.rowGap).toBe('var(--basalt-chart-legend-row-gap, 4px)')
  })

  test('the row is set at the caption size: the plot ticks are no rung of a card, the legend is', () => {
    const row = html(<Legend entries={entries} />).querySelector<HTMLElement>(
      '[data-basalt-chart-legend]',
    )
    expect(row?.style.fontSize).toBe('12px')
  })

  test('a failed entry reads unavailable, a healthy one reads nothing extra', () => {
    const el = html(<Legend entries={entries} />)
    expect(el.querySelector('[data-legend-key="b"]')?.textContent).toContain('unavailable')
    expect(el.querySelector('[data-legend-key="a"]')?.textContent).toBe('Alpha')
  })

  test('the string is the provider message `common.unavailable`', () => {
    const el = html(
      <IntlScope messages={{ 'common.unavailable': 'nicht verfügbar' }}>
        <Legend entries={entries} />
      </IntlScope>,
    )
    expect(el.querySelector('[data-legend-key="b"]')?.textContent).toContain('nicht verfügbar')
  })

  test('a dashed entry keeps its dash in the key', () => {
    const el = html(<Legend entries={entries} />)
    expect(el.querySelector('[data-legend-key="b"] line')?.getAttribute('stroke-dasharray')).toBe(
      '4 3',
    )
    expect(
      el.querySelector('[data-legend-key="a"] line')?.getAttribute('stroke-dasharray'),
    ).toBeNull()
  })

  test('with onToggle entries are buttons, without they are labels', () => {
    expect(
      html(<Legend entries={entries} onToggle={() => {}} />).querySelectorAll('button'),
    ).toHaveLength(2)
    expect(html(<Legend entries={entries} />).querySelectorAll('button')).toHaveLength(0)
  })

  test('concealed keeps the box and hides it from everyone', () => {
    const row = html(<Legend entries={entries} concealed />).querySelector('fieldset')
    expect(row?.getAttribute('aria-hidden')).toBe('true')
    expect(row?.style.visibility).toBe('hidden')
  })

  test('no entries, no legend', () => {
    expect(html(<Legend entries={[]} />).querySelector('fieldset')).toBeNull()
  })
})

describe('a failed series in CartesianChart', () => {
  type Row = { t: number; a: number; b: number }
  const rows: Row[] = Array.from({ length: 6 }, (_, i) => ({
    t: Date.UTC(2026, 8, 1 + i),
    a: i + 1,
    b: (i + 1) * 2,
  }))
  const x = { value: (d: Row): Date => new Date(d.t) }
  const a: Series<Row> = {
    mark: 'line',
    key: 'a',
    label: 'Alpha',
    color: pair('line'),
    y: (d) => d.a,
  }
  const b: Series<Row> = {
    mark: 'line',
    key: 'b',
    label: 'Beta',
    color: pair('line2'),
    y: (d) => d.b,
  }
  const chart = (failed: boolean): HTMLElement =>
    html(
      <CartesianChart
        label="Both"
        data={rows}
        x={x}
        series={[a, { ...b, ...(failed && { failed }) }]}
      />,
    )

  test('the legend is in the server HTML and reads unavailable for the failed series', () => {
    const el = chart(true)
    expect(el.querySelector('[data-legend-key="b"]')?.textContent).toContain('unavailable')
    expect(el.querySelector('[data-legend-key="a"]')?.textContent).toBe('Alpha')
  })

  test('a CartesianChart’s failed series reads the provider’s word, not the English one', () => {
    const el = html(
      <IntlScope messages={{ 'common.unavailable': 'nicht verfügbar' }}>
        <CartesianChart label="Both" data={rows} x={x} series={[a, { ...b, failed: true }]} />
      </IntlScope>,
    )
    expect(el.querySelector('[data-legend-key="b"]')?.textContent).toBe('Betanicht verfügbar')
  })

  test('it draws nothing and the chart stays a ready chart, not a placeholder', () => {
    const ok = chart(false)
    const failed = chart(true)
    expect(ok.querySelector('[data-legend-key="b"]')?.textContent).toBe('Beta')
    expect(failed.querySelector('svg')).not.toBeNull()
    expect(failed.querySelector('[role="alert"], [data-basalt-chart-placeholder]')).toBeNull()
    expect(
      failed.querySelector('[data-basalt-chart-legend]')?.getAttribute('aria-hidden'),
    ).toBeNull()
  })

  test('every series failed still names them all', () => {
    const el = html(
      <CartesianChart
        label="Both"
        data={rows}
        x={x}
        series={[
          { ...a, failed: true },
          { ...b, failed: true },
        ]}
      />,
    )
    expect(names(el)).toEqual(['Alphaunavailable', 'Betaunavailable'])
  })
})
