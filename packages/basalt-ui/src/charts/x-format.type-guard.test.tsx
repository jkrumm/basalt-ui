/**
 * `x.format` and `x.tickFormat` take what `x.value` returns, never the whole union.
 */
import { expect, test } from 'bun:test'
import { CartesianChart } from './index'

type Hour = { hour: number }
const data: Hour[] = [{ hour: 1 }]
const clock = (hour: number): string => String(hour)

const typed = (
  <CartesianChart
    label="Hours"
    data={data}
    series={[]}
    x={{ value: (h) => h.hour, format: clock, tickFormat: clock }}
  />
)

const mismatched = (
  <CartesianChart
    label="Hours"
    data={data}
    series={[]}
    // @ts-expect-error a number x is not formatted by a string formatter
    x={{ value: (h) => h.hour, format: (x: string) => x }}
  />
)

test('the guard compiles', () => {
  expect([typed, mismatched]).toHaveLength(2)
})
