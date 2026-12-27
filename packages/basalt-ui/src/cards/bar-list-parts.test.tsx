import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useChartFocus } from '../charts/focus'
import { BarList } from './bar-list'
import type { BarListItem } from './bar-list'

afterEach(cleanup)

const SERIES = [
  { key: 'done', label: 'Done', tone: 'good' },
  { key: 'open', label: 'Open', tone: 'warn' },
  { key: 'none', label: 'Dropped', tone: 'bad' },
] as const

const ITEMS: readonly BarListItem[] = [
  {
    label: 'alpha',
    value: 6,
    parts: { done: 4, open: 2, none: 0 },
    partDetails: { done: 'Four are closed.', open: 'Two still wait.', none: 'Nothing dropped.' },
  },
  { label: 'beta', value: 3, parts: { done: 3 } },
]

const shown = (root: ParentNode): string | undefined =>
  root.querySelector('[data-slot="bar-list-part-detail"] [data-shown]')?.textContent ?? undefined

const live = (root: ParentNode): string =>
  root.querySelector('[data-slot="bar-list-live"]')?.textContent ?? ''

const part = (root: ParentNode, key: string): Element =>
  root.querySelector(`[data-slot="bar-list-segment"][data-series="${key}"]`) as Element

const draw = () => render(<BarList title="Work" series={SERIES} items={ITEMS} />)

describe('BarList part sentences', () => {
  test('a pointer on a part shows its sentence until the pointer leaves the row', () => {
    const { container } = draw()
    expect(shown(container)).toBeUndefined()
    fireEvent.pointerEnter(part(container, 'open'))
    expect(shown(container)).toBe('Two still wait.')
    expect(live(container)).toBe('')
    fireEvent.pointerLeave(container.querySelector('[data-slot="bar-list-row"]') as Element)
    expect(shown(container)).toBeUndefined()
  })

  test('Left and Right step a focused row through its drawn parts, Escape drops it', () => {
    const { container } = draw()
    const row = container.querySelector('[data-slot="bar-list-row"]') as HTMLElement
    expect(row.getAttribute('tabindex')).toBe('0')
    fireEvent.keyDown(row, { key: 'ArrowRight' })
    expect(shown(container)).toBe('Four are closed.')
    expect(live(container)).toBe('alpha, Done 4. Four are closed.')
    fireEvent.keyDown(row, { key: 'ArrowRight' })
    fireEvent.keyDown(row, { key: 'ArrowRight' })
    // The third part draws nothing, so the steps end on the second.
    expect(shown(container)).toBe('Two still wait.')
    fireEvent.keyDown(row, { key: 'Escape' })
    expect(shown(container)).toBeUndefined()
    fireEvent.keyDown(row, { key: 'ArrowLeft' })
    expect(shown(container)).toBe('Two still wait.')
  })

  test('a row without sentences takes no tab stop and no line', () => {
    const { container } = draw()
    const [, beta] = container.querySelectorAll('[data-slot="bar-list-row"]')
    expect(beta?.getAttribute('tabindex')).toBeNull()
    expect(beta?.querySelector('[data-slot="bar-list-part-detail"]')).toBeNull()
  })

  test('a screen reader reads each sentence with its part', () => {
    const { container } = draw()
    expect(container.textContent).toContain('Done 4, Four are closed.; Open 2, Two still wait.')
  })

  test('a linked list steps rows with Up and Down and parts with Left and Right', () => {
    const DATA = [{ id: 'alpha' }, { id: 'beta' }]
    function Linked() {
      const focus = useChartFocus(DATA, { announce: (d) => d.id })
      return (
        <BarList title="Work" series={SERIES} items={ITEMS} focus={{ focus, id: (d) => d.id }} />
      )
    }
    const { container, getByRole } = render(<Linked />)
    const list = getByRole('list', { name: 'Work' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(shown(container)).toBe('Four are closed.')
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(shown(container)).toBeUndefined()
    expect(live(container)).toStartWith('beta')
  })
})
