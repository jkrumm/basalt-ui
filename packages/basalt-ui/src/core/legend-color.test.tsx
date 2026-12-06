/**
 * A legend entry draws in a series `color` or in a status `tone`: both reach the swatch as the same
 * `{ light, dark }` pair, and a tone is one variable for both schemes.
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Legend } from '../charts/parts/legend'
import { legendColor } from './phase'
import type { LegendEntry } from './phase'

describe('legendColor', () => {
  test('a color passes through unchanged', () => {
    const color = { light: 'var(--basalt-line)', dark: 'var(--basalt-line-2)' }
    expect(legendColor({ color })).toBe(color)
  })

  test('a tone is its variable in both schemes', () => {
    expect(legendColor({ tone: 'warn' })).toEqual({
      light: 'var(--basalt-warn)',
      dark: 'var(--basalt-warn)',
    })
    expect(legendColor({ tone: 'accent' }).light).toBe('var(--basalt-brand-fill)')
  })

  test('a chart legend draws a tone entry in its variable', () => {
    const entries: LegendEntry[] = [{ key: 'w', label: 'Talk', tone: 'warn', swatch: 'bar' }]
    const el = document.createElement('div')
    el.innerHTML = renderToString(<Legend entries={entries} />)
    expect(el.querySelector('[data-legend-key="w"]')?.textContent).toBe('Talk')
    expect(el.innerHTML).toContain('var(--basalt-warn)')
  })
})
