/**
 * The closed parts of the open series (reach-series): a band has no single `y`, a custom series draws
 * only through `CartesianChart.draw`, paint and markers take a tone and never a free color, and the
 * axes switch is closed. Compile-time facts only; the function is never called.
 */
import { expect, test } from 'bun:test'
import { CartesianChart } from './cartesian'
import { Lines } from './lines'

type Row = { t: Date; v: number; lo: number }
const color = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
const x = { value: (d: Row): Date => d.t }
const y = (d: Row): number => d.v

export function rejected(): void {
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    series: [
      // @ts-expect-error a band reads `low` and `high`, never one `y`
      { mark: 'band', key: 'b', label: 'B', color, y },
    ],
  })
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    series: [
      // @ts-expect-error a custom series draws through `CartesianChart.draw`, never a bare function
      { mark: 'custom', key: 'c', label: 'C', color, y, swatch: 'line', draw: () => [] },
    ],
  })
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    series: [
      {
        mark: 'custom',
        key: 'c',
        label: 'C',
        color,
        y,
        // @ts-expect-error a bar is a `bar` series: the band scale and the stack are the host's
        swatch: 'bar',
        draw: CartesianChart.draw(() => []),
      },
    ],
  })
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    series: [
      // @ts-expect-error paint is a status, never a free color
      { mark: 'dot', key: 'd', label: 'D', color, y, paint: () => '#ff0000' },
    ],
  })
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    series: [
      // @ts-expect-error a status tone is closed to the tone set
      { mark: 'bar', key: 'd', label: 'D', color, y, paint: () => ({ tone: 'pink', label: 'P' }) },
    ],
  })
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    series: [
      // @ts-expect-error a marker takes a tone, never a color
      { mark: 'line', key: 'l', label: 'L', color, y, getMarker: () => ({ color: '#ff0000' }) },
    ],
  })
  CartesianChart<Row>({
    label: 'V',
    data: [],
    x,
    // @ts-expect-error the axes switch is all, x or none
    axes: 'y',
    series: [{ mark: 'line', key: 'l', label: 'L', color, y }],
  })
  Lines<Row>({
    label: 'V',
    data: [],
    x,
    // @ts-expect-error a line chart's second axis takes no side: it is the right one
    y2: { side: 'left' },
    series: [{ mark: 'line', key: 'l', label: 'L', color, y }],
  })
}

test('the accepted shapes compile', () => {
  const series = [
    { mark: 'band', key: 'b', label: 'B', color, low: (d: Row) => d.lo, high: y },
    {
      mark: 'custom',
      key: 'c',
      label: 'C',
      color,
      y,
      swatch: 'line',
      draw: CartesianChart.draw<Row>(({ rows, ink }) =>
        rows.length > 0 && ink() !== '' ? [] : [],
      ),
    },
    {
      mark: 'dot',
      key: 'd',
      label: 'D',
      color,
      y,
      paint: (d: Row) => (d.v > 1 ? ({ tone: 'bad', label: 'Over' } as const) : undefined),
    },
    { mark: 'line', key: 'l', label: 'L', color, y, getMarker: () => ({ tone: 'good', r: 6 }) },
  ] as const
  expect(series).toHaveLength(4)
  expect(typeof CartesianChart.draw).toBe('function')
})
