import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { RangeValue } from '../../router/controls/codec'
import { ChartPanes } from './chart-panes'
import { RangeNavigator } from './range-navigator'

afterEach(cleanup)

const DAY = 86_400_000
const data = Array.from({ length: 400 }, (_, i) => ({
  t: new Date(Date.UTC(2025, 0, 1) + i * DAY),
  v: i,
}))

function Window({ value }: { value: RangeValue<'6m' | 'all' | 'custom'> }) {
  return (
    <RangeNavigator
      label="Price"
      data={data}
      x={(d) => d.t}
      y={(d) => d.v}
      color={{ light: '#000', dark: '#fff' }}
      window={{ useValue: () => [value, () => {}] }}
      spans={{ '6m': 182, all: 'all' }}
    />
  )
}

const brushInk = (el: HTMLElement): string =>
  [...el.querySelectorAll('[data-chart-brush] rect, .ts-chart__brush-x-fallback rect')]
    .map(
      (rect) =>
        `${rect.getAttribute('style') ?? ''}${rect.getAttribute('fill') ?? ''}${rect.getAttribute('stroke') ?? ''}`,
    )
    .join(' ')

describe('RangeNavigator ink', () => {
  test('at rest the frame and the handles are neutral, never the brand', () => {
    const { container } = render(<Window value={{ preset: '6m' }} />)
    const ink = brushInk(container)
    expect(ink).not.toBe('')
    expect(ink).not.toContain('--basalt-brand')
  })

  test('a window the reader moved is marked in the brand', () => {
    const { container } = render(
      <Window value={{ preset: 'custom', from: '2025-03-01', to: '2025-06-01' }} />,
    )
    expect(brushInk(container)).toContain('--basalt-brand')
  })
})

const ALL: RangeValue<'6m' | 'all' | 'custom'> = { preset: 'all' }

const asPane = (height?: 'fill') => (
  <RangeNavigator
    label="Price"
    data={data}
    x={(d) => d.t}
    y={(d) => d.v}
    color={{ light: '#000', dark: '#fff' }}
    window={{ useValue: () => [ALL, () => {}] }}
    spans={{ '6m': 182, all: 'all' }}
    {...(height !== undefined && { height })}
  />
)

const rows = (el: HTMLElement): string[] =>
  [...el.querySelector('[data-basalt-navigator]')!.children].map((child) => child.tagName)

describe('RangeNavigator as a pane', () => {
  test('on its own the presets stand over the strip', () => {
    const { container } = render(asPane())
    expect(rows(container)).toEqual(['FIELDSET', 'DIV'])
    expect(container.querySelector('[data-basalt-strip]')).toBeNull()
  })

  test('in a card pane it is a strip, its presets under it while no legend row has room', () => {
    const { container } = render(
      <ChartPanes
        box={{ height: 'fill', phase: 'ready' }}
        panes={[{ chart: () => null }, { chart: () => asPane('fill') }]}
      />,
    )
    expect(container.querySelector('[data-basalt-strip]')).not.toBeNull()
    expect(rows(container)).toEqual(['DIV', 'FIELDSET'])
  })
})
