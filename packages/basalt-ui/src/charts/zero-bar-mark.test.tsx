/**
 * A zero value draws no mark: Bars with [0, 1, 300] draws two bars, the zero one none.
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { Bars } from './parts/bars'

const COLOR = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
type Row = { k: string; a: number }

const render = (data: readonly Row[], layout: 'grouped' | 'stacked' = 'grouped'): string =>
  renderToString(
    <Bars<Row>
      label="V"
      data={data}
      x={{ value: (d) => d.k }}
      layout={layout}
      series={[{ mark: 'bar', key: 'a', label: 'A', color: COLOR, y: (d) => d.a }]}
    />,
  )

/** The bar rects that paint something: a rect of no height draws nothing and only holds the readout. */
const painted = (html: string): string[] =>
  [...html.matchAll(/<rect data-ts-key="bars:[^"]*"[^>]*height="([\d.]+)"/g)]
    .filter((m) => Number(m[1]) > 0)
    .map((m) => m[0])

describe('a zero value', () => {
  test('draws no bar: [0, 1, 300] draws two', () => {
    const html = render([
      { k: 'zero', a: 0 },
      { k: 'one', a: 1 },
      { k: 'big', a: 300 },
    ])
    expect(painted(html)).toHaveLength(2)
    expect(html).not.toContain('zero-ticks')
  })

  test('draws no bar in a stack either', () => {
    const html = render(
      [
        { k: 'zero', a: 0 },
        { k: 'big', a: 300 },
      ],
      'stacked',
    )
    expect(painted(html)).toHaveLength(1)
  })
})
