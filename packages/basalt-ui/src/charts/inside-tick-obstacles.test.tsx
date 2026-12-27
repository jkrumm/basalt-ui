import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { BASALT } from '../tokens'
import { xRefLabelSpots } from './axis-gaps'
import { compileCartesian } from './core/compile'
import { hostObstacles } from './label-obstacles'
import { lineHeight, overlaps } from './label-place'
import { CartesianChart } from './parts/cartesian'
import { ServerFrameContext } from './sizing'
import type { LabelBox } from './chart-labels'

type Row = { x: Date; v: number }

const data: Row[] = Array.from({ length: 30 }, (_, i) => ({
  x: new Date(Date.UTC(2026, 0, 1 + i)),
  v: 40 + i,
}))

/** A narrow chart with its y labels inside the plot and a named rule a day after its start. */
const narrow = (width: number) => {
  let seen: readonly LabelBox[] = []
  const spec = compileCartesian<Row, Date>({
    data,
    x: (d) => d.x,
    series: [
      { key: 'v', label: 'V', mark: 'line', color: 'red', getValue: (d: Row) => d.v },
    ] as never,
    y: { domain: [0, 400], ticks: [0, 200, 400], format: (v) => `$${v}` },
    xRefLines: [{ x: data[1]!.x, label: 'now', color: 'blue' }],
    yInside: true,
    chartId: 'inside-ticks',
    marks: () => {
      seen = hostObstacles()
      return []
    },
  }).chart({ width, height: 220 } as never)
  return { spec, seen }
}

/** The drawn line boxes of the three tick labels, as the host publishes them: left edge, a line tall. */
const ticksOf = (seen: readonly LabelBox[]): LabelBox[] =>
  seen.filter(
    (b) => Math.abs(b.left - 4) < 0.01 && Math.abs(b.height - lineHeight(BASALT.text.micro)) < 0.01,
  )

/** A tick label in the top left corner of the plot. */
const tick = (box: { x0: number; top: number }): boolean => box.x0 < 34 && box.top < 22

describe('text on a narrow chart keeps off the inside y labels', () => {
  test.each([350, 390])('a page’s own labels see each label a line tall, at %i px', (width) => {
    expect(ticksOf(narrow(width).seen)).toHaveLength(3)
  })

  test.each([350, 390])('the box other text keeps off is the drawn one, at %i px', (width) => {
    const { seen } = narrow(width)
    const captions = seen.filter((b) => Math.abs(b.height - (BASALT.text.micro + 6)) < 0.01)
    expect(captions).toHaveLength(1)
    for (const tickBox of ticksOf(seen))
      expect(captions.some((c) => overlaps(c, tickBox))).toBe(false)
  })

  test.each([350, 390])('the drawn rule caption meets no inside label, at %i px', (width) => {
    const html = renderToString(
      <ServerFrameContext value={{ width, height: 220 }}>
        <CartesianChart
          label="Spend"
          data={data}
          x={{ value: (d: Row): Date => d.x }}
          height={220}
          series={[
            {
              mark: 'line',
              key: 'v',
              label: 'V',
              color: { light: 'red', dark: 'red' },
              y: (d) => d.v,
            },
          ]}
          y={{ domain: [0, 400], ticks: [0, 200, 400], format: (v) => `$${v}` }}
          refLines={[
            { axis: 'x', value: data[1]!.x, label: 'now', color: { light: 'blue', dark: 'blue' } },
          ]}
        />
      </ServerFrameContext>,
    )
    const at = (word: string): number => {
      const found = new RegExp(`<text[^>]*?\\sy="([\\d.]+)"[^>]*>${word}</text>`).exec(html)
      if (found === null) throw new Error(`no <text> reading ${word}`)
      return Number(found[1])
    }
    expect(Math.abs(at('now') - at('\\$400'))).toBeGreaterThanOrEqual(lineHeight(BASALT.text.micro))
  })

  test.each([350, 390])('a vertical rule breaks around the label it crosses, at %i px', (width) => {
    const draw = (at: number): string =>
      renderToString(
        <ServerFrameContext value={{ width, height: 220 }}>
          <CartesianChart
            label="Spend"
            data={data}
            x={{ value: (d: Row): Date => d.x }}
            height={220}
            series={[
              {
                mark: 'line',
                key: 'v',
                label: 'V',
                color: { light: 'red', dark: 'red' },
                y: (d) => d.v,
              },
            ]}
            y={{ domain: [0, 400], ticks: [0, 200, 400], format: (v) => `$${v}` }}
            refLines={[{ axis: 'x', value: data[at]!.x, color: { light: 'blue', dark: 'blue' } }]}
          />
        </ServerFrameContext>,
      )
    expect(draw(1)).toContain('data-ts-key="xref-0-break"')
    expect(draw(20)).not.toContain('data-ts-key="xref-0-break"')
  })

  test('a rule caption over a label takes another spot, and is dropped before it overprints', () => {
    const opts = {
      lines: [{ x: 1, label: 'now', color: 'blue' }],
      fraction: () => 0.03,
      plotWidth: 350,
      fontSize: BASALT.text.micro,
      plotHeight: 180,
    }
    expect(xRefLabelSpots(opts)[0]).toMatchObject({ row: 0, toRight: true })
    const clear = xRefLabelSpots({ ...opts, avoid: tick })[0]
    expect(clear?.row).toBeGreaterThan(0)
    // Forced over the marks, it still clears the label.
    expect(xRefLabelSpots({ ...opts, blocked: () => true, avoid: tick })[0]?.row).toBe(clear?.row)
    expect(xRefLabelSpots({ ...opts, avoid: () => true })).toEqual([])
  })
})
