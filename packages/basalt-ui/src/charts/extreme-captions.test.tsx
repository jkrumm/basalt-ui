/**
 * Two line series that both name their extremes: `lineMarks` hands each series the captions already placed,
 * so no two captions print over each other. The rendered SVG is read, as the first pass draws it.
 */
import { describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { BASALT } from '../tokens'
import { estimateWidth, lineHeight, overlaps } from './label-place'
import { Lines } from './parts/lines'

const color = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
const DATA = [2, 3, 4, 10, 4, 3, 2, 3].map((v, x) => ({ x, v }))
const series = (key: string) =>
  ({ mark: 'line', key, label: key, color, y: (d: { v: number }) => d.v, extremes: true }) as never

/** The box of each extreme caption drawn: the engine centres its text on `y`. */
const captionsOf = (html: string) =>
  [
    ...html.matchAll(
      /<text data-ts-key="[ab]-(?:high|low)[^>]*? x="([\d.]+)" y="([\d.]+)" text-anchor="(\w+)"[^>]*>([^<]*)<\/text>/g,
    ),
  ].map(([, x, y, anchor, label]) => {
    const width = estimateWidth(label as string, BASALT.text.micro)
    const height = lineHeight(BASALT.text.micro)
    const lead = anchor === 'start' ? 0 : anchor === 'end' ? width : width / 2
    return { left: Number(x) - lead, top: Number(y) - height / 2, width, height }
  })

describe('the extreme captions of two series', () => {
  test('peaking at the same point, no two boxes overlap', () => {
    const html = renderToString(
      <Lines
        label="V"
        data={DATA}
        x={{ value: (d: { x: number }) => d.x }}
        series={[series('a'), series('b')]}
      />,
    )
    const boxes = captionsOf(html)
    expect(boxes).toHaveLength(4)
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) expect(overlaps(a, b)).toBe(false)
    }
  })
})
