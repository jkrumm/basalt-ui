import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { beforeAll, afterEach, describe, expect, mock, test } from 'bun:test'
import { act } from 'react'
import { RowList } from './row-list'
import { loadFlatList } from './row-list-flat.test-support'
import type { RowListItem } from './row-list'

beforeAll(loadFlatList)
afterEach(cleanup)

const Dot = (): null => null
const rows = (n: number, from = 0): RowListItem[] =>
  Array.from({ length: n }, (_, i) => ({
    key: `c${i + from}`,
    label: `Change ${i + from}`,
    detail: 'Writes the test',
    sign: { icon: Dot, label: 'building' },
    place: 'Argo',
    seat: 'Sonnet',
    value: '12 min',
    onClick: () => {},
  }))

const at = (): string | null | undefined => document.activeElement?.textContent
const press = (key: string): void => {
  fireEvent.keyDown(document.activeElement as Element, { key })
}

const targets = (root: ParentNode): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('[data-row-focus]'),
]

describe('RowList with a size', () => {
  test.each([3, 60, 600])('draws %d rows without a card, one of them in the tab order', (n) => {
    const { container } = render(<RowList size={32} items={rows(n)} />)
    expect(container.querySelectorAll('[data-slot="row-list-row"]')).toHaveLength(n)
    expect(container.querySelector('[data-slot="card"]')).toBeNull()
    expect(targets(container).filter((el) => el.tabIndex === 0)).toHaveLength(1)
  })

  test('J, K, the arrows, Home and End move the focus across groups', () => {
    const { container } = render(
      <RowList
        size={48}
        groups={[
          { label: 'Building', items: rows(2) },
          { label: 'Set aside', fold: 'closed', items: rows(2, 2) },
          { label: 'Checking', items: rows(1, 4) },
        ]}
      />,
    )
    act(() => targets(container)[0]?.focus())
    press('j')
    expect(at()).toBe('Change 1')
    press('ArrowDown')
    expect(at()).toBe('Change 4')
    press('k')
    expect(at()).toBe('Change 1')
    press('Home')
    expect(at()).toBe('Change 0')
    press('End')
    expect(at()).toBe('Change 4')
  })

  test('a group head names its count and folds its rows', () => {
    const { getByRole, queryByRole } = render(
      <RowList
        size={32}
        groups={[{ label: 'Set aside', count: 9, fold: 'closed', items: rows(2) }]}
      />,
    )
    const head = getByRole('button', { name: /Set aside/ })
    expect(head.textContent).toContain('9')
    expect(queryByRole('list')).toBeNull()
    fireEvent.click(head)
    expect(head.getAttribute('aria-expanded')).toBe('true')
    expect(getByRole('list').children).toHaveLength(2)
  })

  test('a right click and the "..." button list the row actions', async () => {
    const run = mock(() => {})
    const { container, getByRole, findByRole } = render(
      <RowList size={32} items={rows(1)} actions={[{ id: 'stop', label: 'Stop', run }]} />,
    )
    fireEvent.click(getByRole('button', { name: 'Actions for Change 0' }))
    fireEvent.click(await findByRole('menuitem', { name: 'Stop' }))
    expect(run).toHaveBeenCalledTimes(1)
    fireEvent.contextMenu(container.querySelector('[data-slot="row-list-row"]') as Element)
    await waitFor(() => expect(getByRole('menuitem', { name: 'Stop' })).toBeTruthy())
  })

  test('loading draws rows of the loaded height and empty is one line', () => {
    const loading = render(<RowList size={72} items={[]} phase="loading" bodyRows={4} />)
    const skeleton = loading.container.querySelectorAll('[data-slot="row-list-skeleton"]')
    expect(skeleton).toHaveLength(4)
    expect(skeleton[0]?.className).toContain('h-18')
    cleanup()
    const { container } = render(
      <RowList size={72} items={[]} empty={{ cause: 'Nothing is yours.' }} />,
    )
    expect(container.querySelector('[data-slot="empty-state"]')?.getAttribute('data-tier')).toBe(
      'line',
    )
    expect(container.querySelector('[data-phase="empty"]')).not.toBeNull()
  })

  test("labelLines 'all' wraps the whole name and grows the row, at every size", () => {
    const label = 'A sentence that is never cut. '.repeat(7).trim()
    for (const size of [32, 48, 72] as const) {
      const { container, unmount } = render(
        <RowList size={size} items={[{ key: 'a', label, labelLines: 'all' }]} />,
      )
      const name = container.querySelector('[data-slot="row-list-target"] > span')!
      expect(name.className).not.toMatch(/truncate|line-clamp/)
      const line = container.querySelector('[data-slot="row-list-line"]')!
      expect(line.className.split(' ')).toContain(`min-h-${size / 4}`)
      expect(line.className.split(' ')).not.toContain(`h-${size / 4}`)
      unmount()
    }
  })

  test.each([32, 48, 72] as const)(
    'a %d px row wraps a counted name and detail and grows past its size',
    (size) => {
      const detail = 'A long sentence that is read. '.repeat(7).trim()
      const { container } = render(
        <RowList
          size={size}
          items={[{ key: 'a', label: 'A', labelLines: 2, detail, detailLines: 3 }]}
        />,
      )
      const name = container.querySelector('[data-slot="row-list-target"] > span')!
      expect(name.className.split(' ')).toContain('line-clamp-2')
      const words = container.querySelector('[data-slot="row-list-detail"] > span')!
      expect(words.className.split(' ')).toContain('line-clamp-3')
      expect(words.className).not.toContain('truncate')
      expect(words.getAttribute('title')).toBe(detail)
      const line = container.querySelector('[data-slot="row-list-line"]')!
      expect(line.className.split(' ')).toContain(`min-h-${size / 4}`)
    },
  )

  test('a sign button stands where a lead or a picture would, so it is never dropped', () => {
    const close = mock(() => {})
    const signAct = { icon: Dot, label: 'Close', onPress: close }
    const { getByRole } = render(
      <RowList
        size={72}
        items={[
          { label: 'Queued', lead: '2', signAct },
          { label: 'Pictured', picture: 'shot.png', signAct },
        ]}
      />,
    )
    fireEvent.click(getByRole('button', { name: 'Close Queued' }))
    fireEvent.click(getByRole('button', { name: 'Close Pictured' }))
    expect(close).toHaveBeenCalledTimes(2)
  })

  test('a fault row is tinted and carries one button', () => {
    const back = mock(() => {})
    const { getByRole, container } = render(
      <RowList
        size={32}
        items={[
          { label: 'Argo does not answer', tone: 'bad', act: { label: 'Go back', onClick: back } },
        ]}
      />,
    )
    fireEvent.click(getByRole('button', { name: 'Go back Argo does not answer' }))
    expect(back).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[data-slot="row-list-row"]')?.className).toContain(
      'bg-bad-tint',
    )
  })
})

describe('RowList with a size, fresh rows', () => {
  test('draws a fresh label semibold and no other', () => {
    const { getByText } = render(
      <RowList size={32} items={[{ label: 'Unread', fresh: true }, { label: 'Read' }]} />,
    )
    expect(getByText('Unread').className).toContain('font-semibold')
    expect(getByText('Read').className).not.toContain('font-semibold')
  })
})
