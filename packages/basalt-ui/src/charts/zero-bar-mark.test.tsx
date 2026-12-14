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

/** The bar rects drawn (the zero-height ones included), by the x that each one is for. */
const barKeys = (html: string): string[] =>
  [...html.matchAll(/<rect data-ts-key="bars:[^"]*"/g)].map((m) => m[0])

describe('a zero value', () => {
  test('draws no bar: [0, 1, 300] draws two', () => {
    const html = render([
      { k: 'zero', a: 0 },
      { k: 'one', a: 1 },
      { k: 'big', a: 300 },
    ])
    expect(barKeys(html)).toHaveLength(2)
    expect(html).not.toContain('bars:string:1:a:string:1:zero')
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
    expect(barKeys(html)).toHaveLength(1)
  })
})
