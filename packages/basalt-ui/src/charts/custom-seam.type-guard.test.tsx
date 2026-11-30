/**
 * Compile-time guard of the custom seam: the `marks` function and a custom series' `draw` take the
 * datum from the chart's `data` with no type argument and no annotation, in either attribute order.
 * An own cell's `render` is typed from `value` the same way (`table/core/cell.type-guard.test.tsx`).
 * tsc is the test; the runtime body only keeps bun from skipping.
 */
import { describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { col } from '../table/core/kinds'
import { CartesianChart, lineY, text } from '.'

type Row = { at: Date; v: number; name: string }
const rows: readonly Row[] = []
const color = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }

export const customSeries = (): ReactElement => (
  <CartesianChart
    label="V"
    data={rows}
    x={{ value: (d) => d.at }}
    series={[
      {
        mark: 'custom',
        key: 'trend',
        label: 'Trend',
        color,
        swatch: 'line',
        y: (d) => d.v,
        draw: ({ rows: drawn, ink }) => {
          // @ts-expect-error the datum is the chart's row, never `any` or `unknown`
          String(drawn[0]?.missing)
          return [lineY(drawn, { x: (d) => d.at, y: (d) => d.v, stroke: ink() })]
        },
      },
    ]}
  />
)

export const marksBeforeData = (): ReactElement => (
  <CartesianChart
    marks={(plot) => {
      // @ts-expect-error the datum is the chart's row, never `any` or `unknown`
      String(plot.data[0]?.missing)
      return [text(plot.data, { x: (d) => d.at, y: (d) => d.v, text: (d) => d.name })]
    }}
    label="V"
    data={rows}
    x={{ value: (d) => d.at }}
    series={[]}
  />
)

const c = col<Row>()

export const ownCell = () =>
  c.cell('v', {
    value: (r) => r.v,
    text: (v) => v.toFixed(1),
    render: (v) => {
      // @ts-expect-error the value is the number `value` returns
      String(v.missing)
      return v.toFixed(1)
    },
  })

describe('custom seam type guard', () => {
  test('a custom series, custom marks and an own cell take no type argument', () => {
    expect([customSeries, marksBeforeData, ownCell].every((f) => typeof f === 'function')).toBe(
      true,
    )
  })
})
