import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { groupTokens } from '../tokens'
import { Meter } from './meter'

afterEach(cleanup)

const bands = (el: ParentNode): (string | null)[] =>
  [...el.querySelectorAll('[data-meter-band]')].map((rect) => rect.getAttribute('width'))

/** Where a series mark takes its color from. */
const paint = (element: Element) => [
  (element as HTMLElement).style.getPropertyValue('--basalt-chart-part-ink'),
  [...element.classList].filter((name) => name.includes('--basalt-chart-part-ink')),
]
describe('Meter marks', () => {
  test('an outlined part has the tone as its border and no fill, in the track and the key', () => {
    const { container } = render(
      <Meter
        sentence="Plan"
        legend
        parts={[
          { label: 'In work', value: 1, tone: 'accent' },
          { label: 'Ready', value: 1, tone: 'accent', outline: true },
        ]}
      />,
    )
    const ready = container.querySelector('[data-part="Ready"]')!
    expect(ready.hasAttribute('data-outline')).toBe(true)
    expect(ready.className).toContain('border-brand')
    expect(ready.className).not.toContain('bg-brand')
    const dots = container.querySelectorAll('[data-meter-legend] .rounded-full')
    expect(dots[0]!.className).toContain('bg-brand')
    expect(dots[1]!.className).toContain('border-brand')
  })

  test('a series part has its series color in the track and the key', () => {
    const app = groupTokens('app', {
      hosting: { light: '#2871c7', dark: '#5190f7' },
      tools: { light: '#1f7a4d', dark: '#4cc38a' },
    })
    const { container } = render(
      <Meter
        sentence="Spend"
        legend
        parts={[
          { label: 'Hosting', value: 2, series: app.hosting },
          { label: 'Tools', value: 1, series: app.tools, outline: true },
        ]}
      />,
    )
    const segments = [...container.querySelectorAll('[data-part]')]
    expect(segments.map(paint)).toEqual([
      [app.hosting, ['bg-(--basalt-chart-part-ink)']],
      [app.tools, ['border-(--basalt-chart-part-ink)']],
    ])
    expect([...container.querySelectorAll('[data-meter-key]')].map(paint)).toEqual(
      segments.map(paint),
    )
  })

  test('an inner line keeps the fill and rings the part and its key, but not an outline', () => {
    const app = groupTokens('app', { line: { light: '#7d7d83', dark: '#8a8a90' } })
    const { container } = render(
      <Meter
        sentence="Seen by"
        legend
        parts={[
          { label: 'Nobody', value: 1, tone: 'neutral', innerLine: app.line },
          { label: 'Plain', value: 1, tone: 'neutral' },
          { label: 'Ready', value: 1, tone: 'neutral', outline: true, innerLine: app.line },
        ]}
      />,
    )
    const marks = [
      ...container.querySelectorAll('[data-part]'),
      ...container.querySelectorAll('[data-meter-key]'),
    ] as HTMLElement[]
    const lined = marks.map((el) => [
      el.style.getPropertyValue('--basalt-chart-part-line'),
      el.className.includes('inset-ring-(--basalt-chart-part-line)'),
      el.className.includes('bg-muted-foreground'),
    ])
    const each = [
      [app.line, true, true],
      ['', false, true],
      ['', false, false],
    ]
    expect(lined).toEqual([...each, ...each])
  })

  test('bands split the track at their ends, behind the bar and the target', () => {
    const { container } = render(
      <Meter sentence="Supply" value={10} max={40} bands={[10, 20]} target={20} />,
    )
    expect(bands(container)).toEqual(['25%', '25%', '50%'])
    expect(container.querySelector('[data-fill]')).not.toBeNull()
    expect(container.querySelector('[data-meter-target]')).not.toBeNull()
    expect(container.querySelector('[data-meter-over]')).toBeNull()
  })

  test('a value past max adds the caret and keeps the true number', () => {
    const { container, getByRole, rerender } = render(
      <Meter sentence="Supply" value={45} max={30} bands={[10]} />,
    )
    expect(container.querySelector('[data-meter-over]')).not.toBeNull()
    expect(getByRole('meter').getAttribute('aria-valuetext')).toBe('45')
    rerender(<Meter bare sentence="Supply" value={31} max={30} />)
    expect(container.querySelector('[data-meter-over]')).not.toBeNull()
    rerender(<Meter sentence="Supply" value={30} max={30} />)
    expect(container.querySelector('[data-meter-over]')).toBeNull()
  })
})
