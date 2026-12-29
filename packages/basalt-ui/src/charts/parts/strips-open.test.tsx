/**
 * `Strips`: a dot is chosen (click, Enter) and offers its actions (right click, the menu key), and a
 * row can be drawn with its dots alone.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { act, useEffect } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../focus'
import type { ChartFocus } from '../focus'
import { Strips } from './strips'
import type { StripsProps } from './strips'
import { settle } from '../../../tests/support/settle'

type Value = { row: string; v: number }
const DATA: readonly Value[] = [
  { row: 'a', v: 5 },
  { row: 'a', v: 40 },
  { row: 'a', v: 90 },
]

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

async function mount(node: ReactElement): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  // The dot menu is its own chunk: loaded before the chart asks, so one settle draws it.
  await import('../../core/point-menu')
  await act(async () => root?.render(node))
  await settle()
  return el
}

let handle: ChartFocus<Value> | undefined
function Page(props: Partial<StripsProps<Value>>): ReactElement {
  const focus = useChartFocus(DATA, { announce: (d) => `${d.v}`, pinBy: (d) => `${d.v}` })
  useEffect(() => {
    handle = focus
  })
  return (
    <Strips<Value>
      label="Times"
      data={DATA}
      getRow={(d) => d.row}
      getValue={(d) => d.v}
      focus={focus}
      {...props}
    />
  )
}

const dotAt = (el: HTMLElement, i: number): { clientX: number; clientY: number } => {
  const circle = el.querySelectorAll('circle[data-ts-key^="dots"]')[i] as Element
  return {
    clientX: Number(circle.getAttribute('cx')),
    clientY: Number(circle.getAttribute('cy')),
  }
}
const fire = (target: Element, event: Event) =>
  act(async () => {
    target.dispatchEvent(event)
  })
const click = (el: HTMLElement, at: { clientX: number; clientY: number }) =>
  fire(el.querySelector('svg') as Element, new MouseEvent('click', { bubbles: true, ...at }))
const contextmenu = async (el: HTMLElement, at: { clientX: number; clientY: number }) => {
  const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, ...at })
  await fire(el.querySelector('svg') as Element, event)
  return event.defaultPrevented
}
const key = (el: HTMLElement, name: string, shiftKey = false) =>
  fire(
    el.querySelector('[data-chart-focus]') as Element,
    new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }),
  )
const menu = (el: HTMLElement) =>
  [...el.querySelectorAll('[data-slot="point-menu"] button')].map((b) => b.textContent)

describe('Strips select', () => {
  test('a click on a dot hands over its datum and pins it; blank ground is null', async () => {
    const chosen: (Value | null)[] = []
    const el = await mount(<Page selection={{ selected: null, onSelect: (d) => chosen.push(d) }} />)
    await click(el, dotAt(el, 1))
    expect(chosen).toEqual([DATA[1] as Value])
    expect(handle?.pinned).toBe(1)
    await click(el, { clientX: 0, clientY: 0 })
    expect(chosen.at(-1)).toBeNull()
  })

  test('Enter chooses the dot the keys are on', async () => {
    const chosen: (Value | null)[] = []
    const el = await mount(<Page selection={{ selected: null, onSelect: (d) => chosen.push(d) }} />)
    await key(el, 'ArrowRight')
    await key(el, 'Enter')
    expect(chosen).toEqual([DATA[0] as Value])
    expect(handle?.pinned).toBe(0)
  })

  test('a click pins with no selection given', async () => {
    const el = await mount(<Page />)
    await click(el, dotAt(el, 2))
    expect(handle?.pinned).toBe(2)
  })

  test('the selected dot takes a ring', async () => {
    const el = await mount(<Page selection={{ selected: DATA[1] as Value, onSelect: () => {} }} />)
    expect(el.querySelectorAll('circle[data-ts-key^="selection"]').length).toBe(1)
  })
})

describe('Strips actions', () => {
  const ran: number[] = []
  const actions = [{ id: 'open', label: 'Open change', run: (d: Value) => void ran.push(d.v) }]

  test('a right click on a dot offers its actions and runs them on its datum', async () => {
    const el = await mount(<Page actions={actions} />)
    expect(await contextmenu(el, dotAt(el, 2))).toBe(true)
    expect(menu(el)).toEqual(['Open change'])
    await fire(
      el.querySelector('[data-slot="point-menu"] button') as Element,
      new MouseEvent('click', { bubbles: true }),
    )
    expect(ran).toEqual([90])
  })

  test('blank ground keeps the browser menu', async () => {
    const el = await mount(<Page actions={actions} />)
    expect(await contextmenu(el, { clientX: 0, clientY: 0 })).toBe(false)
    expect(menu(el)).toEqual([])
  })

  test('Shift+F10 offers the focused dot its actions', async () => {
    const el = await mount(<Page actions={actions} />)
    await key(el, 'ArrowRight')
    await key(el, 'F10', true)
    expect(menu(el)).toEqual(['Open change'])
  })
})

describe('Strips stats', () => {
  const five: readonly Value[] = [1, 2, 3, 4, 5].flatMap((v) => [
    { row: 'a', v },
    { row: 'b', v },
  ])
  test('a row without stats is its dots alone', async () => {
    const el = await mount(<Page data={five} focus={undefined} stats={(row) => row === 'a'} />)
    expect(el.querySelectorAll('rect[data-ts-key^="middle-half"]').length).toBe(1)
    expect(el.querySelectorAll('rect[data-ts-key^="median"]').length).toBe(1)
    expect(el.querySelectorAll('circle[data-ts-key^="dots"]').length).toBe(10)
  })
})
