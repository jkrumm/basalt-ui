/**
 * Issue 4754: in a 290 px chart box a Lines card draws its edge dots whole and keeps its first dot clear of the
 * y label beside it, and two tied bars label alike (one style, no leader the twin lacks).
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { xRoomForDots } from './core/axis-ext'
import { Bars } from './parts/bars'
import { Lines } from './parts/lines'
import { ServerFrameContext } from './sizing'

const color = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
const WIDTH = 290
const at = (el: React.ReactElement, height: number): string =>
  renderToString(
    <ServerFrameContext.Provider value={{ width: WIDTH, height }}>
      {el}
    </ServerFrameContext.Provider>,
  )
const num = (html: string, attr: string): number[] =>
  [...html.matchAll(new RegExp(`${attr}="(-?[\\d.]+)"`, 'g'))].map((m) => Number(m[1]))

type Dot = { cx: number; cy: number; r: number }
const dotsOf = (html: string, key: string): Dot[] =>
  [...html.matchAll(new RegExp(`<circle data-ts-key="${key}[^>]*>`, 'g'))].map((m) => ({
    cx: num(m[0], 'cx')[0] as number,
    cy: num(m[0], 'cy')[0] as number,
    r: num(m[0], 'r')[0] as number,
  }))
const ticksOf = (html: string): { y: number; width: number }[] =>
  [
    ...html.matchAll(
      /<text data-ts-key="y-tick-label[^>]*? x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g,
    ),
  ].map((m) => ({ y: Number(m[2]), width: Number(m[1]) + 6 * (m[3] ?? '').length }))

const lines = (values: number[], extra: object): string =>
  at(
    <Lines
      label="V"
      data={values.map((v, x) => ({ x: x + 1, v }))}
      x={{ value: (d: { x: number }) => d.x }}
      height={200}
      y={{ domain: [0, 8] }}
      series={[
        {
          mark: 'line',
          key: 'v',
          label: 'V',
          color,
          y: (d: { v: number }) => d.v,
          ...extra,
        } as never,
      ]}
    />,
    200,
  )

describe('a 3-point Lines card in a narrow box', () => {
  for (const [name, extra, key] of [
    ['markers', { getMarker: () => ({}) }, 'v-marker'],
    ['extremes', { extremes: true }, 'v-extremes'],
  ] as const) {
    for (const values of [
      [4, 8, 2],
      [2, 3, 8],
      [5, 8, 3],
    ]) {
      test(`draws every ${name} dot whole and clear of the y labels (${values})`, () => {
        const html = lines(values, extra)
        const dots = dotsOf(html, key)
        expect(dots.length).toBeGreaterThan(0)
        const ticks = ticksOf(html)
        for (const { cx, cy, r } of dots) {
          expect(cx - r).toBeGreaterThanOrEqual(0)
          expect(cx + r).toBeLessThanOrEqual(WIDTH)
          for (const tick of ticks)
            if (Math.abs(tick.y - cy) < r + 6) expect(cx - r).toBeGreaterThanOrEqual(tick.width)
        }
      })
    }
  }
})

describe('a point past a fixed x window', () => {
  test('sets no room: the in-window extreme draws whole at the edge it sits on', () => {
    const rows = [
      { x: 5, v: 8 },
      { x: 10, v: 6 },
      { x: 15, v: 3 },
      { x: 20, v: 1 },
    ]
    const html = at(
      <Lines
        label="V"
        data={rows}
        x={{ value: (d: { x: number }) => d.x, domain: [10, 20] }}
        height={200}
        y={{ domain: [0, 8] }}
        series={[
          {
            mark: 'line',
            key: 'v',
            label: 'V',
            color,
            y: (d: { v: number }) => d.v,
            extremes: true,
          } as never,
        ]}
      />,
      200,
    )
    const dots = dotsOf(html, 'v-extremes')
    expect(dots.length).toBeGreaterThan(0)
    for (const { cx, r } of dots) {
      expect(cx - r).toBeGreaterThanOrEqual(0)
      expect(cx + r).toBeLessThanOrEqual(WIDTH)
    }
  })
})

describe('a flat line with extremes', () => {
  test('draws no extreme dots and reserves no x room for them', () => {
    const rows = [3, 3, 3].map((v, i) => ({ x: i + 1, v }))
    const build = (extremes: boolean): string =>
      at(
        <Lines
          label="V"
          data={rows}
          x={{ value: (d: { x: number }) => d.x }}
          height={200}
          y={{ domain: [0, 8] }}
          series={[
            {
              mark: 'line',
              key: 'v',
              label: 'V',
              color,
              y: (d: { v: number }) => d.v,
              extremes,
            } as never,
          ]}
        />,
        200,
      )
    const [on, off] = [build(true), build(false)]
    expect(dotsOf(on, 'v-extremes')).toEqual([])
    const xTicks = (html: string): string[] =>
      [...html.matchAll(/<text data-ts-key="x-tick-label[^>]*? x="([\d.]+)"/g)].map(
        (m) => m[1] ?? '',
      )
    expect(xTicks(on)).toEqual(xTicks(off))
  })
})

describe('xRoomForDots', () => {
  test('lead keeps the first dot that many px beyond its radius from the edge', () => {
    const [from, to] = xRoomForDots([1, 3], [1, 2, 3], 6, 300, 20) as [number, number]
    expect(((1 - from) / (to - from)) * 300).toBeGreaterThanOrEqual(26 - 0.01)
  })
  test('no lead leaves the radius alone', () => {
    const [from, to] = xRoomForDots([1, 3], [1, 2, 3], 6, 300) as [number, number]
    expect(((1 - from) / (to - from)) * 300).toBeCloseTo(6, 1)
  })
})

describe('tied bars with values', () => {
  const rows = [
    { k: 'Mon', v: 3 },
    { k: 'Tue', v: 3 },
    { k: 'Wed', v: 2 },
    { k: 'Thu', v: 1 },
  ]
  for (const height of [130, 160, 200]) {
    test(`label alike at ${height} px, with no leader`, () => {
      const html = at(
        <Bars
          label="V"
          data={rows}
          x={{ value: (d: { k: string }) => d.k }}
          height={height}
          y={{ domain: [0, 4] }}
          series={[
            {
              mark: 'bar',
              key: 'v',
              label: 'V',
              color,
              y: (d: { v: number }) => d.v,
              values: true,
            } as never,
          ]}
        />,
        height,
      )
      const label = (k: string): number =>
        num(
          new RegExp(`<text data-ts-key="bar-values-y[^"]*:${k}"[^>]*>`).exec(html)?.[0] ?? '',
          'y',
        )[0] as number
      expect(Number.isFinite(label('Mon'))).toBe(true)
      expect(label('Mon')).toBe(label('Tue'))
      expect(html).not.toContain('bar-values-y-leader')
    })
  }
})
