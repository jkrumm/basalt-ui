import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { RemotePad, remotePadParts } from './remote-pad'
import type { RemotePadProps } from './remote-pad'

const dpad: RemotePadProps['dpad'] = {
  up: { key: 'up', label: 'Up' },
  left: { key: 'left', label: 'Left' },
  select: { key: 'select', label: 'Select' },
  right: { key: 'right', label: 'Right' },
  down: { key: 'down', label: 'Down' },
}
const rows: NonNullable<RemotePadProps['rows']> = [
  [
    { key: 'back', label: 'Back' },
    { key: 'play', label: 'Play or pause', icon: <svg /> },
  ],
]

let sent: string[] = []
const pad = (props: Partial<RemotePadProps> = {}) => (
  <RemotePad
    aria-label="TV remote"
    dpad={dpad}
    rows={rows}
    onKey={(key) => sent.push(key)}
    {...props}
  />
)

beforeEach(() => {
  sent = []
  jest.useFakeTimers()
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

const wait = (ms: number): void => {
  act(() => {
    jest.advanceTimersByTime(ms)
  })
}

describe('remote-pad', () => {
  test('is a named group whose keys are named, icon or not', () => {
    const { getByRole } = render(pad())
    expect(getByRole('group', { name: 'TV remote' })).toBeDefined()
    for (const name of ['Up', 'Left', 'Select', 'Right', 'Down', 'Back', 'Play or pause']) {
      expect(getByRole('button', { name })).toBeDefined()
    }
    expect(getByRole('button', { name: 'Up' }).textContent).toBe('')
    expect(getByRole('button', { name: 'Back' }).textContent).toBe('Back')
  })

  test('every press reaches the one handler, three presses three times', () => {
    const { getByRole } = render(pad())
    fireEvent.click(getByRole('button', { name: 'Up' }))
    fireEvent.click(getByRole('button', { name: 'Back' }))
    fireEvent.click(getByRole('button', { name: 'Back' }))
    fireEvent.click(getByRole('button', { name: 'Back' }))
    expect(sent).toEqual(['up', 'back', 'back', 'back'])
  })

  test('a held arrow repeats and the click that ends the hold presses nothing', () => {
    const { getByRole } = render(pad())
    const up = getByRole('button', { name: 'Up' })
    fireEvent.pointerDown(up, { button: 0 })
    wait(399)
    expect(sent).toEqual([])
    wait(1 + 150 * 2)
    expect(sent).toEqual(['up', 'up', 'up'])
    fireEvent.pointerUp(up)
    fireEvent.click(up, { detail: 1 })
    wait(1000)
    expect(sent).toEqual(['up', 'up', 'up'])
    // The next tap is a press again.
    fireEvent.pointerDown(up, { button: 0 })
    fireEvent.pointerUp(up)
    fireEvent.click(up, { detail: 1 })
    expect(sent).toHaveLength(4)
  })

  test('a cancelled or abandoned hold stops', () => {
    const { getByRole } = render(pad())
    const down = getByRole('button', { name: 'Down' })
    fireEvent.pointerDown(down, { button: 0 })
    fireEvent.pointerCancel(down)
    wait(1000)
    fireEvent.pointerDown(down, { button: 0 })
    fireEvent.pointerLeave(down)
    wait(1000)
    expect(sent).toEqual([])
  })

  test('select and a row key do not repeat unless asked', () => {
    const { getByRole } = render(pad())
    for (const name of ['Select', 'Back']) {
      fireEvent.pointerDown(getByRole('button', { name }), { button: 0 })
      wait(1000)
      fireEvent.pointerUp(getByRole('button', { name }))
    }
    expect(sent).toEqual([])
    cleanup()
    const view = render(pad({ rows: [[{ key: 'louder', label: 'Vol +', repeat: true }]] }))
    fireEvent.pointerDown(view.getByRole('button', { name: 'Vol +' }), { button: 0 })
    wait(400)
    expect(sent).toEqual(['louder'])
  })

  test('another pointer lifting does not end a hold', () => {
    const { getByRole } = render(pad())
    const up = getByRole('button', { name: 'Up' })
    fireEvent.pointerDown(up, { button: 0, pointerId: 1 })
    fireEvent.pointerUp(document.body, { pointerId: 2 })
    wait(400)
    expect(sent).toEqual(['up'])
    fireEvent.pointerUp(document.body, { pointerId: 1 })
    wait(1000)
    expect(sent).toEqual(['up'])
  })

  test('a held Enter repeats only a repeating key', () => {
    const { getByRole } = render(pad())
    // false: the default, which is the native repeated click, is refused.
    expect(
      fireEvent.keyDown(getByRole('button', { name: 'Select' }), { key: 'Enter', repeat: true }),
    ).toBe(false)
    expect(
      fireEvent.keyDown(getByRole('button', { name: 'Up' }), { key: 'Enter', repeat: true }),
    ).toBe(true)
  })

  test('a pad disabled or removed mid-hold stops pressing', () => {
    const view = render(pad())
    fireEvent.pointerDown(view.getByRole('button', { name: 'Up' }), { button: 0 })
    view.rerender(pad({ disabled: true }))
    wait(1000)
    expect(sent).toEqual([])
    view.rerender(pad())
    fireEvent.pointerDown(view.getByRole('button', { name: 'Up' }), { button: 0 })
    view.unmount()
    wait(1000)
    expect(sent).toEqual([])
  })

  test('the key size draws the phone remote: 64 px arrows, a round 80 px select, 56 px row keys', () => {
    const { getByRole } = render(pad({ size: 'key' }))
    for (const name of ['Up', 'Left', 'Right', 'Down']) {
      expect(getByRole('button', { name }).className).toContain('size-16')
    }
    const select = getByRole('button', { name: 'Select' }).className
    expect(select).toContain('size-20')
    expect(select).toContain('rounded-full')
    expect(getByRole('button', { name: 'Back' }).className).toContain('h-14')
    expect(getByRole('button', { name: 'Back' }).className).toContain('w-full')
  })

  test("the key size stacks an iconed key's word under its icon and keeps arrows bare", () => {
    const { getByRole } = render(pad({ size: 'key' }))
    const play = getByRole('button', { name: 'Play or pause' })
    expect(play.textContent).toBe('Play or pause')
    expect(play.className).toContain('flex-col')
    expect(getByRole('button', { name: 'Up' }).textContent).toBe('')
    expect(getByRole('button', { name: 'Up' }).getAttribute('aria-label')).toBe('Up')
  })

  test('the default size keeps the compact keys', () => {
    const { getByRole } = render(pad())
    expect(getByRole('button', { name: 'Up' }).className).not.toContain('size-16')
    expect(getByRole('button', { name: 'Back' }).className).not.toContain('h-14')
    expect(getByRole('button', { name: 'Play or pause' }).textContent).toBe('')
  })

  test('a held arrow repeats at the key size too', () => {
    const { getByRole } = render(pad({ size: 'key' }))
    fireEvent.pointerDown(getByRole('button', { name: 'Up' }), { button: 0 })
    wait(400)
    expect(sent).toEqual(['up'])
  })

  test('server render keeps the slots', () => {
    const html = renderToString(pad())
    for (const part of remotePadParts) expect(html).toContain(`data-slot="${part}"`)
  })
})
