import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, jest, spyOn, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { common } from '../core/messages/common'
import { Schedule } from './schedule'
import type { ScheduleEvent, ScheduleProps, ScheduleView } from './schedule'

afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

/** Monday 23 November 2026, 09:30 UTC: the provider-free schedule shows UTC, weeks from Sunday ('en'). */
const NOW = Date.UTC(2026, 10, 23, 9, 30)
const at = (day: number, h: number, m = 0): number => Date.UTC(2026, 10, day, h, m)

const EVENTS: ScheduleEvent[] = [
  { id: 'a', title: 'Bearing delivery', start: at(23, 10), end: at(23, 11), tone: 'info' },
  { id: 'b', title: 'Supplier call', start: at(23, 10, 30), end: at(23, 11, 30), tone: 'good' },
  { id: 'c', title: 'Seal delivery', start: at(23, 7), end: at(23, 8) },
  { id: 'd', title: 'Audit', start: at(24, 0), end: at(25, 0), allDay: true },
]

type Seen = { view: ScheduleView; date: string }

function Harness(
  props: Partial<ScheduleProps> & { initial?: Partial<Seen>; onState?: (s: Seen) => void },
): ReactElement {
  const [view, setView] = useState<ScheduleView>(props.initial?.view ?? 'week')
  const [date, setDate] = useState(props.initial?.date ?? '')
  props.onState?.({ view, date })
  return (
    <Schedule
      label="Deliveries"
      events={EVENTS}
      {...props}
      view={{ useValue: () => [view, setView] }}
      date={{ useValue: () => [date, setDate] }}
    />
  )
}

const boxOf = (el: Element): { x: string; w: string; y: string; h: string } => {
  const style = (el as HTMLElement).getAttribute('style') ?? ''
  const read = (name: string): string =>
    new RegExp(`--${name}:\\s*([^;]+)`).exec(style)?.[1]?.trim() ?? ''
  return { x: read('x'), w: read('w'), y: read('y'), h: read('h') }
}

describe('Schedule context menu', () => {
  test('an event with actions and nowhere to go lists its actions, with no Open', async () => {
    render(
      <Harness now={NOW} actions={[{ id: 'copy', label: 'Duplicate', run: () => undefined }]} />,
    )
    const event = document.querySelector('[data-slot="schedule-event"]') as HTMLElement
    expect(fireEvent.contextMenu(event, { clientX: 10, clientY: 10 })).toBe(false)
    const names = (): string[] =>
      [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent ?? '')
    await waitFor(() => expect(names().length).toBeGreaterThan(0))
    expect(names()).toEqual(['Duplicate'])
  })
})

describe('Schedule week', () => {
  test('draws seven days from the locale week start, each event on its day', () => {
    const { container } = render(<Harness now={NOW} />)
    const days = [...container.querySelectorAll('[data-slot="schedule-day"]')]
    expect(days.map((d) => d.getAttribute('data-day'))).toEqual([
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
    ])
    const monday = days[1] as Element
    expect(monday.querySelectorAll('[data-slot="schedule-event"]')).toHaveLength(3)
    expect(container.querySelector('[data-slot="schedule-range"]')?.textContent).toBe(
      'Nov 22 – 28, 2026',
    )
  })

  test('overlapping events stand side by side; a lone one keeps the column', () => {
    const { getByLabelText } = render(<Harness now={NOW} />)
    const a = boxOf(getByLabelText(/^Bearing delivery/))
    const b = boxOf(getByLabelText(/^Supplier call/))
    const c = boxOf(getByLabelText(/^Seal delivery/))
    expect(a.w).toBe('calc(50% - 4px)')
    expect(b.w).toBe('calc(50% - 4px)')
    expect(a.x).not.toBe(b.x)
    expect(c.w).toBe('calc(100% - 4px)')
    // An hour is 64 px with a 3 px gap under it: 10:00 sits at 640.
    expect(a.y).toBe('640px')
    expect(a.h).toBe('61px')
  })

  test('a past event dims; the all-day row holds the all-day event', () => {
    const { getByLabelText, container } = render(<Harness now={NOW} />)
    expect(getByLabelText(/^Seal delivery/).className).toContain('text-muted-foreground')
    expect(getByLabelText(/^Seal delivery/).className).not.toContain('opacity-60')
    expect(getByLabelText(/^Bearing delivery/).className).not.toContain('text-muted-foreground')
    const allDay = container.querySelector('[data-slot="schedule-all-day"]')
    expect(allDay?.textContent).toContain('Audit')
  })

  test('the now line sits at the current minute on today and moves with the clock', () => {
    jest.useFakeTimers({ now: NOW })
    const { container } = render(<Harness />)
    const line = (): HTMLElement | null =>
      container.querySelector<HTMLElement>('[data-slot="schedule-now"]')
    expect(line()?.closest('[data-slot="schedule-day"]')?.getAttribute('data-day')).toBe(
      '2026-11-23',
    )
    expect(line()?.getAttribute('data-minute')).toBe('570')
    expect(boxOf(line() as Element).y).toBe('608px')
    act(() => void jest.advanceTimersByTime(30 * 60_000))
    expect(line()?.getAttribute('data-minute')).toBe('600')
    expect(boxOf(line() as Element).y).toBe('640px')
  })

  test('previous and next step a week; Today clears the day field', () => {
    const seen: Seen[] = []
    const { getByRole } = render(<Harness now={NOW} onState={(s) => seen.push(s)} />)
    fireEvent.click(getByRole('button', { name: 'Next' }))
    expect(seen.at(-1)).toEqual({ view: 'week', date: '2026-11-30' })
    fireEvent.click(getByRole('button', { name: 'Today' }))
    expect(seen.at(-1)).toEqual({ view: 'week', date: '' })
  })

  test('an event with href is a link and still reports onOpen', () => {
    const opened: string[] = []
    const { getByLabelText } = render(
      <Harness
        now={NOW}
        href={(e) => `https://example.com/deliveries/${e.id}`}
        onOpen={(id) => opened.push(id)}
      />,
    )
    const link = getByLabelText(/^Bearing delivery/)
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('https://example.com/deliveries/a')
    link.addEventListener('click', (e) => e.preventDefault())
    fireEvent.click(link)
    expect(opened).toEqual(['a'])
  })

  test('an empty hour reports its start instant', () => {
    const starts: number[] = []
    const { getByLabelText } = render(<Harness now={NOW} onSlot={(s) => starts.push(s)} />)
    const slots = getByLabelText(/^Bearing delivery/)
      .closest('[data-slot="schedule-day"]')
      ?.querySelectorAll('[data-slot="schedule-slot"]')
    fireEvent.click(slots?.[14] as Element)
    expect(starts).toEqual([at(23, 14)])
  })

  test('the phone strip picks a day', () => {
    const seen: Seen[] = []
    const { getByRole } = render(<Harness now={NOW} onState={(s) => seen.push(s)} />)
    const strip = getByRole('group', { name: 'Days of the week' })
    const wednesday = [...strip.querySelectorAll('button')][3] as HTMLButtonElement
    fireEvent.click(wednesday)
    expect(seen.at(-1)?.date).toBe('2026-11-25')
  })
})

describe('Schedule rail', () => {
  test('the mini month gets busy marks for every loaded day, not only the shown month', () => {
    const seen: Record<string, unknown>[] = []
    const MiniMonth = (props: Record<string, unknown>): ReactElement => {
      seen.push(props['marks'] as Record<string, unknown>)
      return <div />
    }
    const december: ScheduleEvent = {
      id: 'dec',
      title: 'Year-end count',
      start: Date.UTC(2026, 11, 14, 9),
      end: Date.UTC(2026, 11, 14, 10),
    }
    render(<Harness now={NOW} events={[...EVENTS, december]} rail={{ month: MiniMonth }} />)
    const marks = seen.at(-1) ?? {}
    expect(marks['2026-12-14']).toEqual(['neutral'])
    expect(marks['2026-11-23']).toEqual(['neutral', 'neutral', 'neutral'])
    expect(marks['2026-11-24']).toEqual(['neutral'])
  })
})

describe('Schedule day and month', () => {
  test('day view draws one column', () => {
    const { container } = render(
      <Harness now={NOW} initial={{ view: 'day', date: '2026-11-24' }} />,
    )
    const days = container.querySelectorAll('[data-slot="schedule-day"]')
    expect(days).toHaveLength(1)
    expect(days[0]?.getAttribute('data-day')).toBe('2026-11-24')
  })

  test('month view: six weeks, three rows a day, then +N more opens the day', () => {
    const busy: ScheduleEvent[] = Array.from({ length: 5 }, (_, i) => ({
      id: `m${i}`,
      title: `Call ${i}`,
      start: at(25, 8 + i),
      end: at(25, 9 + i),
    }))
    const seen: Seen[] = []
    const { container, getByRole } = render(
      <Harness now={NOW} events={busy} initial={{ view: 'month' }} onState={(s) => seen.push(s)} />,
    )
    expect(container.querySelectorAll('[data-slot="schedule-month-day"]')).toHaveLength(42)
    const cell = container.querySelector('[data-day="2026-11-25"]') as Element
    expect(cell.querySelectorAll('[data-slot="schedule-event"]')).toHaveLength(3)
    fireEvent.click(getByRole('button', { name: '+2 more' }))
    expect(seen.at(-1)).toEqual({ view: 'day', date: '2026-11-25' })
  })

  test('the loading phase draws the grid with no events', () => {
    const { container } = render(<Harness now={NOW} phase="loading" />)
    expect(container.querySelectorAll('[data-slot="schedule-day"]')).toHaveLength(7)
    expect(container.querySelectorAll('[data-slot="schedule-event"]')).toHaveLength(0)
    expect(container.querySelector('[data-slot="schedule"]')?.getAttribute('aria-busy')).toBe(
      'true',
    )
  })

  test('a month that loads first measures its rows once its events arrive', () => {
    // spyOn, not an assignment: `mockRestore` leaves no own property on HTMLElement.prototype, which
    // would hide a later file's stub of `Element.prototype`.
    const rect = spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const row = this.matches('[data-slot="schedule-event"], [data-slot="schedule-more"]')
      return new DOMRect(0, 0, 100, row ? 40 : 100)
    })
    try {
      const busy = [1, 2, 3].map((n) => ({
        id: `m${n}`,
        title: `Visit ${n}`,
        start: at(25, 8 + n),
        end: at(25, 9 + n),
      }))
      const view = { view: 'month' } as const
      const { container, rerender } = render(
        <Harness now={NOW} events={[]} phase="loading" initial={view} />,
      )
      rerender(<Harness now={NOW} events={busy} initial={view} />)
      const cell = container.querySelector('[data-day="2026-11-25"]') as Element
      expect(cell.querySelectorAll('[data-slot="schedule-event"]')).toHaveLength(1)
      expect(cell.querySelector('[data-slot="schedule-more"]')?.textContent).toBe('+2 more')
    } finally {
      rect.mockRestore()
    }
  })

  test('month rows are measured on the event, not on its box-less wrapper', () => {
    // A day's list is 100 px tall and a row 40 px (a large root font): two rows fit, one and "+2 more".
    // The 24 px fallback would fit all three.
    const rect = spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const row = this.matches('[data-slot="schedule-event"], [data-slot="schedule-more"]')
      const height = row ? 40 : this.className === 'contents' ? 0 : 100
      return new DOMRect(0, 0, 100, height)
    })
    try {
      const busy = [1, 2, 3].map((n) => ({
        id: `m${n}`,
        title: `Visit ${n}`,
        start: at(25, 8 + n),
        end: at(25, 9 + n),
      }))
      const { container } = render(
        <Harness now={NOW} events={busy} initial={{ view: 'month' }} onOpen={() => undefined} />,
      )
      const cell = container.querySelector('[data-day="2026-11-25"]') as Element
      expect(cell.querySelector('.contents > [data-slot="schedule-event"]')).not.toBeNull()
      expect(cell.querySelectorAll('[data-slot="schedule-event"]')).toHaveLength(1)
      expect(cell.querySelector('[data-slot="schedule-more"]')?.textContent).toBe('+2 more')
    } finally {
      rect.mockRestore()
    }
  })
})

describe('Schedule phases', () => {
  const NOTHING = 'Nothing else is planned'
  const settled = { isPending: false, isError: false, error: null }
  const failed = { ...settled, isError: true, error: new Error('Down') }
  const draw = (props: Partial<ScheduleProps>): HTMLElement =>
    render(<Harness now={NOW} rail={{ upNext: 3 }} {...props} />).container
  const textOf = (root: HTMLElement, slot: string): string | undefined =>
    root.querySelector(`[data-slot="${slot}"]`)?.textContent ?? undefined
  const notices = (root: HTMLElement): (string | null)[] =>
    [
      ...root.querySelectorAll(
        '[data-slot="schedule-offline"], [data-slot="schedule-stale"], [data-slot="schedule-error"]',
      ),
    ].map((el) => el.getAttribute('data-slot'))

  test('loading says nothing about what is planned and keeps the rail heading', () => {
    const root = draw({ events: undefined, phase: 'loading' })
    expect(notices(root)).toEqual([])
    expect(textOf(root, 'schedule-rail')).toBe('Up next')
  })

  test('offline draws the Offline line and claims nothing about what is planned', () => {
    const paused = { isPending: true, isError: false, error: null, fetchStatus: 'paused' }
    const root = draw({ events: undefined, phase: paused })
    expect(notices(root)).toEqual(['schedule-offline'])
    expect(textOf(root, 'schedule-offline')).toBe(common['common.offline'])
    expect(textOf(root, 'schedule-rail')).toBe('Up next')
  })

  test('a failed load draws its message and claims nothing about what is planned', () => {
    const root = draw({ events: undefined, phase: failed })
    expect(notices(root)).toEqual(['schedule-error'])
    expect(textOf(root, 'schedule-rail')).toBe('Up next')
  })

  test('a failed refresh keeps the events, says so, and still says when nothing is next', () => {
    const phase = { ...failed, isRefetchError: true }
    const root = draw({ phase })
    expect(notices(root)).toEqual(['schedule-stale'])
    expect(textOf(root, 'schedule-stale')).toBe(common['common.refreshFailed'])
    expect(root.querySelectorAll('[data-slot="schedule-next"]')).toHaveLength(3)
    cleanup()
    expect(textOf(draw({ phase, events: [] }), 'schedule-rail')).toBe(`Up next${NOTHING}`)
  })

  test('ready and updating draw no notice, and say when nothing is next', () => {
    for (const phase of ['ready', 'stale'] as const) {
      const root = draw({ phase, events: [] })
      expect(notices(root)).toEqual([])
      expect(textOf(root, 'schedule-rail')).toBe(`Up next${NOTHING}`)
      cleanup()
    }
  })
})

describe('Schedule shared lanes and hour height', () => {
  const stacked: ScheduleEvent[] = [
    { id: 's1', title: 'Outcome of the quarterly review', start: at(23, 11), end: at(23, 11, 30) },
    { id: 's2', title: 'Supplier call', start: at(23, 11), end: at(23, 12) },
    { id: 's3', title: 'Dock walk', start: at(23, 11), end: at(23, 12) },
  ]
  const eventOf = (container: HTMLElement, id: string): HTMLElement => {
    const title = [...container.querySelectorAll('[data-slot="schedule-event"]')].find((el) =>
      el.getAttribute('aria-label')?.startsWith(stacked.find((e) => e.id === id)?.title ?? '?'),
    )
    return title as HTMLElement
  }

  test('a shared lane clips its title to one line and shows the start time under it', () => {
    const { container } = render(<Harness now={NOW} events={stacked} />)
    const tall = eventOf(container, 's2')
    const title = tall.querySelector('.truncate.font-medium') as HTMLElement
    expect(title.textContent).toBe('Supplier call')
    expect(title.className).not.toContain('break-words')
    const spans = [...tall.querySelectorAll('span')].map((el) => el.textContent)
    expect(spans).toContain('11:00 AM')
  })

  test('a shared lane too short for two lines keeps the title alone', () => {
    const { container } = render(<Harness now={NOW} events={stacked} />)
    const short = eventOf(container, 's1')
    expect(short.querySelector('.truncate.font-medium')?.textContent).toBe(
      'Outcome of the quarterly review',
    )
    expect(short.textContent).toBe('Outcome of the quarterly review')
  })

  test('hourPx sets the hour height', () => {
    const { container } = render(<Harness now={NOW} hours={[8, 18]} hourPx={40} />)
    const days = container.querySelector('[data-slot="schedule-day"]') as HTMLElement
    expect(days.parentElement?.getAttribute('style')).toContain('--grid-h: 400px')
    expect(days.parentElement?.getAttribute('style')).toContain('--hour-h: 40px')
  })

  test("hourPx 'fit' never draws an hour below its floor", () => {
    const { container } = render(<Harness now={NOW} hours={[8, 18]} hourPx="fit" />)
    const days = container.querySelector('[data-slot="schedule-day"]') as HTMLElement
    expect(days.parentElement?.getAttribute('style')).toContain('--hour-h: 36px')
  })
})

const byTitle = (title: string): HTMLElement =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="schedule-event"]')].find((el) =>
    el.textContent?.includes(title),
  )!

describe('Schedule outline emphasis', () => {
  const projected: ScheduleEvent[] = [
    {
      id: 'p1',
      title: 'Squat, earliest',
      start: at(23, 12),
      end: at(23, 13),
      tone: 'info',
      emphasis: 'outline',
    },
    {
      id: 'p2',
      title: 'Run, earliest',
      start: at(24, 0),
      end: at(25, 0),
      allDay: true,
      tone: 'info',
      emphasis: 'outline',
    },
    { id: 's1', title: 'Run, done', start: at(24, 0), end: at(25, 0), allDay: true, tone: 'info' },
    { id: 's2', title: 'Squat, done', start: at(23, 14), end: at(23, 15), tone: 'info' },
  ]
  test.each(['week', 'day', 'month'] as const)(
    '%s draws an outline with a border and no tint',
    (view) => {
      render(
        <Harness
          now={NOW}
          events={projected}
          initial={{ view, date: view === 'day' ? '2026-11-24' : '' }}
        />,
      )
      for (const title of view === 'day'
        ? ['Run, earliest']
        : ['Squat, earliest', 'Run, earliest']) {
        const el = byTitle(title)
        expect(el.getAttribute('data-emphasis')).toBe('outline')
        expect(el.className).toContain('border-info')
        expect(el.className).not.toContain('before:bg-')
      }
      const solid = byTitle('Run, done')
      expect(solid.hasAttribute('data-emphasis')).toBe(false)
      expect(solid.className).not.toContain('border-info')
      if (view !== 'month') expect(solid.className).toContain('before:bg-info-tint')
    },
  )

  test('the rail card takes the tone border', () => {
    render(<Harness now={NOW} events={projected} rail={{ upNext: 4 }} />)
    const card = [...document.querySelectorAll<HTMLElement>('[data-slot="schedule-next"]')].find(
      (el) => el.textContent?.includes('Squat, earliest'),
    )
    expect(card?.className).toContain('border-info')
    expect(card?.className).not.toContain('border-border')
  })
})
