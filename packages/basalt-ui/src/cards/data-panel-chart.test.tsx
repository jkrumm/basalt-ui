/**
 * `DataPanel` `chart` and `footerEnterDelay`: a short chart over the body that shares the panel's
 * phase and stays outside the body box, and a footer that arrives on the rows' clock.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { DataPanel } from './data-panel'

afterEach(cleanup)

const body = () => (
  <ul>
    <li>one</li>
  </ul>
)

const heights: number[] = []
const chart = {
  label: 'Votes',
  chart: (box: { height: number | 'fill' }) => {
    if (typeof box.height === 'number') heights.push(box.height)
    return <svg data-testid="votes" />
  },
}

const slot = (container: HTMLElement, name: string) =>
  container.querySelector<HTMLElement>(`[data-slot="${name}"]`)

describe('DataPanel chart', () => {
  test('a ready panel draws the chart over the body box, 72 px by default, outside the body box', () => {
    heights.length = 0
    const { container, getByTestId } = render(
      <DataPanel title="Result" bodySize={{ rows: 3 }} body={body} chart={chart} />,
    )
    const over = getByTestId('votes').closest<HTMLElement>('[data-slot="card-phase"]')
    expect(over?.style.height).toBe('72px')
    expect(heights).toContain(72)
    const rows = slot(container, 'data-panel-rows')
    expect(rows).not.toBeNull()
    expect(over?.contains(rows)).toBe(false)
    expect(over!.compareDocumentPosition(rows!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  test('height sets the box', () => {
    const { getByTestId } = render(
      <DataPanel
        title="Result"
        bodySize={{ rows: 3 }}
        body={body}
        chart={{ ...chart, height: 56 }}
      />,
    )
    expect(
      getByTestId('votes').closest<HTMLElement>('[data-slot="card-phase"]')?.style.height,
    ).toBe('56px')
  })

  test('a loading panel draws a skeleton in the chart box and does not call the slot', () => {
    heights.length = 0
    const { container, queryByTestId } = render(
      <DataPanel title="Result" phase="loading" bodySize={{ rows: 3 }} body={body} chart={chart} />,
    )
    expect(queryByTestId('votes')).toBeNull()
    expect(heights).toHaveLength(0)
    const first = container.querySelector<HTMLElement>('[data-slot="card-phase"]')
    expect(first?.style.height).toBe('72px')
    expect(first?.getAttribute('data-phase')).toBe('loading')
  })

  test('an empty panel holds the chart box and says nothing; the cause is said once', () => {
    const { container, queryByTestId } = render(
      <DataPanel
        title="Result"
        empty={{ cause: 'Nobody voted', when: () => true }}
        bodySize={{ rows: 3 }}
        body={body}
        chart={chart}
      />,
    )
    expect(queryByTestId('votes')).toBeNull()
    const held = container.querySelector<HTMLElement>('[data-slot="card-phase"]')
    expect(held?.style.height).toBe('72px')
    expect(container.textContent?.match(/Nobody voted/g) ?? []).toHaveLength(1)
  })
})

const foot = (container: HTMLElement) => slot(container, 'data-panel-footer')

describe('DataPanel footerEnterDelay', () => {
  const footer = { line: 'Everyone voted' }
  test('a ready panel enters its footer after the delay', () => {
    const { container } = render(
      <DataPanel
        title="Result"
        bodySize={{ rows: 3 }}
        body={body}
        footer={footer}
        footerEnterDelay={600}
      />,
    )
    expect(foot(container)?.className).toContain('animate-enter-item')
    expect(foot(container)?.style.animationDelay).toBe('600ms')
  })

  test('without a delay the footer is there at once', () => {
    const { container } = render(
      <DataPanel title="Result" bodySize={{ rows: 3 }} body={body} footer={footer} />,
    )
    expect(foot(container)?.className).not.toContain('animate-enter-item')
    expect(foot(container)?.style.animationDelay).toBe('')
  })

  test('a negative delay counts as absent', () => {
    const { container } = render(
      <DataPanel
        title="Result"
        bodySize={{ rows: 3 }}
        body={body}
        footer={footer}
        footerEnterDelay={-1}
      />,
    )
    expect(foot(container)?.className).not.toContain('animate-enter-item')
  })

  test('a loading panel holds the footer as it is; the clock starts when the data shows', () => {
    const { container, rerender } = render(
      <DataPanel
        title="Result"
        phase="loading"
        bodySize={{ rows: 3 }}
        body={body}
        footer={footer}
        footerEnterDelay={600}
      />,
    )
    expect(foot(container)?.className).not.toContain('animate-enter-item')
    const loadingNode = foot(container)
    rerender(
      <DataPanel
        title="Result"
        bodySize={{ rows: 3 }}
        body={body}
        footer={footer}
        footerEnterDelay={600}
      />,
    )
    expect(foot(container)?.className).toContain('animate-enter-item')
    expect(foot(container)).not.toBe(loadingNode)
  })
})
