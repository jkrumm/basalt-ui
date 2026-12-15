import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test'
import { MailThread } from './mail-thread'
import type { MailMessage } from './mail-thread'

// The host zone is pinned to Tokyo, where the year turns before UTC does: the old host-year check reads 2026 there.
// The clock is fixed where the year turns in UTC, so the format's own (UTC) year is 2025 while the reader's is 2026.
const hostZone = process.env.TZ
beforeEach(() => {
  process.env.TZ = 'Asia/Tokyo'
  setSystemTime(new Date('2026-01-01T01:00:00Z'))
})
afterEach(() => {
  cleanup()
  setSystemTime()
  if (hostZone === undefined) delete process.env.TZ
  else process.env.TZ = hostZone
})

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
  test('a closed message from last year prints its year in the format zone, whatever the host zone', () => {
    render(<MailThread label="Order" messages={MESSAGES} />)
    expect(screen.getByText('Dec 31, 2025')).toBeTruthy()
  })
})

describe('MailThread detail', () => {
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
