import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, mock, setSystemTime, test } from 'bun:test'
import { MailThread } from './mail-thread'
import type { MailMessage } from './mail-thread'

// The host zone is pinned to Tokyo, where the year turns before UTC does: the old host-year check reads 2026 there.
// The clock is fixed where the year turns in UTC, so the format's own (UTC) year is 2025 while the reader's is 2026.
const hostZone = process.env.TZ
const pinClock = (): void => {
  beforeEach(() => {
    process.env.TZ = 'Asia/Tokyo'
    setSystemTime(new Date('2026-01-01T01:00:00Z'))
  })
  afterEach(() => {
    setSystemTime()
    if (hostZone === undefined) delete process.env.TZ
    else process.env.TZ = hostZone
  })
}
afterEach(cleanup)

const MESSAGES: MailMessage[] = [
  {
    id: 'last-year',
    from: { name: 'Lena Brandt' },
    at: Date.parse('2025-12-31T20:00:00Z'),
    body: 'The order is confirmed.',
  },
  {
    id: 'latest',
    from: { name: 'Lena Brandt' },
    at: Date.parse('2026-01-01T00:30:00Z'),
    body: 'The ship date moved.',
  },
]

describe('MailThread day', () => {
  pinClock()

  test('a closed message from last year prints its year in the format zone, whatever the host zone', () => {
    render(<MailThread label="Order" messages={MESSAGES} />)
    expect(screen.getByText('Dec 31, 2025')).toBeTruthy()
  })
})

describe('MailThread detail', () => {
  pinClock()

  test('detail renders under each open message and receives that message', () => {
    render(
      <MailThread
        label="Order"
        messages={MESSAGES}
        defaultActive="last-year"
        detail={(m) => <span>{`detail ${m.id}`}</span>}
      />,
    )
    expect(screen.getByText('detail last-year')).toBeTruthy()
  })

  test('without detail no slot renders', () => {
    const { container } = render(<MailThread label="Order" messages={MESSAGES} />)
    expect(container.querySelector('[data-slot="mail-message-detail"]')).toBeNull()
  })
})

describe('MailThread', () => {
  const NOW = Date.UTC(2026, 10, 23, 9, 0)
  const HOUR = 3_600_000
  const DAY = 24 * HOUR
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
