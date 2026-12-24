import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { BulkBar } from '../table/parts/bulk-bar'
import { MailList } from './mail-list'
import type { MailItem, MailListProps } from './mail-list'
import { MailThread } from './mail-thread'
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

  describe('swipe', () => {
    const swipeOnce = (to: number): ReturnType<typeof mock> => {
      const run = mock(() => undefined)
      const { container } = render(
        <Harness
          actions={[{ id: 'archive', label: 'Archive', icon: Dot, run }]}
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

    test('fires past 40 % of the width', () => {
      const run = swipeOnce(150)
      expect(run).toHaveBeenCalledTimes(1)
      expect((run.mock.calls[0] as unknown as [MailItem])[0].id).toBe('m1')
    })

    test('does not fire short of it, or toward a side with no action', () => {
      expect(swipeOnce(90)).not.toHaveBeenCalled()
      expect(swipeOnce(-200)).not.toHaveBeenCalled()
    })
  })
})

describe('BulkBar list form', () => {
  test('renders nothing at 0 and the count and actions otherwise', () => {
    const onClick = mock(() => undefined)
    const { container, rerender } = render(
      <BulkBar
        count={0}
        onClear={() => undefined}
        actions={[{ id: 'a', label: 'Archive', run: onClick }]}
      />,
    )
    expect(container.firstChild).toBeNull()
    rerender(
      <BulkBar
        count={2}
        onClear={() => undefined}
        actions={[{ id: 'a', label: 'Archive', run: onClick }]}
      />,
    )
    expect(screen.getByRole('toolbar', { name: 'Bulk actions' }).textContent).toContain(
      '2 selected',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Archive' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('MailThread', () => {
  const MESSAGES = [
    { id: 'a', from: { name: 'Lena Brandt' }, at: NOW - 2 * DAY, body: 'Can you confirm PO-1042?' },
    { id: 'b', from: { name: 'Mara Okafor' }, at: NOW - DAY, body: 'Confirmed on our side.' },
    {
      id: 'c',
      from: { name: 'Lena Brandt', address: 'lena@nordwerk.example' },
      at: NOW - HOUR,
      body: 'Shipping Friday.\nInvoice attached.',
      attachments: [{ name: 'invoice-7781.pdf', kind: 'PDF', size: 421_888, href: '/files/7781' }],
    },
  ]

  test('opens the latest message, one at a time', () => {
    const { container } = render(<MailThread label="PO-1042" messages={MESSAGES} />)
    const triggers = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-expanded'))
    expect(triggers.map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'false', 'true'])
    expect(container.textContent).toContain('lena@nordwerk.example')
    expect(
      screen.getByRole('link', { name: 'Download invoice-7781.pdf' }).getAttribute('href'),
    ).toBe('/files/7781')
    fireEvent.click(triggers[0] as HTMLElement)
    const after = screen.getAllByRole('button').filter((b) => b.hasAttribute('aria-expanded'))
    expect(after.map((b) => b.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false'])
  })

  test('a message from an earlier year prints its year', () => {
    render(
      <MailThread
        label="Old"
        messages={[
          {
            id: 'old',
            from: { name: 'Ines Vogel' },
            at: Date.UTC(2018, 2, 28, 9, 0),
            body: 'Hello.',
          },
          { id: 'new', from: { name: 'Lena Brandt' }, at: NOW - HOUR, body: 'Hi.' },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: /Ines Vogel/ }).textContent).toContain('Mar 28, 2018')
  })

  test('content replaces the body paragraph', () => {
    const { container } = render(
      <MailThread
        label="HTML"
        messages={[
          {
            id: 'h',
            from: { name: 'Lena Brandt' },
            at: NOW - HOUR,
            body: 'plain',
            content: <div data-testid="frame" />,
          },
        ]}
      />,
    )
    expect(
      container.querySelector('[data-slot="mail-message-content"] [data-testid="frame"]'),
    ).not.toBeNull()
    expect(container.querySelector('p')).toBeNull()
  })

  test('two attachments of one name both draw, without a key warning', () => {
    const error = mock(() => undefined)
    const original = console.error
    console.error = error
    try {
      const file = { name: 'scan.pdf', kind: 'PDF', size: 1000 }
      const { container } = render(
        <MailThread
          label="Dupes"
          messages={[
            {
              id: 'd',
              from: { name: 'Lena Brandt' },
              at: NOW - HOUR,
              body: 'x',
              attachments: [file, file],
            },
            {
              id: 'e',
              from: { name: 'Lena Brandt' },
              at: NOW,
              body: 'y',
              attachments: [
                { ...file, id: 'a' },
                { ...file, id: 'b' },
              ],
            },
          ]}
          defaultActive="d"
        />,
      )
      expect(
        container.querySelectorAll('[data-slot="mail-attachment"]').length,
      ).toBeGreaterThanOrEqual(2)
      expect(error).not.toHaveBeenCalled()
    } finally {
      console.error = original
    }
  })

  test('draws the reply at the foot', () => {
    render(
      <MailThread
        label="PO-1042"
        messages={MESSAGES}
        reply={<button type="button">Reply</button>}
      />,
    )
    expect(screen.getByRole('button', { name: 'Reply' })).toBeTruthy()
  })
})
