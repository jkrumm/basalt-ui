/**
 * `DatePicker` and `DateRangePicker` under TZ=America/Los_Angeles and TZ=Asia/Tokyo: a picked day is
 * the clicked day, a stored day prints as itself, and the boundary only ever carries `YYYY-MM-DD`.
 * Zone-less means the same wall-clock day west of UTC (where `new Date('2026-11-20')` is the 19th)
 * and east of it (where a local midnight is still yesterday in UTC). The day colors: one strong
 * fill on a pick or a range's ends (`data-picked`), the quiet `selected` band under the middle, and
 * today a neutral ring, never the brand.
 */
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setSystemTime,
  test,
} from 'bun:test'
import { DatePicker, DateRangePicker, DateTimePicker, datePickerParts } from './date-picker'
import type { CalendarRange, LocalDateTime } from './date-picker'
import type { CalendarDate } from '../core/format'

const ZONES = ['America/Los_Angeles', 'Asia/Tokyo', 'UTC'] as const

// A picker without a value opens on the current month, and no prop sets it: pin the clock, or the
// November days these tests click are gone once any zone reaches December. Noon UTC is the same day
// in all three zones.
beforeAll(() => {
  setSystemTime(new Date('2026-11-12T12:00:00Z'))
})
afterAll(() => {
  setSystemTime()
})

const original = process.env.TZ
afterEach(() => {
  cleanup()
  if (original === undefined) delete process.env.TZ
  else process.env.TZ = original
})

const dayButton = (iso: string): HTMLButtonElement => {
  const cell = document.querySelector(`[data-day="${iso}"]`)
  const button = cell?.querySelector('button')
  if (!(button instanceof HTMLButtonElement)) throw new Error(`no day button for ${iso}`)
  return button
}

const trigger = (): HTMLElement => {
  const el = document.querySelector(
    '[data-slot="date-picker"], [data-slot="date-range-picker"], [data-slot="date-time-picker"]',
  )
  if (!(el instanceof HTMLElement)) throw new Error('no trigger')
  return el
}

for (const zone of ZONES) {
  describe(`TZ=${zone}`, () => {
    beforeEach(() => {
      process.env.TZ = zone
    })

    test('the zone is in force', () => {
      expect(new Date(2026, 10, 20, 12).getDate()).toBe(20)
      if (zone === 'America/Los_Angeles') {
        expect(new Date('2026-11-20').getDate()).toBe(19)
      }
    })

    test('picking the 20th emits the 20th, shows it, and closes the calendar', async () => {
      const picked: (CalendarDate | null)[] = []
      render(
        <DatePicker
          aria-label="Due date"
          defaultOpen
          defaultValue="2026-11-15"
          onValueChange={(v) => picked.push(v)}
        />,
      )
      expect(document.querySelector('[data-day="2026-11-15"]')?.getAttribute('data-selected')).toBe(
        'true',
      )
      fireEvent.click(dayButton('2026-11-20'))
      expect(picked).toEqual(['2026-11-20'])
      expect(trigger().textContent).toContain('Nov 20')
      await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
    })

    test('a stored day prints as itself, in UTC, wherever the reader is', () => {
      render(<DatePicker aria-label="Due date" value="2026-01-01" />)
      expect(trigger().textContent).toContain('Jan 1')
      expect(trigger().textContent).not.toContain('Dec 31')
    })

    test('the first and last day of a month survive the round trip', () => {
      const picked: (CalendarDate | null)[] = []
      render(
        <DatePicker
          aria-label="Due date"
          defaultOpen
          value="2026-03-31"
          onValueChange={(v) => picked.push(v)}
        />,
      )
      fireEvent.click(dayButton('2026-03-01'))
      fireEvent.click(dayButton('2026-03-31'))
      expect(picked).toEqual(['2026-03-01', '2026-03-31'])
    })

    test('half-range guard: selecting only a start fires no onChange', () => {
      const picked: CalendarRange[] = []
      render(
        <DateRangePicker
          aria-label="Window"
          defaultOpen
          value={{ from: '2026-11-02', to: '2026-11-04' }}
          onValueChange={(r) => picked.push(r)}
        />,
      )
      fireEvent.click(dayButton('2026-11-10'))
      expect(picked).toEqual([])
      fireEvent.click(dayButton('2026-11-20'))
      expect(picked).toEqual([{ from: '2026-11-10', to: '2026-11-20' }])
    })

    test('the same day twice is a one-day range', () => {
      const picked: CalendarRange[] = []
      render(
        <DateRangePicker aria-label="Window" defaultOpen onValueChange={(r) => picked.push(r)} />,
      )
      fireEvent.click(dayButton('2026-11-10'))
      fireEvent.click(dayButton('2026-11-10'))
      expect(picked).toEqual([{ from: '2026-11-10', to: '2026-11-10' }])
    })

    test('a range prints both ends in UTC', () => {
      render(
        <DateRangePicker aria-label="Window" value={{ from: '2026-11-02', to: '2026-11-20' }} />,
      )
      expect(trigger().textContent).toContain('Nov 2')
      expect(trigger().textContent).toContain('Nov 20')
    })
  })
}

describe('date-picker module', () => {
  test('closed, it renders the trigger with the placeholder and no calendar', () => {
    render(<DatePicker aria-label="Due date" />)
    expect(trigger().textContent).toContain('Pick a date')
    expect(trigger().getAttribute('aria-label')).toBe('Due date: Pick a date')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  test('aria-labelledby names the trigger from the label and its own text', () => {
    render(
      <>
        <span id="lbl">Due</span>
        <DatePicker aria-labelledby="lbl" id="due" value="2026-11-20" />
      </>,
    )
    expect(trigger().getAttribute('aria-labelledby')).toBe('lbl due')
  })

  test('open, the calendar is named by the picker and uses only listed slots', () => {
    render(<DatePicker aria-label="Due date" defaultOpen />)
    expect(document.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('Due date')
    for (const el of document.querySelectorAll('[data-slot]')) {
      const slot = el.getAttribute('data-slot') ?? ''
      expect([...datePickerParts, 'popover-content'] as string[]).toContain(slot)
    }
  })

  test('a controlled picker does not change until the caller does', async () => {
    const { rerender } = render(<DatePicker aria-label="Due" defaultOpen value="2026-11-15" />)
    fireEvent.click(dayButton('2026-11-20'))
    expect(trigger().textContent).toContain('Nov 15')
    await act(async () => {
      rerender(<DatePicker aria-label="Due" value="2026-11-20" />)
    })
    expect(trigger().textContent).toContain('Nov 20')
  })

  test('a malformed value reads as no value', () => {
    render(<DatePicker aria-label="Due" value={'2026-02-31' as CalendarDate} />)
    expect(trigger().textContent).toContain('Pick a date')
  })
})

describe('form binding', () => {
  test('a pick calls onValueChange with the day', () => {
    const picked: (CalendarDate | null)[] = []
    render(<DatePicker aria-label="Due date" defaultOpen onValueChange={(v) => picked.push(v)} />)
    fireEvent.click(dayButton('2026-11-20'))
    expect(picked).toEqual(['2026-11-20'])
  })

  test('a completed range calls onValueChange with both ends', () => {
    const picked: CalendarRange[] = []
    render(
      <DateRangePicker aria-label="Window" defaultOpen onValueChange={(r) => picked.push(r)} />,
    )
    fireEvent.click(dayButton('2026-11-10'))
    expect(picked).toEqual([])
    fireEvent.click(dayButton('2026-11-14'))
    expect(picked).toEqual([{ from: '2026-11-10', to: '2026-11-14' }])
  })

  test('onBlur fires when the calendar closes after a pick and is not spread onto the popup', async () => {
    let blurred = 0
    render(<DatePicker aria-label="Due date" defaultOpen onBlur={() => blurred++} />)
    expect(blurred).toBe(0)
    fireEvent.click(dayButton('2026-11-20'))
    expect(blurred).toBe(1)
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
  })
})

describe('day colors', () => {
  const cell = (iso: string): HTMLElement => {
    const el = document.querySelector(`[data-day="${iso}"]`)
    if (!(el instanceof HTMLElement)) throw new Error(`no day cell for ${iso}`)
    return el
  }

  test('a single pick is the one strong fill', () => {
    render(<DatePicker aria-label="Due date" defaultOpen defaultValue="2026-11-12" />)
    expect(dayButton('2026-11-12').hasAttribute('data-picked')).toBe(true)
    expect(dayButton('2026-11-13').hasAttribute('data-picked')).toBe(false)
  })

  test('a range fills its ends and lays the quiet band under the middle', () => {
    render(
      <DateRangePicker
        aria-label="Report window"
        defaultOpen
        defaultValue={{ from: '2026-11-09', to: '2026-11-16' }}
      />,
    )
    expect(dayButton('2026-11-09').hasAttribute('data-picked')).toBe(true)
    expect(dayButton('2026-11-16').hasAttribute('data-picked')).toBe(true)
    expect(dayButton('2026-11-12').hasAttribute('data-picked')).toBe(false)
    expect(cell('2026-11-12').className).toContain('bg-selected')
    expect(cell('2026-11-09').className).toContain('bg-selected')
  })

  test('today is a neutral ring, never brand, and hover is the lighter hover surface', () => {
    render(<DatePicker aria-label="Due date" defaultOpen />)
    const today = document.querySelector('[data-today] button')
    if (!(today instanceof HTMLButtonElement)) throw new Error('no today button')
    expect(today.className).toContain('group-data-today/day:inset-ring-input')
    expect(today.className).not.toMatch(/group-data-today\/day:(text|bg)-(primary|brand)/)
    expect(today.className).toContain('hover:bg-accent')
  })
})

describe('DatePicker presets', () => {
  const presets = [
    { value: '2026-11-13', label: 'Tomorrow' },
    { value: '2026-11-19', label: 'Next week' },
  ]
  test('a preset commits its day and closes', async () => {
    const picked: (CalendarDate | null)[] = []
    render(
      <DatePicker
        aria-label="Due date"
        defaultOpen
        presets={presets}
        onValueChange={(v) => picked.push(v)}
      />,
    )
    fireEvent.click(document.querySelector('[data-slot="quick-picks"] [role="radio"]') as Element)
    expect(picked).toEqual(['2026-11-13'])
    expect(trigger().textContent).toContain('Nov 13')
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
  })
  test('a preset with an empty value clears the field and closes', async () => {
    const picked: (CalendarDate | null)[] = []
    render(
      <DatePicker
        aria-label="Due date"
        defaultOpen
        defaultValue="2026-11-13"
        presets={[{ value: '', label: 'No date' }]}
        onValueChange={(v) => picked.push(v)}
      />,
    )
    fireEvent.click(document.querySelector('[data-slot="quick-picks"] [role="radio"]') as Element)
    expect(picked).toEqual([null])
    expect(trigger().textContent).toContain('Pick a date')
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
  })
  test('the action runs and closes, leaving the value', async () => {
    let runs = 0
    render(
      <DatePicker
        aria-label="Due date"
        defaultOpen
        defaultValue="2026-11-13"
        action={{ label: 'Keep as text', run: () => runs++ }}
      />,
    )
    const button = [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Keep as text',
    )
    fireEvent.click(button as Element)
    expect(runs).toBe(1)
    expect(trigger().textContent).toContain('Nov 13')
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
  })
  test('without presets there is no shortcut row', () => {
    render(<DatePicker aria-label="Due date" defaultOpen />)
    expect(document.querySelector('[data-slot="quick-picks"]')).toBeNull()
  })
})

const done = (): HTMLButtonElement => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent === 'Done')
  if (!(b instanceof HTMLButtonElement)) throw new Error('no Done')
  return b
}

describe('DateTimePicker', () => {
  test('a preset commits its moment and closes', async () => {
    const picked: LocalDateTime[] = []
    render(
      <DateTimePicker
        aria-label="Snooze"
        defaultOpen
        presets={[{ value: '2026-11-13T09:30', label: 'Tomorrow' }]}
        onValueChange={(v) => picked.push(v)}
      />,
    )
    fireEvent.click(document.querySelector('[data-slot="quick-picks"] [role="radio"]') as Element)
    expect(picked).toEqual(['2026-11-13T09:30'])
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
  })
  test('a picked day takes 08:00 until a time is typed', () => {
    const picked: LocalDateTime[] = []
    render(
      <DateTimePicker aria-label="Send at" defaultOpen onValueChange={(v) => picked.push(v)} />,
    )
    fireEvent.click(dayButton('2026-11-20'))
    fireEvent.click(done())
    expect(picked).toEqual(['2026-11-20T08:00'])
  })
  test('a typed time is committed with the day', () => {
    const picked: LocalDateTime[] = []
    render(
      <DateTimePicker aria-label="Send at" defaultOpen onValueChange={(v) => picked.push(v)} />,
    )
    fireEvent.click(dayButton('2026-11-20'))
    fireEvent.change(document.querySelector('input[type="time"]') as Element, {
      target: { value: '17:45' },
    })
    fireEvent.click(done())
    expect(picked).toEqual(['2026-11-20T17:45'])
  })
  test('Done stays off without a day and before min', () => {
    render(<DateTimePicker aria-label="Send at" defaultOpen min="2026-11-20T10:00" />)
    expect(done().disabled).toBe(true)
    fireEvent.click(dayButton('2026-11-20'))
    expect(done().disabled).toBe(true) // 08:00 is before 10:00
    fireEvent.change(document.querySelector('input[type="time"]') as Element, {
      target: { value: '10:00' },
    })
    expect(done().disabled).toBe(false)
  })
  test('a preset before min is disabled and commits nothing', () => {
    const picked: LocalDateTime[] = []
    render(
      <DateTimePicker
        aria-label="Send at"
        defaultOpen
        min="2026-11-20T10:00"
        presets={[{ value: '2026-11-20T08:00', label: 'Early' }]}
        onValueChange={(v) => picked.push(v)}
      />,
    )
    const pill = document.querySelector('[data-slot="quick-picks"] [role="radio"]') as HTMLElement
    expect(pill.hasAttribute('data-disabled')).toBe(true)
    fireEvent.click(pill)
    expect(picked).toEqual([])
  })
  test('a controlled value shows wall time, whatever the zone', () => {
    render(<DateTimePicker aria-label="Send at" value="2026-11-20T17:45" />)
    expect(trigger().textContent).toContain('Nov 20')
    expect(trigger().textContent).toContain('5:45')
  })
})

const cellSelected = (iso: string): boolean =>
  document.querySelector(`[data-day="${iso}"]`)?.getAttribute('data-selected') === 'true'

describe('a popup the parent opens again', () => {
  test('DateTimePicker drops the day and time it was left with', async () => {
    const picker = (open: boolean) => <DateTimePicker aria-label="Send at" open={open} />
    const { rerender } = render(picker(true))
    fireEvent.click(dayButton('2026-11-20'))
    fireEvent.change(document.querySelector('input[type="time"]') as Element, {
      target: { value: '17:45' },
    })
    rerender(picker(false))
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
    rerender(picker(true))
    expect(cellSelected('2026-11-20')).toBe(false)
    expect((document.querySelector('input[type="time"]') as HTMLInputElement).value).toBe('08:00')
  })

  test('DateRangePicker drops the half range it was left with', async () => {
    const picker = (open: boolean) => <DateRangePicker aria-label="Window" open={open} />
    const { rerender } = render(picker(true))
    fireEvent.click(dayButton('2026-11-20'))
    rerender(picker(false))
    await waitFor(() => expect(document.querySelector('[role="dialog"]') === null).toBe(true))
    rerender(picker(true))
    expect(cellSelected('2026-11-20')).toBe(false)
  })
})
