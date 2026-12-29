/**
 * `OrderGraph` without a measured width (the server picture and the narrow list): a step per node,
 * its waits in words, the unlinked steps apart, chapters folded and opened, press and trace.
 */
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { OrderGraph } from './order-graph'
import type { OrderGraphProps } from './order-graph'

type Step = { id: string; name: string; chapter: string; waitsOn: string[] }

const STEPS: Step[] = [
  { id: 'a', name: 'Provision', chapter: 'Ground', waitsOn: [] },
  { id: 'b', name: 'Network', chapter: 'Ground', waitsOn: ['a'] },
  { id: 'c', name: 'Export', chapter: 'Cutover', waitsOn: ['b'] },
  { id: 'd', name: 'Backfill', chapter: 'Cutover', waitsOn: ['c', 'a'] },
  { id: 'e', name: 'Name it', chapter: 'Cutover', waitsOn: [] },
]

afterEach(cleanup)

const props = (over: Partial<OrderGraphProps<Step>> = {}): OrderGraphProps<Step> => ({
  label: 'Plan',
  nodes: STEPS,
  getId: (s) => s.id,
  waitsOn: (s) => s.waitsOn,
  step: (s) => ({ name: s.name, chapter: s.chapter }),
  ...over,
})

const step = (root: HTMLElement, id: string): HTMLElement =>
  root.querySelector<HTMLElement>(`[data-slot="order-step"][data-id="${id}"]`)!

describe('OrderGraph', () => {
  test('a row per step, implied waits left out, the unlinked ones apart', () => {
    const { container } = render(<OrderGraph {...props()} />)
    expect(container.querySelectorAll('[data-slot="order-step"]')).toHaveLength(5)
    expect(step(container, 'd').textContent).toContain('after Export')
    expect(step(container, 'd').textContent).not.toContain('Provision')
    expect(container.querySelector('[data-slot="order-alone"]')?.textContent).toContain('Name it')
  })

  test('a press gives the record, and pointing lights the trace', () => {
    const onPress = mock((step: Step) => step.id)
    const { container } = render(<OrderGraph {...props({ onPress })} />)
    fireEvent.click(step(container, 'c').querySelector('button')!)
    expect(onPress.mock.calls[0]?.[0].id).toBe('c')
    fireEvent.pointerEnter(step(container, 'c'))
    const lit = [...container.querySelectorAll('[data-slot="order-step"][data-lit]')]
    expect(lit.map((el) => el.getAttribute('data-id')).toSorted()).toEqual(['a', 'b', 'c', 'd'])
  })

  test('a wait with words says them, and an unknown end draws no chain', () => {
    const { container } = render(
      <OrderGraph
        {...props({
          waitsOn: (s) => (s.id === 'd' ? ['c', { id: 'a', note: '7 days later' }] : s.waitsOn),
          critical: [],
        })}
      />,
    )
    expect(step(container, 'd').textContent).toContain('Provision (7 days later)')
    expect(container.querySelector('[data-chain], [data-slot="order-hangs"]')).toBeNull()
  })

  test('an opened chapter still says a wait on a step of another', () => {
    const { container } = render(<OrderGraph {...props({ foldAbove: 3 })} />)
    fireEvent.click(
      container.querySelector('[data-id="chapter:Cutover"] [data-slot="order-target"]')!,
    )
    expect(container.querySelector('[data-slot="order-chapter"]')?.textContent).toContain(
      'after Network',
    )
  })

  test('two chapters that wait on each other write the direction no line takes', () => {
    const steps = [
      { id: 'a', name: 'A1', chapter: 'One', waitsOn: [] },
      { id: 'b', name: 'B1', chapter: 'Two', waitsOn: ['a'] },
      { id: 'c', name: 'A2', chapter: 'One', waitsOn: ['b'] },
    ]
    const { container } = render(<OrderGraph {...props({ nodes: steps, foldAbove: 1 })} />)
    expect(container.textContent).toContain('after Two')
    expect(container.textContent).toContain('after One')
  })

  test('a closed chapter says the words of a wait into one of its steps', () => {
    const { container } = render(
      <OrderGraph
        {...props({
          foldAbove: 3,
          waitsOn: (s) => (s.id === 'c' ? [{ id: 'b', note: '7 days later' }] : s.waitsOn),
        })}
      />,
    )
    expect(container.querySelector('[data-id="chapter:Cutover"]')?.textContent).toContain(
      'Network (7 days later)',
    )
  })

  test('a wait with words that closes a cycle of chapters is said once', () => {
    const steps = [
      { id: 'a', name: 'A1', chapter: 'One', waitsOn: [] },
      { id: 'b', name: 'B1', chapter: 'Two', waitsOn: ['a'] },
      { id: 'c', name: 'A2', chapter: 'One', waitsOn: ['b'] },
    ]
    const { container } = render(
      <OrderGraph
        {...props({
          nodes: steps,
          foldAbove: 1,
          critical: [],
          waitsOn: (s) => (s.id === 'b' ? [{ id: 'a', note: '7 days later' }] : s.waitsOn),
        })}
      />,
    )
    const two = container.querySelector('[data-id="chapter:Two"]')?.textContent ?? ''
    expect(two).toContain('A1 (7 days later)')
    expect(two).not.toContain('One')
  })

  test('past foldAbove a chapter is one mark that opens in place', () => {
    const { container } = render(<OrderGraph {...props({ foldAbove: 3 })} />)
    expect(container.querySelectorAll('[data-slot="order-step"]')).toHaveLength(2)
    const button = step(container, 'chapter:Cutover').querySelector('button')!
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    const opened = container.querySelector('[data-slot="order-chapter"]')!
    expect(opened.querySelectorAll('[data-slot="order-step"]')).toHaveLength(3)
  })
})
