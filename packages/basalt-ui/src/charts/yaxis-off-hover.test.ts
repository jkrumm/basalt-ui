/**
 * A chart with its y axis off (`axes="x"`, or `yAxis: false`) draws no y tick label in any state: the hover
 * and focus y chip is dropped with it, so a bar's baseline does not gain a stray `0` on hover.
 */
import { describe, expect, test } from 'bun:test'
import { crosshairGuide } from './core/compile'
import type { CartesianInput } from './core/compile'

type Row = { x: number; y: number }
const input = (extra: Partial<CartesianInput<Row, number>> = {}): CartesianInput<Row, number> =>
  ({
    chartId: 'c',
    data: [{ x: 0, y: 1 }],
    x: (d: Row) => d.x,
    series: [],
    marks: () => [],
    ...extra,
  }) as CartesianInput<Row, number>

const guide = (extra: Partial<CartesianInput<Row, number>>) =>
  crosshairGuide({
    input: input(extra),
    pinned: true,
    formatX: String,
    formatY: (v) => String(v),
  })

describe('a chart with its y axis off draws no y chip', () => {
  test('yAxis false: the y guide is gone and the x chip stays', () => {
    const g = guide({ yAxis: false })
    expect(g?.y).toBe(false)
    expect(g?.x).toMatchObject({ label: { fontWeight: 500 } })
  })

  test('yAxis on: the y chip is drawn as before', () => {
    expect(guide({})?.y).toMatchObject({ label: { fontWeight: 500 } })
  })
})
