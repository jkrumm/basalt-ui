import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { MiniBars } from '../../core/spark/mini-bars'

afterEach(cleanup)

const style = (el: ParentNode, slot: string): string[] =>
  [...el.querySelectorAll(`[data-slot="${slot}"]`)].map((s) => s.getAttribute('style') ?? '')

describe('MiniBars stacked', () => {
  test('the stack sits on the value, on the scale max sets', () => {
    const { container } = render(
      <MiniBars points={[{ value: 4, stack: 2 }]} max={8} sentence="S" height={40} />,
    )
    expect(style(container, 'spark-bar')[0]).toContain('top: 50%')
    expect(style(container, 'spark-bar')[0]).toContain('height: 50%')
    expect(style(container, 'spark-stack')[0]).toContain('top: 25%')
    expect(style(container, 'spark-stack')[0]).toContain('height: 25%')
  })

  test('past max the stack gives way under the caret and no item is lit at rest', () => {
    const { container } = render(
      <MiniBars
        points={[
          { value: 3, stack: 3 },
          { value: 1, stack: 0 },
        ]}
        max={4}
        sentence="S"
        height={40}
      />,
    )
    expect(style(container, 'spark-bar')[0]).toContain('height: 75%')
    expect(style(container, 'spark-stack')).toHaveLength(1)
    expect(style(container, 'spark-stack')[0]).toContain('height: 25%')
    expect(container.querySelectorAll('[data-slot="spark-caret"]')).toHaveLength(1)
    expect(container.querySelector('[data-lit]')).toBeNull()
  })

  test('a walk reads both parts', () => {
    render(
      <MiniBars
        points={[{ value: 5, stack: 2, label: 'Mon' }]}
        axisLabels={['a', 'b', 'c']}
        sentence="Week"
        height={40}
      />,
    )
    const strip = screen.getByRole('group')
    fireEvent.focus(strip)
    expect(strip.querySelector('[data-slot="chart-readout"]')?.textContent).toBe('5 + 2 · Mon')
  })

  test('capsules take max and ignore stack', () => {
    const { container } = render(
      <MiniBars
        form="capsules"
        points={[{ value: 2, stack: 9 }]}
        max={8}
        sentence="S"
        height={40}
      />,
    )
    expect(style(container, 'spark-bar')[0]).toContain('height: 25%')
    expect(style(container, 'spark-stack')).toHaveLength(0)
  })
})
