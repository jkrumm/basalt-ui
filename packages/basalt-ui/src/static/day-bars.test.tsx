import { describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { partsOf } from '../astro/build'
import { SiteDayBars, SiteDayBarsGroup } from './day-bars'
import { SiteFacts } from './facts'

const bars = createElement(SiteDayBars, {
  title: 'Visits',
  locale: 'en-GB',
  dates: ['2026-03-01', '2026-03-02'],
  series: [
    { label: 'a', values: [1, 0] },
    { label: 'b', values: [3, 2] },
  ],
  format: String,
  resting: '6 visits',
})
const facts = createElement(SiteFacts, {
  density: 'dense',
  facts: [{ value: '1', label: 'one' }],
})

describe('SiteDayBars', () => {
  test('stacks one path per series and names each day', () => {
    const html = renderToStaticMarkup(bars)
    expect(html.match(/<path /g)).toHaveLength(2)
    expect(html).toContain('M0.1 100.00v-25.00h.8v25.00z')
    expect(html).toContain('M0.1 75.00v-75.00h.8v75.00z')
    expect(html).toContain('1 Mar · 4')
  })

  test('draws its bars in once only when asked', () => {
    expect(renderToStaticMarkup(bars)).not.toContain('chart-draw')
    expect(
      renderToStaticMarkup(createElement(SiteDayBars, { ...bars.props, draw: true })),
    ).toContain('chart-draw')
  })

  test('a page with it and SiteFacts alone asks for no script; a group asks for its cursor', () => {
    expect(partsOf(renderToStaticMarkup(createElement('main', null, bars, facts)))).toEqual([])
    const grouped = createElement(SiteDayBarsGroup, null, bars)
    expect(partsOf(renderToStaticMarkup(createElement('main', null, grouped, facts)))).toEqual([
      'days',
    ])
  })
})
