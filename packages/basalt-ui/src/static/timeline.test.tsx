import { describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteTimeline } from './timeline'

describe('SiteTimeline', () => {
  test('a span that began before the axis is drawn only as far as it reaches into it', () => {
    const html = renderToStaticMarkup(
      createElement(SiteTimeline, {
        label: 'history',
        locale: 'en-GB',
        from: '2022-01',
        to: '2026-01',
        lanes: [[{ label: 'Old job', start: '2019-03', end: '2023-01' }]],
      }),
    )
    expect(html).toContain('inset-inline-start:0.000%;width:25.000%')
  })
})
