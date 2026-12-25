import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { IntlScope } from '../core/provider-props'
import { EventList } from './event-list'
import type { EventListProps } from './event-list'
import { resetLargeFeedWarning } from './event-list-model'

afterEach(() => {
  cleanup()
  resetLargeFeedWarning()
})

const NOW = Date.UTC(2026, 8, 3, 12, 0)
const DAY = 86_400_000

const EVENTS = [
  {
    id: 'e1',
    at: NOW - 3_600_000,
    actor: 'Ada',
    title: 'merged #482',
    chips: ['main'],
  },
  {
    id: 'e2',
    at: NOW - 7_200_000,
    title: 'opened #483',
    body: 'Fix the cache key',
  },
  { id: 'e3', at: NOW - DAY, title: 'closed #480' },
  { id: 'e4', at: NOW - 5 * DAY, title: 'tagged v1.4' },
]

const draw = (props: Partial<EventListProps> = {}): ReturnType<typeof render> =>
  render(<EventList title="Activity" items={EVENTS} now={NOW} {...props} />)

const many = (n: number): EventListProps['items'] =>
  Array.from({ length: n }, (_, i) => ({
    id: `e${i}`,
    at: NOW - i * 60_000,
    title: `event ${i}`,
  }))

const rowIds = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot="event-list-row"]')].map(
    (el) => el.getAttribute('data-event-id') ?? '',
  )

describe('EventList period groups, faces, rail and folding', () => {
  // Monday 2026-11-23, 09:00 UTC: the week runs 23 to 29 November.
  const TODAY = Date.UTC(2026, 10, 23, 9)
  const at = (m: number, d: number, y = 2026): number => Date.UTC(y, m - 1, d, 10)
  const FEED = [
    { id: 'a', at: at(11, 23), actor: { name: 'Ada Lovelace' }, title: 'placed PO-1' },
    {
      id: 'b',
      at: at(11, 22),
      actor: { name: 'Goods in', shape: 'object' as const },
      title: 'received PO-0',
    },
    { id: 'c', at: at(11, 20), actor: 'Grace', title: 'wrote a note' },
    { id: 'd', at: at(8, 3), actor: 'Grace', title: 'rated the supplier' },
    { id: 'e', at: at(7, 9), title: 'signed the contract' },
    { id: 'f', at: at(12, 20, 2025), title: 'onboarded' },
  ]
  const headers = (root: ParentNode): (string | null)[] =>
    [...root.querySelectorAll('[data-slot="event-list-header"]')].map((el) =>
      (el.firstChild?.textContent ?? '').trim(),
    )

  test('group="period" heads This week, Earlier this month, month names, then years', () => {
    const { container } = render(
      <EventList title="Activity" items={FEED} now={TODAY} group="period" />,
    )
    expect(headers(container)).toEqual([
      'This week',
      'Earlier this month',
      'August',
      'July',
      '2025',
    ])
    expect(
      [...container.querySelectorAll('[data-slot="event-list-day"]')].map((s) => rowIds(s)),
    ).toEqual([['a'], ['b', 'c'], ['d'], ['e'], ['f']])
  })

  test('a period entry carries its day with its time', () => {
    const { container } = render(
      <EventList title="Activity" items={FEED} now={TODAY} group="period" />,
    )
    const times = [...container.querySelectorAll('[data-slot="event-list-time"]')].map(
      (el) => el.textContent,
    )
    expect(times[0]).toBe('Nov 23, 10:00 AM')
    expect(times[2]).toBe('Nov 20, 10:00 AM')
  })

  test('the default stays one header per day', () => {
    const { container } = render(<EventList title="Activity" items={FEED} now={TODAY} />)
    expect(headers(container).slice(0, 2)).toEqual(['Today', 'Yesterday'])
  })

  test('an actor with a face draws an Avatar in the lead column; the name still prints', () => {
    const { container } = render(
      <EventList title="Activity" items={FEED} now={TODAY} group="period" />,
    )
    const first = container.querySelector('[data-slot="event-list-row"]')!
    expect(first.querySelector('[data-slot="avatar"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(first.querySelector('[data-slot="event-list-line"]')?.textContent).toBe(
      'Ada Lovelace placed PO-1',
    )
    const second = container.querySelectorAll('[data-slot="event-list-row"]')[1]!
    expect(second.querySelector('[data-slot="avatar"]')?.className).toContain('rounded-chip')
  })

  test('a connector joins the rows of a group: none above the first, none below the last', () => {
    const { container } = render(
      <EventList title="Activity" items={FEED} now={TODAY} group="period" />,
    )
    const [week, month] = container.querySelectorAll('[data-slot="event-list-day"]')
    const rails = (el: Element | undefined): number[] =>
      [...(el?.querySelectorAll('[data-slot="event-list-row"]') ?? [])].map(
        (row) => row.querySelectorAll('[data-slot="event-list-connector"]').length,
      )
    expect(rails(week)).toEqual([0])
    expect(rails(month)).toEqual([1, 1])
  })

  test('a long body folds to a line and expands', () => {
    const body = 'The origin timed out twice while the cache warmed. '.repeat(3)
    const { container, getByRole } = render(
      <EventList
        title="Activity"
        items={[{ id: 'x', at: TODAY, title: 'failed', body }]}
        now={TODAY}
      />,
    )
    const folded = container.querySelector('[data-slot="event-list-body"]')!
    expect(folded.className).toContain('truncate')
    const button = getByRole('button', { name: 'More' })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.getAttribute('aria-controls')).toBe(folded.id)
    fireEvent.click(button)
    expect(getByRole('button', { name: 'Less' }).getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelector('[data-slot="event-list-body"]')?.className).toContain(
      'whitespace-pre-line',
    )
  })

  test('a short body stays inline and has no expander', () => {
    const { queryByRole } = render(
      <EventList
        title="Activity"
        items={[{ id: 'x', at: TODAY, title: 't', body: 'short' }]}
        now={TODAY}
      />,
    )
    expect(queryByRole('button', { name: 'More' })).toBeNull()
  })
})

describe('EventList entries read whole', () => {
  const note =
    'Dressed it twice.\nThe first try slipped under load. The second held for ten minutes.'

  test('an entry with no title is its body, whole, with a verdict and no fold', () => {
    const { container, queryByRole } = draw({
      items: [{ id: 'n', at: '2026-09-02', body: note, status: { tone: 'good', label: 'Held' } }],
    })
    const line = container.querySelector('[data-slot="event-list-line"]')!
    expect(line.textContent).toBe(note)
    expect(line.className).toContain('whitespace-pre-line')
    expect(line.className).not.toContain('truncate')
    expect(container.querySelector('[data-slot="status"]')?.textContent).toBe('Held')
    expect(container.querySelector('[data-slot="event-list-body"]')).toBeNull()
    expect(queryByRole('button', { name: 'More' })).toBeNull()
  })

  test('a body-only entry that opens keeps its text whole inside the control', () => {
    const { getByRole } = draw({
      items: [{ id: 'n', at: '2026-09-02', body: note, onClick: () => {} }],
    })
    const target = getByRole('button', { name: /Dressed it twice/ })
    expect(target.className).toContain('whitespace-pre-line')
    expect(target.className).not.toContain('truncate')
  })
})

describe('EventList', () => {
  test('groups by day with Today, Yesterday and dated headers, counts and list semantics', () => {
    const { container, getAllByRole } = draw()
    const headers = [...container.querySelectorAll('[data-slot="event-list-header"]')].map(
      (el) => el.textContent,
    )
    expect(headers).toEqual(['Today· 2 events', 'Yesterday· 1 event', 'Sat, Aug 29, 2026· 1 event'])
    const lists = getAllByRole('list')
    expect(lists).toHaveLength(3)
    for (const list of lists) {
      expect(list.getAttribute('aria-labelledby')).not.toBeNull()
    }
  })

  test('keeps the caller order and never sorts', () => {
    const { container } = draw({ items: [EVENTS[3]!, EVENTS[0]!, EVENTS[1]!] })
    expect(rowIds(container)).toEqual(['e4', 'e1', 'e2'])
  })

  test('a time is a <time dateTime> in the provider clock', () => {
    const { container } = draw()
    const time = container.querySelector('[data-slot="event-list-time"]')
    expect(time?.tagName).toBe('TIME')
    expect(time?.getAttribute('datetime')).toBe(new Date(NOW - 3_600_000).toISOString())
    expect(time?.textContent).toBe('11:00 AM')
  })

  test('a row carries its actor, title, body and chips as text', () => {
    const { container } = draw()
    const rows = container.querySelectorAll('[data-slot="event-list-row"]')
    expect(rows[0]?.querySelector('[data-slot="event-list-line"]')?.textContent).toBe(
      'Ada merged #482',
    )
    expect(rows[0]?.querySelector('[data-slot="event-list-chip"]')?.textContent).toBe('main')
    expect(rows[1]?.querySelector('[data-slot="event-list-body"]')?.textContent).toBe(
      'Fix the cache key',
    )
  })

  test('an invalid at renders a dash without a dateTime, and the other rows survive', () => {
    const { container } = draw({
      items: [
        { id: 'a', at: NOW, title: 'real' },
        { id: 'b', at: Number.NaN, title: 'broken' },
      ],
    })
    const times = container.querySelectorAll('[data-slot="event-list-time"]')
    expect(times[1]?.textContent).toBe('—')
    expect(times[1]?.hasAttribute('datetime')).toBe(false)
    expect(rowIds(container)).toEqual(['a', 'b'])
  })

  test('a failed query names the list in its error', () => {
    const { getByRole } = draw({ phase: { tag: 'error' } })
    expect(getByRole('alert').textContent).toBe('Could not load “Activity”.')
  })

  test('a list with no real instant has no headers and is named by the card', () => {
    const { container, getByRole } = draw({
      items: [{ id: 'x', at: Number.NaN, title: 'x' }],
    })
    expect(container.querySelector('[data-slot="event-list-header"]')).toBeNull()
    expect(getByRole('list', { name: 'Activity' })).toBeTruthy()
  })

  test('an empty list says why, and the caller can name the cause', () => {
    const first = draw({ items: [] })
    expect(first.getByText('Nothing has happened yet')).toBeTruthy()
    cleanup()
    const second = draw({
      items: [],
      empty: { cause: 'No activity this week' },
    })
    expect(second.getByText('No activity this week')).toBeTruthy()
  })

  test('loading draws skeleton rows and no list', () => {
    const { container, queryByRole } = draw({ phase: 'loading' })
    expect(queryByRole('list')).toBeNull()
    expect(container.querySelector('[data-slot="card-phase"]')?.getAttribute('data-phase')).toBe(
      'loading',
    )
  })

  test('every phase keeps the one body height', () => {
    const heights = (['ready', 'loading', 'stale'] as const).map((phase) => {
      const { container } = draw({ phase, bodyRows: 4 })
      const height = container.querySelector<HTMLElement>('[data-slot="inset"]')?.style.height
      cleanup()
      return height
    })
    expect(new Set(heights).size).toBe(1)
    expect(heights[0]).toBe('calc(var(--spacing) * 62)')
  })
})

describe("EventList body 'fit'", () => {
  test('a fit body has no fixed height: a short feed draws no empty space, a long one every row', () => {
    const short = draw({ items: EVENTS.slice(0, 2), bodyRows: 'fit' })
    expect(short.container.querySelector<HTMLElement>('[data-slot="inset"]')?.style.height).toBe('')
    const long = draw({ items: many(12), bodyRows: 'fit' })
    expect(long.container.querySelector<HTMLElement>('[data-slot="inset"]')?.style.height).toBe('')
    expect(rowIds(long.container)).toHaveLength(12)
  })

  test('a fit body has no inner scroll; the default body still scrolls inside its box', () => {
    const fit = draw({ items: many(12), bodyRows: 'fit' })
    const scroll = fit.container.querySelector('[data-slot="list-scroll"]')
    expect(scroll?.className).not.toContain('overflow-y-auto')
    const fixed = draw({ items: many(12) })
    expect(fixed.container.querySelector('[data-slot="list-scroll"]')?.className).toContain(
      'overflow-y-auto',
    )
  })
})

describe('EventList around a clock change', () => {
  const headings = (now: string, days: readonly string[]): (string | undefined)[] => {
    const { container } = render(
      <IntlScope timeZone="Europe/Berlin">
        <EventList
          title="Activity"
          now={new Date(now)}
          items={days.map((at) => ({ id: at, at: new Date(at), title: at }))}
        />
      </IntlScope>,
    )
    return [...container.querySelectorAll('[data-slot="event-list-header"]')].map(
      (el) => el.firstChild?.textContent ?? undefined,
    )
  }

  test('00:30 after spring forward: Yesterday is the 23-hour day, not the one before', () => {
    // 30 March 2026, 00:30 in Berlin.
    expect(
      headings('2026-03-30T00:30:00+02:00', [
        '2026-03-30T00:10:00+02:00',
        '2026-03-29T12:00:00+02:00',
        '2026-03-28T23:45:00+01:00',
      ]),
    ).toEqual(['Today', 'Yesterday', 'Sat, Mar 28, 2026'])
  })

  test('23:30 on the 25-hour day: Yesterday is still the day before', () => {
    // 25 October 2026, 23:30 in Berlin.
    expect(
      headings('2026-10-25T23:30:00+01:00', [
        '2026-10-25T00:10:00+02:00',
        '2026-10-24T12:00:00+02:00',
        '2026-10-23T12:00:00+02:00',
      ]),
    ).toEqual(['Today', 'Yesterday', 'Fri, Oct 23, 2026'])
  })
})

describe('EventList paging', () => {
  test('shows pageSize rows, then "Show more" adds a page and counts what is left', () => {
    const { container, getByRole } = draw({ items: many(60), pageSize: 25 })
    expect(rowIds(container)).toHaveLength(25)
    fireEvent.click(getByRole('button', { name: 'Show more (35)' }))
    expect(rowIds(container)).toHaveLength(50)
    fireEvent.click(getByRole('button', { name: 'Show more (10)' }))
    expect(rowIds(container)).toHaveLength(60)
    expect(container.querySelector('[data-slot="event-list-more"]')).toBeNull()
  })

  test('a list that fits its page has no control', () => {
    const { container } = draw()
    expect(container.querySelector('[data-slot="event-list-more"]')).toBeNull()
  })

  test('at 200 rows it stays silent', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    draw({ items: many(200) })
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  test('201 rows warn once in dev, page with "Show more" and never window', () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => undefined)
    const { container, getByRole, rerender } = draw({ items: many(201) })
    rerender(<EventList title="Activity" items={many(201)} now={NOW} />)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('201')
    expect(getByRole('button', { name: 'Show more (176)' })).toBeTruthy()
    expect(rowIds(container)).toHaveLength(25)
    // Every page is real DOM: no virtualiser lands a row at a guessed offset.
    for (let i = 0; i < 8; i++) {
      const more = container.querySelector<HTMLElement>('[data-slot="event-list-more"]')
      if (more === null) break
      fireEvent.click(more)
    }
    expect(rowIds(container)).toHaveLength(201)
    warn.mockRestore()
  })
})

describe('EventList on the server', () => {
  test('renders without a clock: days read as dates and the scroller is not yet a tab stop', () => {
    const html = renderToString(<EventList title="Activity" items={EVENTS} />)
    expect(html).not.toContain('Today')
    expect(html).not.toContain('Yesterday')
    expect(html).toContain('data-slot="event-list-row"')
    expect(html).not.toContain('tabindex')
  })
})

describe('EventList dated records with a target', () => {
  const entry = { id: 'j1', at: '2026-07-18', title: 'Bowline' } as const

  test('a day draws no time and is headed by that day in any zone', () => {
    for (const timeZone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/Berlin']) {
      const { container } = render(
        <IntlScope timeZone={timeZone}>
          <EventList title="Journal" items={[entry]} now={NOW} />
        </IntlScope>,
      )
      expect(container.querySelector('[data-slot="event-list-time"]')).toBeNull()
      expect(container.querySelector('[data-slot="event-list-header"]')?.textContent).toBe(
        'Sat, Jul 18, 2026· 1 event',
      )
      cleanup()
    }
  })

  test('under a period heading a day names itself, without a time', () => {
    const { container } = draw({ items: [entry], group: 'period' })
    const time = container.querySelector('[data-slot="event-list-time"]')
    expect(time?.textContent).toBe('Jul 18')
    expect(time?.getAttribute('datetime')).toBe('2026-07-18')
  })

  test('a string that names no day is a dash', () => {
    const { container } = draw({ items: [{ ...entry, at: '2026-02-31' }] })
    expect(container.querySelector('[data-slot="event-list-time"]')?.textContent).toBe('—')
  })

  test('href makes the title a link over the row; onClick a button', () => {
    let opened = 0
    const { getByRole } = draw({
      items: [
        { ...entry, href: 'https://example.com/journal/1' },
        { id: 'j2', at: '2026-07-17', title: 'Hitch', onClick: () => opened++ },
      ],
    })
    const link = getByRole('link', { name: 'Bowline' })
    expect(link.getAttribute('href')).toBe('https://example.com/journal/1')
    expect(link.className).toContain('after:inset-0')
    fireEvent.click(getByRole('button', { name: 'Hitch' }))
    expect(opened).toBe(1)
  })

  test('an outside web link opens in a new tab', () => {
    const { getByRole } = draw({
      items: [{ ...entry, href: 'https://example.com/journal/1' }],
    })
    const link = getByRole('link', { name: 'Bowline' })
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  test('an image with no name draws the face alone', () => {
    const { container } = draw({
      items: [{ ...entry, actor: { src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' } }],
    })
    // A rounded square, not a person's circle: there is no person.
    expect(container.querySelector('[data-slot="avatar"]')?.className).toContain('rounded-chip')
    expect(container.querySelector('[data-slot="event-list-line"]')?.textContent).toBe('Bowline')
  })
})

test('text="whole" prints a long title and body in full, with no expander', () => {
  const body = `${'A long line of what happened. '.repeat(8)}\nand a second one`
  const items: EventListProps['items'] = [
    { id: 'w', at: NOW, title: 'A title that wraps', body, href: 'https://example.com' },
  ]
  const { container } = draw({ items, text: 'whole' })
  expect(container.querySelector('[data-slot="event-list-fold"]')).toBeNull()
  const printed = container.querySelector('[data-slot="event-list-body"]')!
  expect(printed.textContent).toBe(body)
  expect(printed.className).toContain('whitespace-pre-line')
  expect(printed.className).not.toContain('truncate')
  expect(container.querySelector('[data-slot="event-list-target"]')?.className).not.toContain(
    'truncate',
  )
})

const entered = (root: ParentNode): string[] =>
  [...root.querySelectorAll('[data-slot="event-list-row"]')]
    .filter((el) => el.className.includes('animate-enter-item'))
    .map((el) => el.getAttribute('data-event-id') ?? '')

const feed = (items: EventListProps['items']): ReturnType<typeof EventList> => (
  <EventList title="Activity" items={items} now={NOW} />
)

describe('EventList arrivals', () => {
  test('a row whose id was not in the previous render enters, and no other row does', () => {
    const { container, rerender } = render(feed(EVENTS))
    expect(entered(container)).toEqual([])
    rerender(feed([{ id: 'e0', at: NOW, title: 'pushed main' }, ...EVENTS]))
    expect(entered(container)).toEqual(['e0'])
    expect(rowIds(container)).toContain('e0')
  })

  test('a render that changes nothing keeps the arrival and adds none', () => {
    const { container, rerender } = render(feed(EVENTS))
    const next = [{ id: 'e0', at: NOW, title: 'pushed main' }, ...EVENTS]
    rerender(feed(next))
    rerender(feed([...next]))
    expect(entered(container)).toEqual(['e0'])
  })

  test('the first render with rows, a feed from empty and a replaced list enter nothing', () => {
    const { container, rerender } = render(feed([]))
    rerender(feed(EVENTS))
    expect(entered(container)).toEqual([])
    rerender(feed([{ id: 'x1', at: NOW, title: 'other' }]))
    expect(entered(container)).toEqual([])
  })

  test('a row revealed by Show more is not an arrival', () => {
    const items = many(30)
    const { container, getByText } = render(
      <EventList title="Activity" items={items} now={NOW} pageSize={10} />,
    )
    fireEvent.click(container.querySelector('[data-slot="event-list-more"]')!)
    expect(rowIds(container)).toHaveLength(20)
    expect(getByText('event 15')).toBeTruthy()
    expect(entered(container)).toEqual([])
  })

  test('a row that arrives beyond the shown page enters nothing when Show more reveals it', () => {
    const items = many(30)
    const { container, rerender } = render(
      <EventList title="Activity" items={items} now={NOW} pageSize={10} />,
    )
    const late = { id: 'late', at: NOW - 500 * 60_000, title: 'back-dated' }
    rerender(
      <EventList
        title="Activity"
        items={[...items.slice(0, 15), late, ...items.slice(15)]}
        now={NOW}
        pageSize={10}
      />,
    )
    fireEvent.click(container.querySelector('[data-slot="event-list-more"]')!)
    expect(rowIds(container)).toHaveLength(20)
    expect(entered(container)).toEqual([])
  })

  test('the server markup carries no enter', () => {
    expect(renderToString(feed(EVENTS))).not.toContain('animate-enter-item')
  })
})
