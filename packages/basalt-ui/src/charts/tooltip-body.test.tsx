import { describe, expect, test } from 'bun:test'
import type { ChartTooltipContent } from '@tanstack/charts/types/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { RichTooltipBody } from './tooltip-body'

const content = (rows: readonly { label: string; value: string }[]): ChartTooltipContent =>
  ({ title: 'Tue, 1 Jan 2013', rows }) as unknown as ChartTooltipContent

describe('RichTooltipBody', () => {
  test('a row with no value is a note: one span over the row, no value column', () => {
    const html = renderToStaticMarkup(
      <RichTooltipBody
        content={content([
          { label: '1,691 points, drawn as the high and low of each pixel', value: '' },
        ])}
      />,
    )
    expect(html).toContain('class="basalt-tip-note"')
    expect(html).toContain('data-note=""')
    expect(html).not.toContain('basalt-tip-value')
  })

  test('a row with a value keeps its value column', () => {
    const html = renderToStaticMarkup(
      <RichTooltipBody content={content([{ label: 'Price', value: '$8' }])} />,
    )
    expect(html).toContain('class="basalt-tip-value">$8<')
    expect(html).not.toContain('basalt-tip-note')
  })
})
