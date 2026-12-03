import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import type { ReactElement } from 'react'
import { MiniBars } from '../../core/spark/mini-bars'

afterEach(cleanup)

const dom = (node: ReactElement): HTMLElement => {
  const el = document.createElement('div')
  el.innerHTML = renderToString(node)
  return el
}
const bars = (el: ParentNode): HTMLElement[] => [
  ...el.querySelectorAll<HTMLElement>('[data-slot="spark-bar"]'),
]
const lit = (el: ParentNode): number[] =>
  [...el.querySelectorAll('[data-index]')]
    .filter((s) => s.querySelector('[data-lit]') !== null)
    .map((s) => Number(s.getAttribute('data-index')))

describe('MiniBars', () => {
  test('one lit bar, the last by default; the rest are dim ink', () => {
    const el = dom(<MiniBars points={[1, 2, 3, 4]} sentence="S" height={40} />)
    expect(lit(el)).toEqual([3])
    const dim = bars(el).filter((b) => !b.hasAttribute('data-lit'))
    expect(dim).toHaveLength(3)
    for (const b of dim) expect(b.className).toContain('bg-foreground/34 dark:bg-foreground/38')
    expect(
      bars(el)
        .find((b) => b.hasAttribute('data-lit'))
        ?.getAttribute('style'),
    ).toContain('var(--basalt-spark-now, var(--color-foreground))')
  })

  test('a highlight index lights that bar; an index out of range lights none', () => {
    expect(
      lit(dom(<MiniBars points={[1, 2, 3]} sentence="S" height={40} highlight={0} />)),
    ).toEqual([0])
    expect(
      lit(dom(<MiniBars points={[1, 2, 3]} sentence="S" height={40} highlight={9} />)),
    ).toEqual([])
  })

  test('past the cap a highlight lights the bar that holds its item, which pooling keeps', () => {
    // Item 101 is the smallest of its run and shares it with an exception.
    const points = Array.from({ length: 200 }, (_, i) =>
      i === 102 ? { value: 500, tone: 'bad' as const } : { value: i === 101 ? 1 : 200 - i },
    )
    for (const highlight of [101, 199]) {
      const el = dom(
        <MiniBars
          points={points}
          sentence="S"
          height={40}
          highlight={highlight}
          format={(v) => `v${v}`}
        />,
      )
      expect(bars(el)).toHaveLength(120)
      expect(lit(el)).toHaveLength(1)
    }
    render(<MiniBars points={points} sentence="S" height={40} highlight={101} />)
    const strip = screen.getByRole('img', { name: 'S' })
    const bar = strip.querySelector('[data-lit]') as HTMLElement
    // The lit bar draws item 101's own value (1 of a peak of 200), not its run's largest.
    expect(Number.parseFloat(bar.style.height)).toBeLessThan(1)
  })

  test('bars rise from a zero baseline and a gap draws no bar', () => {
    const el = dom(<MiniBars points={[5, null, 10]} sentence="S" height={40} />)
    expect(bars(el)).toHaveLength(2)
    const heights = bars(el).map((b) => Number.parseFloat(b.style.height))
    expect(heights).toEqual([50, 100])
    expect(bars(el)[1]?.style.top).toBe('0%')
  })

  test('a counted zero draws a 2 px baseline mark in a firmer ink, and an all-zero strip draws them', () => {
    const el = dom(<MiniBars points={[0, 4]} sentence="S" height={40} />)
    const [zero, four] = bars(el)
    expect(bars(el)).toHaveLength(2)
    expect(zero?.className).toContain('h-0.5')
    expect(zero?.className).toContain('bg-foreground/60')
    expect(zero?.className).not.toContain('bg-foreground/34')
    expect(zero?.style.height).toBe('')
    expect(Number.parseFloat(four?.style.height ?? '')).toBe(100)
    const flat = dom(<MiniBars points={[0, 0, 0]} sentence="S" height={40} />)
    expect(bars(flat)).toHaveLength(3)
    for (const b of bars(flat)) expect(b.className).toContain('h-0.5')
  })

  test('a zero on the top edge stays inside the strip; one on the baseline is lifted onto it', () => {
    const [topZero] = bars(dom(<MiniBars points={[0, -4]} sentence="S" height={40} />))
    expect(topZero?.getAttribute('style')).toContain('max(0px, calc(0% - 2px))')
    const [, baseZero] = bars(dom(<MiniBars points={[4, 0]} sentence="S" height={40} />))
    expect(baseZero?.getAttribute('style')).toContain('max(0px, calc(100% - 2px))')
  })

  test('a pooled strip shrinks its gap to the box: the gap is capped by the room 120 one-pixel items leave', () => {
    const el = dom(
      <MiniBars points={Array.from({ length: 168 }, (_, i) => i)} sentence="S" height={40} />,
    )
    const style = el.querySelector('[data-index]')?.parentElement?.getAttribute('style')
    expect(style).toContain('100% - 120px')
  })

  test('the data end is rounded: the top of a bar above zero, the bottom of one below', () => {
    const el = dom(<MiniBars points={[4, -4]} sentence="S" height={40} />)
    const [up, down] = bars(el)
    expect(up?.className).toContain('rounded-t-[3px]')
    expect(down?.className).toContain('rounded-b-[3px]')
  })

  test('a bar is at most 24 px wide with a 3 px gap', () => {
    const el = dom(<MiniBars points={[1, 2, 3]} sentence="S" height={40} />)
    const column = el.querySelector('[data-index]')
    expect(column?.className).toContain('max-w-6')
    expect(el.querySelector('[data-index]')?.parentElement?.getAttribute('style')).toContain(
      'var(--basalt-space) * 0.75',
    )
  })

  test('without axisLabels it is an image with no tab stop; with them keys move the lit bar', () => {
    const { unmount } = render(<MiniBars points={[1, 2, 3]} sentence="Shipped" height={40} />)
    expect(screen.getByRole('img', { name: 'Shipped' }).getAttribute('tabindex')).toBe('-1')
    unmount()
    const view = render(
      <MiniBars points={[1, 2, 3]} sentence="Shipped" height={72} axisLabels={['a', 'b', 'c']} />,
    )
    const host = screen.getByRole('group', { name: 'Shipped' })
    expect(host.getAttribute('aria-roledescription')).toBe('chart')
    expect(lit(view.container)).toEqual([2])
    fireEvent.keyDown(host, { key: 'Home' })
    expect(lit(view.container)).toEqual([0])
    expect(view.container.querySelector('[data-slot="spark-live"]')?.textContent).toBe('#1: 1')
    fireEvent.keyDown(host, { key: 'End' })
    expect(lit(view.container)).toEqual([2])
  })

  test('a bar above the cap is held at the top under a caret', () => {
    const el = dom(<MiniBars points={[1, 2, 40]} sentence="S" height={40} cap={4} />)
    expect(el.querySelectorAll('[data-slot="spark-caret"]')).toHaveLength(1)
    expect(el.querySelector('[data-index="2"] [data-slot="spark-caret"]')).not.toBeNull()
    expect(el.textContent).toContain('max 40')
  })

  test('long series pool to the bar cap', () => {
    const el = dom(
      <MiniBars points={Array.from({ length: 1000 }, (_, i) => i)} sentence="S" height={40} />,
    )
    expect(bars(el).length).toBeLessThanOrEqual(120)
  })
})
