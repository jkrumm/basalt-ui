import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Belt } from './belt'
import type { BeltProps } from './belt'
import { useChangeHover } from '../core/change-hover'
import { ChangeMark } from './change-mark'
import { MenuItem } from './menu'

afterEach(cleanup)

const stations: BeltProps['stations'] = [
  {
    id: 'building',
    label: 'Building',
    items: [
      { id: '1', label: 'One' },
      { id: '2', label: 'Two', state: 'stuck' },
    ],
  },
  { id: 'checking', label: 'Checking', items: [] },
]

const belt = (props: Partial<BeltProps> = {}) => (
  <Belt
    aria-label="Way"
    start={{
      id: 'queued',
      label: 'queued',
      count: 4,
      parts: [
        { id: 'ready', label: 'can start', value: 0 },
        { id: 'date', label: 'a date', value: 4 },
      ],
    }}
    stations={stations}
    {...props}
  />
)

const tabStops = (root: Element) => [...root.querySelectorAll('[tabindex="0"]')]

describe('belt', () => {
  test('names each square by its change and state, and each station by its count', () => {
    const { getByRole } = render(belt())
    expect(getByRole('button', { name: 'One, at work' })).toBeDefined()
    expect(getByRole('button', { name: 'Two, stuck' }).getAttribute('data-change')).toBe('2')
    expect(getByRole('button', { name: 'Building 2' })).toBeDefined()
    expect(getByRole('button', { name: 'Checking' })).toBeDefined()
  })

  test('a part of zero is named in the legend and not drawn in the bar', () => {
    const { container } = render(belt())
    expect(container.querySelector('[data-legend="ready"]')?.textContent).toBe('0can start')
    expect(container.querySelector('[data-part="ready"]')).toBeNull()
    expect(container.querySelector('[data-part="date"]')).not.toBeNull()
  })

  test('is one tab stop whose arrows, Home and End walk stations and squares', () => {
    const { getByRole } = render(belt())
    const root = getByRole('toolbar', { name: 'Way' })
    expect(tabStops(root)).toHaveLength(1)
    const queued = getByRole('button', { name: '4 queued' })
    queued.focus()
    fireEvent.keyDown(queued, { key: 'ArrowRight' })
    expect(document.activeElement?.getAttribute('data-belt-item')).toBe('s:building')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('One, at work')
    expect(tabStops(root)).toEqual([document.activeElement!])
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement?.getAttribute('data-belt-item')).toBe('s:checking')
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(document.activeElement).toBe(queued)
  })

  test('a press says which square or station', () => {
    const pressed: string[] = []
    const { getByRole } = render(
      belt({
        onItemPress: (item, station) => pressed.push(`${station}/${item}`),
        onStationPress: (station) => pressed.push(station),
      }),
    )
    fireEvent.click(getByRole('button', { name: 'Two, stuck' }))
    fireEvent.click(getByRole('button', { name: '4 queued' }))
    expect(pressed).toEqual(['building/2', 'queued'])
  })

  test('a right click on a square opens its own menu', async () => {
    const { getByRole, findByRole, queryByRole } = render(
      belt({
        itemMenu: (item) => <MenuItem>Stop {item}</MenuItem>,
        stationMenu: (station) => <MenuItem>Open {station}</MenuItem>,
      }),
    )
    fireEvent.contextMenu(getByRole('button', { name: 'Two, stuck' }))
    expect(await findByRole('menuitem', { name: 'Stop 2' })).toBeDefined()
    expect(queryByRole('menuitem', { name: 'Open building' })).toBeNull()
  })

  test('a mark that goes away drops only its own hover', () => {
    const marks = (both: boolean) => (
      <>
        <ChangeMark change="7" label="Stays" />
        {both && <ChangeMark change="7" label="Goes" />}
      </>
    )
    const { getByRole, rerender } = render(marks(true))
    const stays = getByRole('button', { name: 'Stays, at work' })
    fireEvent.pointerEnter(stays)
    rerender(marks(false))
    expect(stays.hasAttribute('data-lit')).toBe(true)
    fireEvent.pointerLeave(stays)
    rerender(marks(true))
    fireEvent.pointerEnter(getByRole('button', { name: 'Goes, at work' }))
    rerender(marks(false))
    expect(stays.hasAttribute('data-lit')).toBe(false)
  })

  test('leaving a mark inside a row keeps the change the row still holds', () => {
    function Row() {
      const hover = useChangeHover('9')
      return (
        <div
          data-testid="row"
          data-lit={hover.lit || undefined}
          onPointerEnter={hover.enter}
          onPointerLeave={hover.leave}
        >
          <ChangeMark change="9" label="Inside" />
        </div>
      )
    }
    const { getByRole, getByTestId } = render(<Row />)
    const row = getByTestId('row')
    const mark = getByRole('button', { name: 'Inside, at work' })
    fireEvent.pointerEnter(row)
    fireEvent.pointerEnter(mark)
    // Back onto the row: without the related target React reads it as leaving the window, row too.
    fireEvent.pointerOut(mark, { relatedTarget: row })
    expect(row.hasAttribute('data-lit')).toBe(true)
    expect(mark.hasAttribute('data-lit')).toBe(true)
  })

  test('a passing pointer leaves a focused mark lit until it blurs', () => {
    const { getByRole } = render(<ChangeMark change="11" label="Focused" />)
    const mark = getByRole('button', { name: 'Focused, at work' })
    fireEvent.focus(mark)
    fireEvent.pointerEnter(mark)
    fireEvent.pointerLeave(mark)
    expect(mark.hasAttribute('data-lit')).toBe(true)
    fireEvent.blur(mark)
    expect(mark.hasAttribute('data-lit')).toBe(false)
  })

  test('hovering one change lights every mark of it on the page', () => {
    const { getByRole, getAllByRole } = render(
      <>
        {belt()}
        <ChangeMark change="1" label="One" />
      </>,
    )
    const [inBelt, outside] = getAllByRole('button', { name: 'One, at work' })
    fireEvent.pointerEnter(outside!)
    expect(inBelt!.hasAttribute('data-lit')).toBe(true)
    expect(getByRole('button', { name: 'Two, stuck' }).hasAttribute('data-lit')).toBe(false)
    fireEvent.pointerLeave(outside!)
    expect(inBelt!.hasAttribute('data-lit')).toBe(false)
  })

  const queuedEnd: BeltProps['start'] = {
    id: 'queued',
    label: 'queued',
    count: 9,
    items: [{ id: '7', label: 'Seven', state: 'blocked' }],
    parts: [
      { id: 'ready', label: 'can start', value: 3, href: '#ready' },
      { id: 'date', label: 'a date', value: 6 },
    ],
  }

  test('an end holds squares and linked parts, all on the one tab stop', () => {
    const pressed: string[] = []
    const { getByRole, container } = render(
      belt({
        start: queuedEnd,
        onItemPress: (item, station) => pressed.push(`${station}/${item}`),
      }),
    )
    const root = getByRole('toolbar', { name: 'Way' })
    const link = getByRole('link', { name: /^3\s*can start$/ })
    expect(link.getAttribute('href')).toBe('#ready')
    expect(container.querySelector('[data-legend="date"] a')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Seven, cannot start yet' }))
    expect(pressed).toEqual(['queued/7'])

    getByRole('button', { name: '9 queued' }).focus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Seven, cannot start yet')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(link)
    expect(tabStops(root)).toEqual([link])
    fireEvent.keyDown(link, { key: 'ArrowRight' })
    expect(document.activeElement?.getAttribute('data-belt-item')).toBe('s:building')
  })

  test('outlines only the station or end that asks for it', () => {
    const { container } = render(
      belt({
        start: { ...queuedEnd, outlined: true },
        stations: stations.map((s) => ({ ...s, outlined: s.id === 'checking' })),
      }),
    )
    const outlined = [...container.querySelectorAll('[data-outlined]')]
    expect(outlined.map((el) => el.getAttribute('data-station'))).toEqual(['queued', 'checking'])
  })
})
