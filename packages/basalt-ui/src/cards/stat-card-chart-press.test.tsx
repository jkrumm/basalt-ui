/** A StatCard with a target presses it from its chart: a click on a bar runs the handler or presses the anchor, and the chart still reads a pointer. */
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { MiniBars } from '../core/spark/mini-bars'
import { StatCard } from './stat-card'

afterEach(cleanup)

const bar = (container: HTMLElement): HTMLElement => {
  const el = container.querySelector<HTMLElement>('[data-slot="stat-chart"] [data-index="1"]')
  if (el === null) throw new Error('no bar rendered')
  return el
}

function renderCard(onClick: (event?: MouseEvent) => void): HTMLElement {
  const { container } = render(
    <StatCard
      title="Shipped"
      value={3}
      onClick={onClick}
      chart={({ height }) => (
        <MiniBars
          sentence="Shipped 3 over two days"
          points={[{ value: 1 }, { value: 2 }]}
          height={height}
          axisLabels={['Mon', 'Thu', 'Sun']}
        />
      )}
    />,
  )
  return container
}

describe('StatCard with onClick and a chart', () => {
  test('a click on a bar runs the handler once', () => {
    const onClick = mock((_event?: MouseEvent) => undefined)
    fireEvent.click(bar(renderCard(onClick)))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  test('a Cmd click on a bar reaches the handler with its modifier', () => {
    const onClick = mock((_event?: MouseEvent) => undefined)
    fireEvent.click(bar(renderCard(onClick)), { metaKey: true })
    expect(onClick.mock.calls[0]?.[0]?.metaKey).toBe(true)
  })

  test('a button drawn inside the chart keeps its own click, the card is not pressed', () => {
    const onCard = mock((_event?: MouseEvent) => undefined)
    const onChip = mock(() => undefined)
    const { container } = render(
      <StatCard
        title="Shipped"
        value={3}
        onClick={onCard}
        chart={() => (
          <button type="button" onClick={onChip}>
            chip
          </button>
        )}
      />,
    )
    fireEvent.click(container.querySelector('[data-slot="stat-chart"] button') as HTMLElement)
    expect(onChip).toHaveBeenCalledTimes(1)
    expect(onCard).not.toHaveBeenCalled()
  })

  test('a click on a bar of a link card presses its anchor', () => {
    const seen: Element[] = []
    const listen = (event: Event): void => {
      seen.push(event.target as Element)
    }
    document.addEventListener('click', listen)
    const { container } = render(
      <StatCard
        title="Shipped"
        value={3}
        href="https://example.com/shipped"
        chart={({ height }) => (
          <MiniBars sentence="Shipped 3" points={[{ value: 1 }, { value: 2 }]} height={height} />
        )}
      />,
    )
    fireEvent.click(bar(container))
    document.removeEventListener('click', listen)
    const anchor = container.querySelector('[data-slot="stat-target"]')
    expect(anchor).not.toBeNull()
    expect(seen).toContain(anchor as Element)
  })

  test('a pointer on a bar makes the chart name its active item', () => {
    const container = renderCard(mock((_event?: MouseEvent) => undefined))
    fireEvent.pointerMove(bar(container))
    expect(container.querySelector('[data-active-index]')).not.toBeNull()
  })
})
