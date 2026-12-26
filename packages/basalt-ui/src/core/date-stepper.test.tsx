/**
 * `DateStepper`: previous and next move by the unit across a month end,
 * Today writes `''` and is disabled on today, a calendar pick writes the day (today as `''`) and
 * closes, and the zone decides what today is.
 */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { useState } from 'react'
import { DateStepper } from './date-stepper'
import type { DateStepperProps } from './date-stepper'

afterEach(cleanup)

/** Monday 30 November 2026, 23:30 UTC: already Tuesday 1 December in Tokyo. */
const NOW = Date.UTC(2026, 10, 30, 23, 30)

function Harness(
  props: Partial<DateStepperProps> & { onChange?: (next: string) => void },
): ReactElement {
  const [value, setValue] = useState(props.value ?? '')
  return (
    <DateStepper
      label="Period"
      unit="day"
      now={NOW}
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next)
        props.onChange?.(next)
      }}
    />
  )
}

const button = (name: string): HTMLButtonElement =>
  document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`) ??
  ([...document.querySelectorAll('button')].find(
    (b) => b.textContent === name,
  ) as HTMLButtonElement)

describe('DateStepper', () => {
  test('is a named group of previous, Today, next and the calendar button', () => {
    const { getByRole } = render(<Harness />)
    const group = getByRole('group', { name: 'Period' })
    expect(
      [...group.querySelectorAll('button')].map(
        (b) => b.getAttribute('aria-label') ?? b.textContent,
      ),
    ).toEqual(['Previous', 'Today', 'Next', 'Pick a date'])
    expect(button('Pick a date').textContent).toBe('')
  })

  test('showDate prints the shown day in the calendar button and in its name', () => {
    render(<Harness showDate value="2026-11-26" />)
    const calendar = button('Nov 26, 2026, Pick a date')
    expect(calendar.textContent).toBe('Nov 26, 2026')
    fireEvent.click(button('Next'))
    expect(button('Nov 27, 2026, Pick a date').textContent).toBe('Nov 27, 2026')
  })

  test('a day steps by one across a month end', () => {
    const seen: string[] = []
    render(
      <Harness
        unit="day"
        value="2026-11-30"
        now={Date.UTC(2026, 0, 5)}
        onChange={(v) => seen.push(v)}
      />,
    )
    fireEvent.click(button('Next'))
    fireEvent.click(button('Previous'))
    fireEvent.click(button('Previous'))
    expect(seen).toEqual(['2026-12-01', '2026-11-30', '2026-11-29'])
  })

  test('a week steps by seven days across a month end', () => {
    const seen: string[] = []
    render(<Harness unit="week" value="2026-11-26" onChange={(v) => seen.push(v)} />)
    fireEvent.click(button('Next'))
    fireEvent.click(button('Previous'))
    fireEvent.click(button('Previous'))
    expect(seen).toEqual(['2026-12-03', '2026-11-26', '2026-11-19'])
  })

  test('a month steps by calendar month and clamps the day', () => {
    const seen: string[] = []
    render(<Harness unit="month" value="2026-01-31" onChange={(v) => seen.push(v)} />)
    fireEvent.click(button('Next'))
    fireEvent.click(button('Previous'))
    fireEvent.click(button('Previous'))
    expect(seen).toEqual(['2026-02-28', '2026-01-28', '2025-12-28'])
  })

  test('stepping onto today writes an empty value', () => {
    const seen: string[] = []
    render(<Harness unit="day" value="2026-12-01" onChange={(v) => seen.push(v)} />)
    fireEvent.click(button('Previous'))
    expect(seen).toEqual([''])
  })

  test('Today writes an empty value and is disabled once the shown day is today', () => {
    const seen: string[] = []
    render(<Harness value="2026-12-14" onChange={(v) => seen.push(v)} />)
    expect(button('Today').disabled).toBe(false)
    fireEvent.click(button('Today'))
    expect(seen).toEqual([''])
    expect(button('Today').disabled).toBe(true)
  })

  test('an explicit value equal to today also disables Today', () => {
    render(<Harness value="2026-11-30" />)
    expect(button('Today').disabled).toBe(true)
  })

  test('the zone decides what today is', () => {
    const utc = render(<Harness value="2026-12-01" timeZone="UTC" />)
    expect(button('Today').disabled).toBe(false)
    utc.unmount()
    render(<Harness value="2026-12-01" timeZone="Asia/Tokyo" />)
    expect(button('Today').disabled).toBe(true)
  })

  test('the calendar opens on the shown day, picks a day and closes', async () => {
    const seen: string[] = []
    render(<Harness value="2026-11-10" onChange={(v) => seen.push(v)} />)
    fireEvent.click(button('Pick a date'))
    const day = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(
        '[data-day="2026-11-20"] button, button[data-day="2026-11-20"]',
      )
      if (found === null) throw new Error('calendar not loaded')
      return found
    })
    fireEvent.click(day)
    expect(seen).toEqual(['2026-11-20'])
    await waitFor(() => expect(document.querySelector('[data-slot="popover-content"]')).toBeNull())
  })

  test('picking today in the calendar writes an empty value', async () => {
    const seen: string[] = []
    render(<Harness value="2026-11-10" timeZone="UTC" onChange={(v) => seen.push(v)} />)
    fireEvent.click(button('Pick a date'))
    const day = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(
        '[data-day="2026-11-30"] button, button[data-day="2026-11-30"]',
      )
      if (found === null) throw new Error('calendar not loaded')
      return found
    })
    fireEvent.click(day)
    expect(seen).toEqual([''])
  })
})
