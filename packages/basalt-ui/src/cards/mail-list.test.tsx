import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { BulkBar } from '../table/parts/bulk-bar'
import { MailList } from './mail-list'
import type { MailItem, MailListProps } from './mail-list'
import { VirtualList } from '../ui/virtual-list'

// happy-dom measures every box as 0, which the window reads as "nothing visible".
// virtual-core reads offsetHeight up to 3.19.5 and clientHeight from 3.19.6 on.
const sizeProps = ['offsetHeight', 'clientHeight'] as const
const originals = sizeProps.map(
  (p) => [p, Object.getOwnPropertyDescriptor(HTMLElement.prototype, p)] as const,
)
beforeEach(() => {
  for (const p of sizeProps) {
    Object.defineProperty(HTMLElement.prototype, p, {
      configurable: true,
      get(this: HTMLElement) {
        return this.dataset['slot'] === 'virtual-list' ? 800 : 0
      },
    })
  }
})
afterEach(() => {
  cleanup()
  for (const [p, original] of originals) {
    if (original) Object.defineProperty(HTMLElement.prototype, p, original)
    else Reflect.deleteProperty(HTMLElement.prototype, p)
  }
})

const NOW = Date.UTC(2026, 10, 23, 9, 0)
const HOUR = 3_600_000
const DAY = 24 * HOUR

const ITEMS: MailItem[] = [
  {
    id: 'm1',
    from: { name: 'Lena Brandt', org: { name: 'Nordwerk' } },
    subject: 'PO-1042 confirmed',
    snippet: 'We confirm the order for 400 bearings.',
    at: NOW - HOUR,
    unread: true,
    starred: true,
    count: 3,
    entity: { label: 'PO-1042' },
  },
  {
    id: 'm2',
    from: { name: 'Karim Haddad' },
    subject: 'Revised lead time',
    snippet: 'The seals ship a week later.',
    at: NOW - DAY - HOUR,
    attachments: true,
  },
  {
    id: 'm3',
    from: { name: 'Ines Vogel' },
    subject: 'Invoice 7781',
    snippet: 'Attached the invoice.',
    at: NOW - 40 * DAY,
  },
]

function Harness(props: Partial<MailListProps>): ReactElement {
  const [selected, setSelected] = useState<readonly string[]>([])
  return (
    <MailList
      label="Inbox"
      items={ITEMS}
      now={NOW}
      onActiveChange={() => undefined}
      selected={selected}
      onSelectedChange={setSelected}
      virtual={VirtualList}
      bulk={
        <BulkBar
          count={selected.length}
          onClear={() => setSelected([])}
          actions={[{ id: 'archive', label: 'Archive', run: () => undefined }]}
        />
      }
      {...props}
    />
  )
}

describe('MailList', () => {
  test('the one-line cuts of a row are marked, so shot detect does not read them as cut text', () => {
    const { container } = render(<Harness />)
    const cuts = container.querySelectorAll('[data-shot-cut="a row holds one line"]')
    expect(cuts.length).toBe(ITEMS.length * 3)
  })

  test('heads runs by period and keeps the caller order', () => {
    const { container } = render(<Harness />)
    const headers = [...container.querySelectorAll('[data-slot="mail-list-header"]')].map(
      (h) => h.textContent,
    )
    expect(headers).toEqual(['Today· 1', 'Yesterday· 1', 'October· 1'])
    const rows = [...container.querySelectorAll('[data-slot="mail-row"]')].map((r) =>
      r.querySelector('[data-mail-open]')?.getAttribute('data-mail-open'),
    )
    expect(rows).toEqual(['m1', 'm2', 'm3'])
  })

  test('an unread row carries the dot and names itself unread', () => {
    const { container } = render(<Harness />)
    const first = container.querySelector('[data-slot="mail-row"]')
    expect(first?.hasAttribute('data-unread')).toBe(true)
    expect(first?.querySelector('[data-slot="mail-unread"]')).not.toBeNull()
    expect(
      screen.getByRole('button', { name: 'Unread, Lena Brandt, PO-1042 confirmed' }),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Karim Haddad, Revised lead time' })).toBeTruthy()
  })

  test('a sender label is printed and named, the face stays the name', () => {
    const at = NOW - HOUR
    const items: MailItem[] = [
      { id: 'a', from: { name: 'Vera Lind' }, subject: 'Ladders', snippet: 'Hi', at },
      {
        id: 'b',
        from: { name: 'Vera Lind', label: 'To Vera Lind' },
        subject: 'Sent',
        snippet: 'Hi',
        at,
      },
    ]
    const { container } = render(<Harness items={items} />)
    const [plain, labelled] = [...container.querySelectorAll('[data-slot="mail-row"]')]
    const face = (row: Element | undefined) => row?.querySelector('[data-slot="avatar"]')
    expect(screen.getByRole('button', { name: 'To Vera Lind, Sent' })).toBeTruthy()
    expect(labelled?.querySelector('[data-slot="mail-sender"]')?.textContent).toBe('To Vera Lind')
    expect(face(labelled)?.textContent).toBe('VL')
    expect(face(labelled)?.outerHTML).toBe(face(plain)?.outerHTML as string)
  })

  test('strong sets the heavier weight with no dot and no unread name', () => {
    const items = ITEMS.map((i) => (i.id === 'm2' ? { ...i, strong: true } : i))
    render(<Harness items={items} />)
    const strong = screen
      .getByRole('button', { name: 'Karim Haddad, Revised lead time' })
      .closest('[data-slot="mail-row"]')
    expect(strong?.hasAttribute('data-unread')).toBe(false)
    expect(strong?.querySelector('[data-slot="mail-unread"]')).toBeNull()
    expect(strong?.querySelector('[data-slot="mail-sender"]')?.className).toContain('font-medium')
    expect(strong?.querySelector('[data-slot="mail-subject"]')?.className).toContain('font-medium')
    const plain = screen
      .getByRole('button', { name: 'Ines Vogel, Invoice 7781' })
      .closest('[data-slot="mail-row"]')
    expect(plain?.querySelector('[data-slot="mail-subject"]')?.className).toContain(
      'text-foreground/80',
    )
  })

  test('opens a row on click and marks the open one current', () => {
    const onActive = mock((id: string) => id)
    render(<Harness onActiveChange={onActive} active="m2" />)
    fireEvent.click(screen.getByRole('button', { name: 'Unread, Lena Brandt, PO-1042 confirmed' }))
    expect(onActive).toHaveBeenCalledWith('m1')
    expect(
      screen
        .getByRole('button', { name: 'Karim Haddad, Revised lead time' })
        .getAttribute('aria-current'),
    ).toBe('true')
  })

  test('selection marks the list as selecting and shows the bulk bar inside it', () => {
    const { container } = render(<Harness />)
    expect(container.querySelector('[data-slot="mail-list-bulk"]')).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Revised lead time' }))
    const list = container.querySelector('[data-slot="mail-list"]')
    expect(list?.hasAttribute('data-selecting')).toBe(true)
    const bar = container.querySelector('[data-slot="mail-list-bulk"] [role="toolbar"]')
    expect(bar?.textContent).toContain('1 selected')
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(list?.hasAttribute('data-selecting')).toBe(false)
  })

  test('x toggles the focused row, arrows move focus between rows', () => {
    render(<Harness />)
    const first = screen.getByRole('button', { name: 'Unread, Lena Brandt, PO-1042 confirmed' })
    first.focus()
    fireEvent.keyDown(first, { key: 'x' })
    expect(
      (
        screen.getByRole('checkbox', { name: 'Select PO-1042 confirmed' }) as HTMLElement
      ).getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Karim Haddad, Revised lead time' }),
    )
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' })
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Ines Vogel, Invoice 7781' }),
    )
  })

  test('the star is a toggle button when onStar is given', () => {
    const onStar = mock((item: MailItem, on: boolean) => [item.id, on])
    render(<Harness onStar={onStar} />)
    const star = screen.getAllByRole('button', { name: 'Remove star' })[0] as HTMLElement
    expect(star.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(star)
    expect(onStar.mock.calls[0]?.[1]).toBe(false)
  })

  test('an empty mailbox says so', () => {
    render(<Harness items={[]} />)
    expect(screen.getByText('No mail here')).toBeTruthy()
  })

  test('without onSelectedChange the list has no checkbox, no x and no bulk bar', () => {
    const { container } = render(
      <MailList
        label="Inbox"
        items={ITEMS}
        now={NOW}
        onActiveChange={() => undefined}
        selected={['m1']}
        bulk={<button type="button">Archive</button>}
        virtual={VirtualList}
      />,
    )
    expect(container.querySelector('[data-slot="checkbox"]')).toBeNull()
    expect(container.querySelector('[data-slot="mail-list-bulk"]')).toBeNull()
    const first = screen.getByRole('button', { name: 'Unread, Lena Brandt, PO-1042 confirmed' })
    expect(fireEvent.keyDown(first, { key: 'x' })).toBe(true)
    expect(container.querySelector('[data-slot="mail-list"]')?.hasAttribute('data-selecting')).toBe(
      false,
    )
    expect(container.querySelector('[data-slot="checkbox"]')).toBeNull()
  })

  test('the unread mark carries the caller word in the row name', () => {
    render(<Harness unreadLabel="Needs you" />)
    expect(
      screen.getByRole('button', { name: 'Needs you, Lena Brandt, PO-1042 confirmed' }),
    ).toBeTruthy()
  })
})

const Dot = (): ReactElement => <svg aria-hidden="true" />

describe('MailList paging, groups, ranges and swipes', () => {
  const checked = (): string[] =>
    screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-checked') ?? '')

  test('groupOf replaces the period headers with the caller groups', () => {
    const { container } = render(
      <Harness
        groupOf={(item) =>
          item.id === 'm3' ? { id: 'b', label: 'Old' } : { id: 'a', label: 'Recent' }
        }
      />,
    )
    const headers = [...container.querySelectorAll('[data-slot="mail-list-header"]')].map(
      (h) => h.textContent,
    )
    expect(headers).toEqual(['Recent· 2', 'Old· 1'])
  })

  test('hasMore draws a skeleton row and asks for the next page once per page', () => {
    const onLoadMore = mock(() => undefined)
    const { container, rerender } = render(<Harness hasMore onLoadMore={onLoadMore} />)
    expect(container.querySelector('[data-slot="mail-more"]')).not.toBeNull()
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    rerender(<Harness hasMore onLoadMore={onLoadMore} />)
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    rerender(
      <Harness hasMore onLoadMore={onLoadMore} items={[...ITEMS, { ...ITEMS[2]!, id: 'm4' }]} />,
    )
    expect(onLoadMore).toHaveBeenCalledTimes(2)
    rerender(<Harness hasMore={false} items={ITEMS} />)
    expect(container.querySelector('[data-slot="mail-more"]')).toBeNull()
  })

  test('compact is one 40 px line, regular is the default', () => {
    const { container, rerender } = render(<Harness density="compact" />)
    const row = container.querySelector('[data-slot="mail-row"]') as HTMLElement
    expect(row.getAttribute('data-density')).toBe('compact')
    expect(row.className).toContain('h-10')
    expect(row.querySelector('[data-slot="mail-subject"]')).not.toBeNull()
    rerender(<Harness />)
    expect((container.querySelector('[data-slot="mail-row"]') as HTMLElement).className).toContain(
      'h-28',
    )
  })

  test('shift-click selects the range from the last toggled row', () => {
    render(<Harness />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select PO-1042 confirmed' }))
    expect(checked()).toEqual(['true', 'false', 'false'])
    fireEvent.click(screen.getByRole('button', { name: 'Ines Vogel, Invoice 7781' }), {
      shiftKey: true,
    })
    expect(checked()).toEqual(['true', 'true', 'true'])
  })

  test('Shift+Arrow extends the selection from the focused row', () => {
    render(<Harness />)
    const first = screen.getByRole('button', { name: 'Unread, Lena Brandt, PO-1042 confirmed' })
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowDown', shiftKey: true })
    expect(checked()).toEqual(['true', 'true', 'false'])
  })

  test('j and k move like the arrows, and not with a modifier', () => {
    render(<Harness />)
    const first = screen.getByRole('button', { name: 'Unread, Lena Brandt, PO-1042 confirmed' })
    first.focus()
    fireEvent.keyDown(first, { key: 'j', ctrlKey: true })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'j' })
    const second = screen.getByRole('button', { name: 'Karim Haddad, Revised lead time' })
    expect(document.activeElement).toBe(second)
    fireEvent.keyDown(second, { key: 'k' })
    expect(document.activeElement).toBe(first)
  })

  test('a key reveals its row once: more mail leaves a scrolled list where it is', async () => {
    // virtual-core clamps a scroll to scrollHeight - clientHeight, which happy-dom reports as 0.
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight')
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      get: () => 10_000,
    })
    try {
      const many = Array.from({ length: 60 }, (_, i) => ({ ...ITEMS[1]!, id: `k${i}` }))
      const { container, rerender } = render(<Harness items={many} />)
      const scroller = container.querySelector('[data-slot="virtual-list"]') as HTMLElement
      const first = container.querySelector('[data-mail-open="k0"]') as HTMLElement
      first.focus()
      await act(async () => {
        fireEvent.keyDown(first, { key: 'End' })
      })
      expect(scroller.scrollTop).toBeGreaterThan(0)
      // A browser reports the window's own scroll; it settles over a few frames, then the reader scrolls.
      await act(async () => {
        fireEvent.scroll(scroller)
        await Bun.sleep(100)
      })
      await act(async () => {
        scroller.scrollTop = 160
        fireEvent.scroll(scroller)
      })
      await act(async () => rerender(<Harness items={[...many, { ...ITEMS[1]!, id: 'k60' }]} />))
      expect(scroller.scrollTop).toBe(160)
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', original)
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight')
    }
  })

  test('another list of the same length is asked for its next page', () => {
    const onLoadMore = mock(() => undefined)
    const { rerender } = render(<Harness hasMore onLoadMore={onLoadMore} />)
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    const other = ITEMS.map((item) => ({ ...item, id: `other-${item.id}` }))
    rerender(<Harness hasMore onLoadMore={onLoadMore} items={other} />)
    expect(onLoadMore).toHaveBeenCalledTimes(2)
  })

  describe('swipe', () => {
    const swipeOnce = (to: number, confirm = false): ReturnType<typeof mock> => {
      const run = mock(() => undefined)
      const { container } = render(
        <Harness
          actions={[
            {
              id: 'archive',
              label: 'Archive',
              icon: Dot,
              run,
              ...(confirm && { confirm: { title: 'Archive this mail?' } }),
            },
          ]}
          swipe={{ start: 'archive' }}
        />,
      )
      const row = container.querySelector('[data-slot="mail-row"]') as HTMLElement
      row.getBoundingClientRect = () => ({ width: 300 }) as DOMRect
      fireEvent.touchStart(row, { touches: [{ clientX: 0, clientY: 0 }] })
      fireEvent.touchMove(row, { touches: [{ clientX: to, clientY: 2 }] })
      fireEvent.touchEnd(row)
      return run
    }

    const both = [
      { id: 'done', label: 'Done', icon: Dot, run: () => undefined },
      { id: 'snooze', label: 'Snooze', icon: Dot, run: () => undefined },
    ]
    const underlay = '[data-slot="mail-swipe-underlay"]'

    test('a resting row has no underlay', () => {
      const { container } = render(
        <Harness actions={both} swipe={{ start: 'done', end: 'snooze' }} />,
      )
      expect(container.querySelector(underlay)).toBeNull()
    })

    test('the underlay follows the drag, in the tone of its side', () => {
      const { container } = render(
        <Harness
          actions={both}
          swipe={{ start: { action: 'done', tone: 'good' }, end: 'snooze' }}
        />,
      )
      const row = container.querySelector('[data-slot="mail-row"]') as HTMLElement
      row.getBoundingClientRect = () => ({ width: 300 }) as DOMRect
      fireEvent.touchStart(row, { touches: [{ clientX: 0, clientY: 0 }] })
      fireEvent.touchMove(row, { touches: [{ clientX: 60, clientY: 2 }] })
      const drawn = container.querySelector(underlay)
      expect(drawn?.textContent).toBe('Done')
      expect(drawn?.className).toContain('bg-good-tint')
      fireEvent.touchMove(row, { touches: [{ clientX: -60, clientY: 2 }] })
      expect(container.querySelector(underlay)?.textContent).toBe('Snooze')
      expect(container.querySelector(underlay)?.getAttribute('data-tone')).toBeNull()
      fireEvent.touchCancel(row)
      expect(container.querySelector(underlay)).toBeNull()
    })

    test('fires past 40 % of the width', () => {
      const run = swipeOnce(150)
      expect(run).toHaveBeenCalledTimes(1)
      expect((run.mock.calls[0] as unknown as [MailItem])[0].id).toBe('m1')
    })

    test('an action with confirm asks first', async () => {
      const run = swipeOnce(150, true)
      expect(run).not.toHaveBeenCalled()
      const dialog = await screen.findByRole('alertdialog')
      expect(dialog.textContent).toContain('Archive this mail?')
      expect(dialog.closest('[data-slot="mail-row"]')).toBeNull()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }))
      expect(run).toHaveBeenCalledTimes(1)
    })

    test('does not fire short of it, or toward a side with no action', () => {
      expect(swipeOnce(90)).not.toHaveBeenCalled()
      expect(swipeOnce(-200)).not.toHaveBeenCalled()
    })
  })
})
