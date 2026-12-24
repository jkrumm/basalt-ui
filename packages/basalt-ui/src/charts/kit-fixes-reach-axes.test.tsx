/**
 * `reach-fix-chart-axes`: the findings of the rebuilt ReUI references on axes, labels and marks.
 */
import { describe, expect, test } from 'bun:test'
import { compileCartesian, yGuide } from './core/compile'
import { barValueLabels } from './core/bar-values'
import { pinRight } from './core/right-pin'
import { toEngineSeries } from './parts/cartesian-adapt'
import { placeRefLabel } from './ref-label'
import type { ChartSeries } from './types'

type Row = { x: number; v: number }

const line = (values: number[], mark: 'line' | 'dot' = 'line', side?: 'right') => {
  const data: Row[] = values.map((v, x) => ({ x, v }))
  const series = [
    {
      key: 'v',
      label: 'Price',
      mark,
      color: 'var(--basalt-chart-1)',
      getValue: (d: Row) => d.v,
    },
  ] as unknown as ChartSeries<Row>[]
  return compileCartesian<Row, number>({
    data,
    x: (d) => d.x,
    series,
    y: { domain: [0, 0.4], format: (v) => v.toFixed(2), ...(side && { side }) },
    yInside: true,
    chartId: 'reach',
    marks: () => [],
  })
}

/** Whether the narrow chart stands its y labels inside the plot: it then takes no left margin. */
const standsInside = (values: number[], mark?: 'line' | 'dot', width = 440): boolean => {
  const spec = line(values, mark).chart({ width, height: 240 } as never) as {
    margin?: { left?: number }
  }
  return spec.margin?.left === 0
}

describe('a narrow chart measures its y labels', () => {
  test('stands them inside the plot while no line runs under one', () => {
    expect(standsInside([0.05, 0.05, 0.25, 0.35, 0.35, 0.35, 0.35, 0.35])).toBe(true)
  })

  test('keeps the axis column when a line runs under one', () => {
    expect(standsInside([0.21, 0.21, 0.15, 0.12, 0.2, 0.25, 0.3, 0.35])).toBe(false)
  })

  test("keeps the axis column at a phone's width when a line runs under one", () => {
    expect(standsInside([0.21, 0.21, 0.15, 0.12, 0.2, 0.25, 0.3, 0.35], 'line', 360)).toBe(false)
  })

  test('moves them out for a line that starts on the top tick at the left edge of a phone-width chart', () => {
    const values = [200, 200, 180, 150, 120]
    const spec = compileCartesian<Row, number>({
      data: values.map((v, x) => ({ x, v })),
      x: (d) => d.x,
      series: [
        {
          key: 'v',
          label: 'Left',
          mark: 'line',
          color: 'var(--basalt-chart-1)',
          getValue: (d) => d.v,
        },
      ],
      y: { domain: [0, 224], ticks: [0, 100, 200] },
      yInside: true,
      chartId: 'reach-top',
      marks: () => [],
    }).chart({ width: 342, height: 180 } as never) as { margin?: { left?: number } }
    expect(spec.margin?.left).not.toBe(0)
  })

  test('keeps it when a dot sits under one', () => {
    expect(standsInside([0.21, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05], 'dot')).toBe(false)
  })
})

/** The x of the hover's y value label, as the chart's crosshair mark resolves it for a focused point. */
const yPinX = (side?: 'right'): number | undefined => {
  const spec = line([0.1, 0.2, 0.3], 'line', side).chart({ width: 600, height: 300 } as never)
  const mark = (spec as unknown as { marks: { initialize: (c: unknown) => unknown }[] }).marks.at(
    -1,
  )
  const scale = { map: () => 40, ticks: [] }
  const chart = { x: 50, y: 0, width: 500, height: 260 }
  const initialized = mark!.initialize({ markIndex: 0 }) as { render: (c: unknown) => unknown }
  const rendered = initialized.render({
    chart,
    surface: { x: 0, y: 0, width: 600, height: 300 },
    scales: { x: scale, y: scale },
    theme: { foreground: 'black' },
    layout: { measureText: () => ({ x: 0, y: 0, width: 20, height: 10 }) },
  }) as { focusGuides: { resolve: (c: unknown) => unknown }[] }
  const guide = rendered.focusGuides[0]
  const node = guide?.resolve({
    scene: { scales: { x: scale, y: scale } },
    guide,
    focus: { primary: { x: 100, y: 40, xValue: 1, yValue: 0.2 } },
  }) as { children: { key: string; x: number }[] }
  return node.children.find((c) => c.key.endsWith(':y-label:text'))?.x
}

describe('y ticks beside a value written on the axis', () => {
  test('keep the format decimals of the strong value', () => {
    const guide = yGuide({
      cfg: { format: (v: number) => v.toFixed(2), ticks: 4 },
      axis: { domain: [36, 44], format: (v) => v.toFixed(2) },
      cls: 'wide',
      side: 'right',
      grid: true,
      strong: [38.5],
    })
    const axis = guide.axis as { ticks: { format: (v: number) => string } }
    expect(axis.ticks.format(44)).toBe('44.00')
  })
})

describe('a refLine labelAt', () => {
  const base = {
    pinned: 'end-below',
    startFirst: false,
    value: 5,
    domain: [0, 10],
    plotWidth: 400,
    plotHeight: 200,
    label: 'avg 5',
    fontSize: 11,
  } as const
  const blockedAtEnd = [
    [
      { fx: 0.8, y: 4.4 },
      { fx: 1, y: 4.4 },
    ],
  ]

  test('keeps its side of the line, at the other end, when the pinned end is struck', () => {
    const placed = placeRefLabel({ ...base, series: blockedAtEnd })
    expect(placed?.position).toBe('start-below')
  })

  test('steps off the line on its side when no stretch of it is clear', () => {
    const wall = [
      [
        { fx: 0, y: 4.4 },
        { fx: 1, y: 4.4 },
      ],
    ]
    const placed = placeRefLabel({ ...base, series: wall })
    expect(placed?.position).toBe('end-below')
    expect(placed?.shift).toBeGreaterThan(0)
  })
})

describe("a bar series that writes '' for a datum", () => {
  test('places no label and draws no leader there', () => {
    const rows: Row[] = [
      { x: 0, v: 64 },
      { x: 1, v: 84 },
    ]
    const placed = barValueLabels<Row, number>({
      series: [
        {
          key: 'v',
          label: 'Share',
          mark: 'bar',
          color: 'var(--basalt-chart-1)',
          getValue: (d: Row) => d.v,
          values: (v: number, d: Row) => (d.x === 1 ? `${v}%` : ''),
        },
      ] as unknown as ChartSeries<Row>[],
      data: rows,
      x: (d) => d.x,
      fraction: (x) => (x + 0.5) / rows.length,
      barHalf: 0.2,
      stack: undefined,
      sideOf: () => 'left',
      domainOf: () => [0, 100],
      scaleOf: () => 'y',
      formatOf: () => String,
      frame: { width: 300, height: 160 },
      focused: null,
      obstacles: [{ left: 0, top: 36, width: 150, height: 12 }],
      clear: [],
    })
    expect(placed.boxes).toHaveLength(1)
  })
})

describe('a lone right y axis', () => {
  test('draws the hover label right of the plot', () => {
    const guide = {
      chart: { x: 0, y: 0, width: 300, height: 160 },
      surface: { x: 0, y: 0, width: 360, height: 200 },
      y: { label: { offset: 8 } },
    }
    const node = {
      kind: 'group',
      key: 'guide',
      children: [
        { kind: 'label', key: 'guide:y-label:text', x: -8, y: 40, text: '38.50', fontSize: 11 },
      ],
    }
    const moved = pinRight(node as never, guide as never) as unknown as typeof node
    expect(moved.children[0]?.x).toBe(308)
    expect(moved.children[0]).toHaveProperty('anchor', 'start')
  })

  test('the chart wires it: its y pin stands right of the plot, a left axis keeps it left', () => {
    expect(yPinX('right')).toBeGreaterThan(550)
    expect(yPinX()).toBeLessThan(50)
  })
})

describe('a dashed custom series', () => {
  const series = {
    mark: 'custom',
    swatch: 'line',
    key: 'trend',
    label: 'Trend',
    color: { light: '#111', dark: '#eee' },
    y: () => 1,
    draw: () => [],
  } as const

  test('dashes its legend and tooltip swatch', () => {
    expect(toEngineSeries({ ...series, dash: true }).dash).toBe('dashed')
    expect(toEngineSeries(series).dash).toBeUndefined()
  })
})
