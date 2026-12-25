/** A link action that is disabled or loading has no anchor to follow. */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { CardMenu } from './card-menu'
import { HeadTool } from './frame-head'

afterEach(cleanup)

const href = 'https://example.com/x'
const shut = [
  ['disabled', { id: 'go', label: 'Go', href, enabled: () => false }],
  ['loading', { id: 'go', label: 'Go', href, loading: () => true }],
] as const

const draws: [string, (action: (typeof shut)[number][1]) => ReactElement][] = [
  ['card head', (action) => <HeadTool action={action} />],
  ['card menu', (action) => <CardMenu label="More" menu={[action]} />],
]

describe.each(draws)('a link action in the %s', (_, draw) => {
  test.each(shut)('%s: a disabled button, no anchor', (__, action) => {
    const { container } = render(draw(action))
    expect(container.querySelector('a')).toBeNull()
    const drawn = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Go')
    expect(drawn?.disabled).toBe(true)
  })

  test('live: the anchor stays', () => {
    const { container } = render(draw({ id: 'go', label: 'Go', href, enabled: () => true }))
    expect(container.querySelector('a')?.getAttribute('href')).toBe(href)
  })
})
