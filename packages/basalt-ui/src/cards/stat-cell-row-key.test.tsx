import { afterEach, describe, expect, test } from 'bun:test'
import { cleanup, render } from '@testing-library/react'
import { Meter } from '../ui/meter'
import type { MeterPart } from '../ui/meter'
import { groupTokens } from '../tokens'
import { StatCell } from './stat-cell'

afterEach(cleanup)

const app = groupTokens('app', { line: { light: '#7d7d83', dark: '#8a8a90' } })

const parts: readonly MeterPart[] = [
  { label: 'Spent', value: 2, tone: 'accent' },
  { label: 'Due', value: 1, tone: 'info', quiet: true },
  { label: 'Expected', value: 1, tone: 'neutral', outline: true },
  { label: 'Nobody', value: 1, tone: 'neutral', innerLine: app.line },
]

/** The classes that paint a mark: its fill, or its outline. */
const paint = (element: Element): string[] =>
  [...element.classList].filter((name) => /^(bg-|border|inset-ring)/.test(name)).toSorted()

describe('StatCell row keys', () => {
  test('each row is keyed with the paint of its meter segment, quiet and outline included', () => {
    const { container } = render(
      <StatCell
        title="Projected"
        value={1}
        chart={() => <Meter sentence="split" parts={parts} />}
        rows={parts.map((part) => ({ label: part.label, value: part.value, part }))}
      />,
    )
    const keys = [...container.querySelectorAll('[data-slot="stat-row-key"]')]
    const segments = [...container.querySelectorAll('[data-part]')]
    expect(keys.map(paint)).toEqual(segments.map(paint))
    expect(keys.map(paint)).toEqual([
      ['bg-brand'],
      ['bg-info/55'],
      ['border', 'border-muted-foreground'],
      ['bg-muted-foreground/55', 'inset-ring', 'inset-ring-(--basalt-chart-part-line)'],
    ])
    expect((keys[3] as HTMLElement).style.getPropertyValue('--basalt-chart-part-line')).toBe(
      app.line,
    )
    for (const key of keys) expect(key.getAttribute('aria-hidden')).toBe('true')
  })

  test('a row without a part draws no key', () => {
    const { container } = render(
      <StatCell title="Projected" value={1} rows={[{ label: 'Spent', value: '2' }]} />,
    )
    expect(container.querySelector('[data-slot="stat-row-key"]')).toBeNull()
  })
})
