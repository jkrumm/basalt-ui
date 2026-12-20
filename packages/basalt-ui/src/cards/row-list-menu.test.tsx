/** A row's `menu`: a submenu and ticked choices, built for the row that opens it. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { RowList } from './row-list'
import type { RowListItem, RowListProps } from './row-list'

afterEach(cleanup)

const tasks: RowListItem[] = [{ label: 'Pay rent' }, { label: 'Book flight' }]
const listOf: Record<string, string> = { 'Pay rent': 'home', 'Book flight': 'travel' }
const moved = mock()

const found = <T extends Element = HTMLElement>(selector: string): T[] => [
  ...document.querySelectorAll<T>(selector),
]

const draw = (): HTMLElement[] => {
  render(
    <RowList
      title="Tasks"
      items={tasks}
      menu={(task) => [
        {
          id: 'move',
          label: 'Move to list',
          items: ['home', 'travel'].map((list) => ({
            id: list,
            label: list,
            checked: listOf[task.label] === list,
            run: () => moved(task.label, list),
          })),
        },
        { id: 'star', label: 'Starred', checked: true, run: () => undefined },
      ]}
    />,
  )
  return found('[data-slot="row-list-row"]')
}

describe('RowList menu', () => {
  test('a row with only menu entries is a tab stop', () => {
    const rows = draw()
    expect(rows[0]?.getAttribute('tabindex')).toBe('0')
  })

  test('a menu that arrives after the first open still draws its submenu', async () => {
    const actions = [{ id: 'open', label: 'Open', run: () => undefined }]
    const list = (menu?: RowListProps['menu']) => (
      <RowList title="Tasks" items={tasks} actions={actions} menu={menu} />
    )
    const view = render(list())
    const row = found('[data-slot="row-list-row"]')[0]!
    fireEvent.contextMenu(row)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    fireEvent.keyDown(document.querySelector('[role="menu"]')!, { key: 'Escape' })
    view.rerender(
      list(() => [{ id: 'star', label: 'Starred', checked: true, run: () => undefined }]),
    )
    fireEvent.contextMenu(row)
    await waitFor(() => expect(found('[role="menuitemcheckbox"]')).toHaveLength(1))
  })

  test('a link entry with checked draws its tick', async () => {
    render(
      <RowList
        title="Tasks"
        items={tasks}
        menu={() => [
          { id: 'home', label: 'Home', href: 'https://example.com/home', checked: true },
        ]}
      />,
    )
    fireEvent.contextMenu(found('[data-slot="row-list-row"]')[0]!)
    await waitFor(() => expect(found('[role="menuitemcheckbox"]')).toHaveLength(1))
    const item = found('[role="menuitemcheckbox"]')[0]!
    expect(item.getAttribute('aria-checked')).toBe('true')
    expect(item.querySelector('svg')).not.toBeNull()
    expect(item.tagName).toBe('A')
    expect(item.getAttribute('href')).toBe('https://example.com/home')
  })

  test("a right click lists a submenu with the row's current choice ticked", async () => {
    const rows = draw()
    fireEvent.contextMenu(rows[1]!)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).not.toBeNull())
    expect(found('[role="menuitemcheckbox"]')[0]?.getAttribute('aria-checked')).toBe('true')
    const sub = found('[role="menuitem"]').find((el) => el.textContent === 'Move to list')!
    sub.focus()
    fireEvent.keyDown(sub, { key: 'ArrowRight' })
    await waitFor(() => expect(found('[role="menuitemcheckbox"]')).toHaveLength(3))
    const choice = (name: string): HTMLElement =>
      found('[role="menuitemcheckbox"]').find((el) => el.textContent === name)!
    expect(choice('travel').getAttribute('aria-checked')).toBe('true')
    expect(choice('home').getAttribute('aria-checked')).toBe('false')
    fireEvent.click(choice('home'))
    expect(moved).toHaveBeenCalledWith('Book flight', 'home')
  })
})
