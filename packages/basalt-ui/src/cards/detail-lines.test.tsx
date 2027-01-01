/**
 * A wrapping detail on RowList and BarList items (Issue 5088): one truncating line by default,
 * `detailLines` clamps it to n lines or lets it wrap whole.
 */
import { describe, expect, test } from 'bun:test'
import { render } from '@testing-library/react'
import { BarList } from './bar-list'
import { bodyHeight, detailClass, growsBody } from './bar-list-scroll'
import { RowList } from './row-list'

const NAMES = 'Anna, Ben, Clara, Dmitri, Elif, Farid, Greta, Hugo'

describe('the class of a second line', () => {
  test('one truncating line, n clamped lines, or all of it wrapped', () => {
    expect(detailClass(undefined)).toBe('truncate')
    expect(detailClass(3)).toBe('line-clamp-3')
    expect(detailClass('all')).toBe('wrap-break-word')
  })

  test('the body grows only while every row fits and one of them wraps', () => {
    const wrap = { detailLines: 'all' as const }
    expect(growsBody([wrap, {}], 3)).toBe(true)
    expect(growsBody([{}, {}], 3)).toBe(false)
    expect(growsBody([wrap, {}, {}, {}], 3)).toBe(false)
    expect(bodyHeight(3, 10, true)).toHaveProperty('minHeight')
    expect(bodyHeight(3, 10)).toHaveProperty('height')
  })
})

describe('RowList detail', () => {
  const detail = (container: HTMLElement): HTMLElement =>
    container.querySelector<HTMLElement>('[data-slot="row-list-detail"]')!

  test('truncates on one line without detailLines', () => {
    const { container } = render(
      <RowList title="Votes" phase="ready" lines={2} items={[{ label: '5', detail: NAMES }]} />,
    )
    expect(detail(container).className).toContain('truncate')
    expect(detail(container).hasAttribute('title')).toBe(false)
  })

  test('wraps whole with all and keeps the text in its title when clamped', () => {
    const all = render(
      <RowList
        title="Votes"
        phase="ready"
        lines={2}
        items={[{ label: '5', detail: NAMES, detailLines: 'all' }]}
      />,
    )
    expect(detail(all.container).className).not.toContain('truncate')
    expect(detail(all.container).textContent).toBe(NAMES)
    const two = render(
      <RowList
        title="Votes"
        phase="ready"
        lines={2}
        items={[{ label: '5', detail: NAMES, detailLines: 2 }]}
      />,
    )
    expect(detail(two.container).className).toContain('line-clamp-2')
    expect(detail(two.container).getAttribute('title')).toBe(NAMES)
  })
})

describe('RowList label', () => {
  test('wraps a 300-character label without changing default or hairline rows', () => {
    const question = 'What needs your attention today? '.repeat(10).slice(0, 300)
    const { container } = render(
      <RowList
        title="Needs"
        separator="hairline"
        items={[{ label: question, labelLines: 'all' }, { label: question }]}
      />,
    )
    const labels = container.querySelectorAll<HTMLElement>('[data-slot="row-list-label"]')
    expect(labels[0]!.textContent).toBe(question)
    expect(labels[0]!.className).toContain('wrap-break-word')
    expect(labels[0]!.className).not.toContain('truncate')
    expect(labels[1]!.className).toContain('truncate')
    expect(container.querySelector('[data-slot="row-list-row"]')!.className).toContain(
      'before:bg-grid',
    )
    expect(container.querySelector<HTMLElement>('[data-slot="inset"]')!.style.minHeight).not.toBe(
      '',
    )
  })

  test('clamps labels when requested and keeps long lists scrollable', () => {
    const items = Array.from({ length: 4 }, (_, i) => ({
      label: `Question ${i}`,
      labelLines: 3 as const,
    }))
    const { container } = render(<RowList title="Needs" bodyRows={3} items={items} />)
    expect(container.querySelector('[data-slot="row-list-label"]')!.className).toContain(
      'line-clamp-3',
    )
    expect(container.querySelector<HTMLElement>('[data-slot="inset"]')!.style.height).not.toBe('')
  })
})

describe('BarList detail', () => {
  test('ignores RowList label wrapping when given the same items', () => {
    const items = [{ label: NAMES, value: 8, labelLines: 'all' as const }]
    const { container } = render(<BarList title="Votes" phase="ready" items={items} />)
    const inset = container.querySelector<HTMLElement>('[data-slot="inset"]')!
    expect(inset.style.height).not.toBe('')
    expect(inset.style.minHeight).toBe('')
  })

  test('a loading list reserves the detail of the rows it is given', () => {
    const rows = [{ label: '5', value: 8, detail: NAMES, detailLines: 2 as const }]
    const { container } = render(
      <BarList title="Votes" phase="loading" items={rows} bodyRows={3} />,
    )
    const drawn = container.querySelectorAll('[data-slot="bar-list-skeleton-row"]')
    expect(drawn).toHaveLength(1)
    expect(drawn[0]!.querySelector('.line-clamp-2')!.textContent).toBe(NAMES)
    const bare = render(<BarList title="Votes" phase="loading" items={[]} bodyRows={3} />)
    expect(bare.container.querySelectorAll('[data-slot="bar-list-skeleton-row"]')).toHaveLength(3)
  })

  test('draws no line without a detail and a wrapping one with it', () => {
    const none = render(<BarList title="Votes" phase="ready" items={[{ label: '5', value: 8 }]} />)
    expect(none.container.querySelector('[data-slot="bar-list-detail"]')).toBeNull()
    const some = render(
      <BarList
        title="Votes"
        phase="ready"
        items={[{ label: '5', value: 8, detail: NAMES, detailLines: 'all' }]}
      />,
    )
    const line = some.container.querySelector('[data-slot="bar-list-detail"]')!
    expect(line.textContent).toBe(NAMES)
    expect(line.className).not.toContain('truncate')
  })
})
