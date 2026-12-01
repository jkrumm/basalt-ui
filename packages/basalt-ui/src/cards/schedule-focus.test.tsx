import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useChartFocus } from '../charts/focus'
import { DataTable } from '../table/parts/data-table'
import { col } from '../table/core/kinds'
import { useDataTable } from '../table/use-data-table'
import { EventList } from './event-list'
import { Schedule } from './schedule'
import type { ScheduleEvent, ScheduleView } from './schedule'

afterEach(cleanup)

const NOW = Date.UTC(2026, 10, 23, 9, 30)
const at = (h: number): number => Date.UTC(2026, 10, 23, h)
const EVENTS: ScheduleEvent[] = [
  { id: 'a', title: 'Bearing delivery', start: at(10), end: at(11) },
  { id: 'b', title: 'Supplier call', start: at(12), end: at(13) },
]
const c = col<ScheduleEvent>()

function Linked({ pin = true, href }: { pin?: boolean; href?: boolean }): ReactElement {
  const [view, setView] = useState<ScheduleView>('week')
  const [date, setDate] = useState('')
  const focus = useChartFocus(EVENTS, {
    announce: (e) => e.title,
    ...(pin && { pinBy: (e: ScheduleEvent) => e.id }),
  })
  const table = useDataTable({
    id: 'linked',
    label: 'Events',
    columns: [c.entity('title', { header: 'Event' })],
    data: EVENTS,
    getRowId: (e) => e.id,
    mode: { kind: 'client' },
  })
  return (
    <>
      <Schedule
        label="Deliveries"
        events={EVENTS}
        now={NOW}
        focus={focus}
        view={{ useValue: () => [view, setView] }}
        date={{ useValue: () => [date, setDate] }}
        {...(href === true && { href: (e: ScheduleEvent) => `#${e.id}` })}
      />
      <EventList
        title="List"
        now={NOW}
        focus={focus}
        items={EVENTS.map((e) => ({ id: e.id, at: e.start as number, title: e.title }))}
      />
      <DataTable table={table} focus={focus} />
    </>
  )
}

type Marks = { event: boolean; list: boolean; row: boolean }

function marks(root: HTMLElement, id: 'a' | 'b'): Marks {
  const title = id === 'a' ? 'Bearing delivery' : 'Supplier call'
  const event = root.querySelector(`[data-slot="schedule-event"][aria-label^="${title}"]`)
  const list = root.querySelector(`[data-slot="event-list-row"][data-event-id="${id}"]`)
  const row = [...root.querySelectorAll('[data-slot="table-row"]')].find((r) =>
    r.textContent?.includes(title),
  )
  return {
    event: event?.parentElement?.hasAttribute('data-focused') === true,
    list: list?.hasAttribute('data-focused') === true,
    row: row?.hasAttribute('data-focused') === true,
  }
}

const eventOf = (root: HTMLElement, title: string): Element =>
  root.querySelector(`[data-slot="schedule-event"][aria-label^="${title}"]`) as Element
const listRow = (root: HTMLElement, id: string): Element =>
  root.querySelector(`[data-slot="event-list-row"][data-event-id="${id}"]`) as Element
const tableRow = (root: HTMLElement, title: string): Element =>
  [...root.querySelectorAll('[data-slot="table-row"]')].find((r) =>
    r.textContent?.includes(title),
  ) as Element

const ALL: Marks = { event: true, list: true, row: true }
const NONE: Marks = { event: false, list: false, row: false }

describe('Schedule with a shared focus', () => {
  test('hovering an event marks the matching rows, and the reverse', () => {
    const { container } = render(<Linked />)
    fireEvent.pointerOver(eventOf(container, 'Bearing delivery'))
    expect(marks(container, 'a')).toEqual(ALL)
    expect(marks(container, 'b')).toEqual(NONE)
    fireEvent.pointerOver(listRow(container, 'b'))
    expect(marks(container, 'b')).toEqual(ALL)
    expect(marks(container, 'a')).toEqual(NONE)
    fireEvent.pointerOver(tableRow(container, 'Bearing delivery'))
    expect(marks(container, 'a')).toEqual(ALL)
  })

  for (const href of [false, true]) {
    test(`a click on an event${href ? ' link' : ''} pins it until the next click or Escape`, () => {
      const { container } = render(<Linked href={href} />)
      const bearing = eventOf(container, 'Bearing delivery')
      bearing.addEventListener('click', (e) => e.preventDefault())
      fireEvent.pointerOver(bearing)
      fireEvent.click(bearing)
      fireEvent.pointerOver(listRow(container, 'b'))
      expect(marks(container, 'a')).toEqual(ALL)
      expect(marks(container, 'b')).toEqual(NONE)

      fireEvent.click(listRow(container, 'b'))
      expect(marks(container, 'b')).toEqual(ALL)
      expect(marks(container, 'a')).toEqual(NONE)

      act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
      expect(marks(container, 'b')).toEqual(NONE)
      fireEvent.pointerOver(listRow(container, 'a'))
      expect(marks(container, 'a')).toEqual(ALL)
    })
  }

  test('a link a peek takes at the document still pins', () => {
    const { container } = render(<Linked href />)
    const take = (event: Event): void => {
      event.preventDefault()
      event.stopPropagation()
    }
    document.addEventListener('click', take, true)
    fireEvent.click(eventOf(container, 'Bearing delivery'))
    document.removeEventListener('click', take, true)
    fireEvent.pointerOver(listRow(container, 'b'))
    expect(marks(container, 'a')).toEqual(ALL)
  })

  test("a list in the schedule's rail pins once per click", () => {
    function Railed(): ReactElement {
      const focus = useChartFocus(EVENTS, { announce: (e) => e.title, pinBy: (e) => e.id })
      const items = EVENTS.map((e) => ({ id: e.id, at: e.start as number, title: e.title }))
      return (
        <Schedule
          label="Deliveries"
          events={EVENTS}
          now={NOW}
          focus={focus}
          view={{ useValue: () => ['week', () => {}] }}
          date={{ useValue: () => ['', () => {}] }}
          rail={{
            upNext: 0,
            content: <EventList title="List" now={NOW} focus={focus} items={items} />,
          }}
        />
      )
    }
    const { container } = render(<Railed />)
    fireEvent.click(listRow(container, 'b'))
    fireEvent.pointerOver(eventOf(container, 'Bearing delivery'))
    expect(marks(container, 'b')).toMatchObject({ event: true, list: true })
  })

  test('Escape closes an open dialog first and keeps the pin', () => {
    const { container } = render(<Linked />)
    fireEvent.click(eventOf(container, 'Bearing delivery'))
    const dialog = document.body.appendChild(document.createElement('div'))
    dialog.setAttribute('role', 'dialog')
    act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
    expect(marks(container, 'a')).toEqual(ALL)
    dialog.remove()
    act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }))
    expect(marks(container, 'a')).toEqual(NONE)
  })

  test('a table row click pins, a second one lets go', () => {
    const { container } = render(<Linked />)
    fireEvent.click(tableRow(container, 'Supplier call'))
    fireEvent.pointerOver(eventOf(container, 'Bearing delivery'))
    expect(marks(container, 'b')).toEqual(ALL)
    fireEvent.click(tableRow(container, 'Supplier call'))
    fireEvent.pointerOver(eventOf(container, 'Bearing delivery'))
    expect(marks(container, 'a')).toEqual(ALL)
  })

  test("the list's title button pins by key and says so", () => {
    const { getByRole } = render(<Linked />)
    const button = getByRole('button', { name: 'Supplier call', pressed: false })
    fireEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  test('without pinBy a click pins nothing', () => {
    const { container } = render(<Linked pin={false} />)
    fireEvent.click(eventOf(container, 'Bearing delivery'))
    fireEvent.pointerOver(listRow(container, 'b'))
    expect(marks(container, 'b')).toEqual(ALL)
    expect(container.querySelector('[data-slot="event-list-pin"]')).toBeNull()
  })
})
