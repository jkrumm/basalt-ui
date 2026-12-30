/** With `x.end` a line says whether its number is a mean or a count. Never called. */
import { expect, test } from 'bun:test'
import { Bars } from './bars'
import { CartesianChart } from './cartesian'
import { Lines } from './lines'

type Row = { from: Date; to: Date; v: number }
const x = { value: (d: Row): Date => d.from, end: (d: Row): Date => d.to }
const y = (d: Row): number => d.v
const data: Row[] = []

export function rejected(): void {
  // @ts-expect-error a line on a slot axis names its curve
  CartesianChart({
    label: 'V',
    data,
    x,
    series: [{ mark: 'line', key: 'v', label: 'V', y }],
  })
  // @ts-expect-error a soft curve is neither a mean nor a count
  CartesianChart({
    label: 'V',
    data,
    x: { value: (d) => d.from, end: (d) => d.to },
    series: [{ mark: 'line', key: 'v', label: 'V', y, curve: 'monotone' }],
  })
  // @ts-expect-error a line of `Lines` on a slot axis names its curve too
  Lines({
    label: 'V',
    data,
    x,
    series: [{ mark: 'line', key: 'v', label: 'V', y }],
  })
}

export function rejectedOverlay(): void {
  // @ts-expect-error a line over bars on a slot axis names its curve too
  Bars({
    label: 'V',
    data,
    x,
    series: [{ mark: 'line', key: 'v', label: 'V', y }],
  })
}

export function accepted(): void {
  CartesianChart({
    label: 'V',
    data,
    x,
    series: [
      { mark: 'line', key: 'm', label: 'Mean', y, curve: 'linear' },
      { mark: 'line', key: 'c', label: 'Count', y, curve: 'stepAfter' },
      { mark: 'bar', key: 'b', label: 'Bar', y },
    ],
  })
  CartesianChart({
    label: 'V',
    data,
    x: { value: (d) => d.from },
    series: [{ mark: 'line', key: 'v', label: 'V', y }],
  })
}

test('the types are the test', () => {
  expect([rejected, rejectedOverlay, accepted]).toHaveLength(3)
})
