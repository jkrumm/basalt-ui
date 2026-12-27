/**
 * A lone series whose tallest bars end on the plot's top: each value stands centred over its own bar, never
 * beside it, where it reads as the neighbour's.
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Bars } from './parts/bars'

const DATA = [
  { card: '2', n: 1 },
  { card: '3', n: 2 },
  { card: '5', n: 3 },
  { card: '8', n: 3 },
]

describe('value labels over equal tallest bars', () => {
  test.each([160, 200, 240])('every value sits centred above its bar (height %i)', (height) => {
    const html = renderToString(
      <Bars
        label="Final values per card"
        height={height}
        data={DATA}
        x={{ value: (d) => d.card }}
        series={[
          {
            mark: 'bar',
            key: 'topics',
            label: 'Topics',
            color: { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' },
            y: (d) => d.n,
            values: true,
          },
        ]}
      />,
    )
    const labels = [...html.matchAll(/<text data-ts-key="bar-values-y[^>]*>/g)].map((m) => m[0])
    expect(labels).toHaveLength(4)
    for (const label of labels) expect(label).toContain('text-anchor="middle"')
  })
})
