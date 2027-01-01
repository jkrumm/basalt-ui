import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { beforeAll, afterEach, describe, expect, mock, test } from 'bun:test'
import { act } from 'react'
import type { MouseEvent } from 'react'
import { RowList } from './row-list'
import { loadFlatList } from './row-list-flat.test-support'

beforeAll(loadFlatList)
afterEach(cleanup)

const Dot = (): null => null
/** A picture happy-dom does not report as failed by itself. */
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACwAAAAAAQABAAACAkQBADs='

describe('the flat RowList slots', () => {
  test('below stands in the row, keeps the row mounted and leaves J and K alone', () => {
    const answer = mock(() => {})
    const items = (open: boolean) => [
      {
        label: 'Ship it?',
        act: { label: 'Reply', onClick: () => {} },
        below: open && (
          <>
            <button type="button" onClick={answer}>
              Yes
            </button>
            <input aria-label="Your words" />
          </>
        ),
      },
      { label: 'Next', onClick: () => {} },
    ]
    const { container, getByRole, rerender } = render(<RowList size={32} items={items(false)} />)
    expect(container.querySelector('[data-slot="row-list-below"]')).toBeNull()
    const reply = getByRole('button', { name: 'Reply Ship it?' })
    rerender(<RowList size={32} items={items(true)} />)
    expect(getByRole('button', { name: 'Reply Ship it?' })).toBe(reply)
    const below = container.querySelector('[data-slot="row-list-below"]')
    expect(below?.closest('[data-slot="row-list-row"]')).not.toBeNull()
    fireEvent.click(getByRole('button', { name: 'Yes' }))
    expect(answer).toHaveBeenCalledTimes(1)
    const input = getByRole('textbox', { name: 'Your words' })
    act(() => input.focus())
    fireEvent.keyDown(input, { key: 'j' })
    expect(document.activeElement).toBe(input)
  })

  test('a lead text takes the place of the sign, in one column', () => {
    const { container } = render(
      <RowList
        size={32}
        items={[
          { label: 'First', lead: '1' },
          { label: 'Waits', sign: { icon: Dot, label: 'stuck' } },
        ]}
      />,
    )
    expect(container.querySelector('[data-slot="row-list-lead"]')?.textContent).toBe('1')
    expect(container.querySelector('[data-slot="row-list-sign"]')?.className).toContain('w-7')
  })

  test('a picture that fails says so and asks again', () => {
    const { container, getByRole } = render(
      <RowList size={72} items={[{ label: 'Mail', picture: PIXEL }]} />,
    )
    fireEvent.error(container.querySelector('img') as Element)
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('Mail: Not loaded')
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(container.querySelector('img')?.getAttribute('src')).toBe(PIXEL)
  })

  test('two acts, the words before them and a disabled one', () => {
    const undo = mock(() => {})
    const { container, getByRole } = render(
      <RowList
        size={32}
        items={[
          {
            label: 'Queued',
            actNote: 'behind 1 landing',
            act: { label: 'Undo', onClick: undo, disabled: true },
            secondAct: { label: 'Look', href: 'https://example.com/look' },
          },
        ]}
      />,
    )
    expect(container.querySelector('[data-slot="row-list-act-note"]')?.textContent).toBe(
      'behind 1 landing',
    )
    fireEvent.click(getByRole('button', { name: 'Undo Queued' }))
    expect(undo).not.toHaveBeenCalled()
    expect(container.querySelector('a[href="https://example.com/look"]')?.textContent).toBe('Look')
  })

  test.each(['href', 'button'] as const)(
    'a value with a valueTooltip opens its %s row with the keys held',
    (kind) => {
      const open = mock((event: MouseEvent<HTMLElement>) => {
        event.preventDefault()
        return event.metaKey
      })
      const { container } = render(
        <RowList
          size={32}
          items={[
            {
              label: 'Bank feed',
              value: '23 h ago',
              valueTooltip: 'Tuesday 09:12',
              ...(kind === 'href' && { href: '#bank' as const }),
              onClick: open,
            },
          ]}
        />,
      )
      const value = container.querySelector('[data-slot="row-list-value-text"]') as HTMLElement
      expect(value.textContent).toBe('23 h ago, Tuesday 09:12')
      expect(value.closest('a')?.getAttribute('href')).toBe(kind === 'href' ? '#bank' : undefined)
      fireEvent.click(value, { metaKey: true })
      expect(open.mock.results.map((result) => result.value)).toEqual([true])
    },
  )

  test.each([32, undefined] as const)(
    'a link row hands its click to onClick, which can keep the page (size %s)',
    (size) => {
      const open = mock((event: MouseEvent<HTMLElement>) => event.preventDefault())
      const items = [{ label: 'Change', href: '#change' as const, onClick: open }]
      const { getByRole } = render(
        size === undefined ? (
          <RowList title="Changes" items={items} />
        ) : (
          <RowList size={size} items={items} />
        ),
      )
      const link = getByRole('link', { name: 'Change' })
      expect(link.getAttribute('href')).toBe('#change')
      expect(fireEvent.click(link)).toBe(false)
      expect(open).toHaveBeenCalledTimes(1)
    },
  )

  test('label names a list with no heading, and the groups as a whole', () => {
    const { getByRole, rerender } = render(
      <RowList size={32} label="Its way" items={[{ label: 'Built' }]} />,
    )
    expect(getByRole('list', { name: 'Its way' })).toBeTruthy()
    rerender(
      <RowList
        size={32}
        label="Its way"
        groups={[{ label: 'Done', items: [{ label: 'Built' }] }]}
      />,
    )
    expect(getByRole('group', { name: 'Its way' })).toBeTruthy()
    expect(getByRole('list', { name: 'Done' })).toBeTruthy()
  })

  test('data attributes are on the row, and a right click on it still opens the menu', async () => {
    const { container, findByRole } = render(
      <RowList
        size={32}
        actions={[{ id: 'stop', label: 'Stop', run: () => {} }]}
        items={[{ label: 'Change', data: { 'data-testid': 'queue-row', 'data-peek': 'off' } }]}
      />,
    )
    const row = container.querySelector('[data-testid="queue-row"]') as Element
    expect(row.getAttribute('data-slot')).toBe('row-list-row')
    expect(row.getAttribute('data-peek')).toBe('off')
    fireEvent.contextMenu(row)
    await waitFor(async () => expect(await findByRole('menuitem', { name: 'Stop' })).toBeTruthy())
  })
})
