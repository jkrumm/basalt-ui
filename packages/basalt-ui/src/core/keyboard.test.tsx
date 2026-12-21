import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, jest } from 'bun:test'
import { isTextField, useKeyboardInset } from './keyboard'

beforeEach(() => void jest.useFakeTimers())
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

/** A `matchMedia` whose only live query is the coarse pointer. */
function pointer(coarse: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: coarse && query === '(pointer: coarse)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia
}

function Host() {
  useKeyboardInset()
  return (
    <div data-testid="host">
      <input aria-label="Name" />
      <input type="checkbox" aria-label="Agree" />
      <input readOnly aria-label="Fixed" />
      <div data-side="bottom" data-align="start">
        <input aria-label="Search" />
      </div>
    </div>
  )
}

const host = (): HTMLElement => document.documentElement
/** Runs `move`, then the hook's zero-delay sync on the faked clock. */
const synced = (move: () => void): void =>
  act(() => {
    move()
    jest.advanceTimersByTime(1)
  })
const focus = (label: string): void =>
  synced(() => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!.focus())

describe('isTextField', () => {
  test('a writable text input, a textarea and an editable region raise a keyboard; the rest do not', () => {
    const make = (html: string): Element => {
      const div = document.createElement('div')
      div.innerHTML = html
      return div.firstElementChild!
    }
    expect(isTextField(make('<input type="email">'))).toBe(true)
    expect(isTextField(make('<textarea></textarea>'))).toBe(true)
    expect(isTextField(make('<input type="checkbox">'))).toBe(false)
    expect(isTextField(make('<input type="range">'))).toBe(false)
    expect(isTextField(make('<input readonly>'))).toBe(false)
    expect(isTextField(make('<button></button>'))).toBe(false)
    expect(isTextField(null)).toBe(false)
  })
})

describe('useKeyboardInset', () => {
  let visual: unknown
  beforeEach(() => {
    visual = window.visualViewport
  })
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { value: visual, configurable: true })
  })

  test('a coarse pointer: focus in a text field sets data-keyboard, blur clears it', () => {
    pointer(true)
    render(<Host />)
    expect(host().hasAttribute('data-keyboard')).toBe(false)
    focus('Name')
    expect(host().hasAttribute('data-keyboard')).toBe(true)
    synced(() => (document.activeElement as HTMLElement).blur())
    expect(host().hasAttribute('data-keyboard')).toBe(false)
  })

  test('a search field inside an anchored popup leaves the page as it is', () => {
    pointer(true)
    render(<Host />)
    focus('Search')
    expect(host().hasAttribute('data-keyboard')).toBe(false)
  })

  test('a checkbox or a read-only input raises no keyboard', () => {
    pointer(true)
    render(<Host />)
    focus('Agree')
    expect(host().hasAttribute('data-keyboard')).toBe(false)
    focus('Fixed')
    expect(host().hasAttribute('data-keyboard')).toBe(false)
  })

  test('a fine pointer never sets it', () => {
    pointer(false)
    render(<Host />)
    focus('Name')
    expect(host().hasAttribute('data-keyboard')).toBe(false)
  })

  test('a keyboard covering the visual viewport writes no inset: the shell is never padded by it', () => {
    Object.defineProperty(window, 'visualViewport', {
      value: {
        height: document.documentElement.clientHeight - 300,
        offsetTop: 0,
        addEventListener: () => {},
        removeEventListener: () => {},
      },
      configurable: true,
    })
    pointer(true)
    render(<Host />)
    focus('Name')
    expect(host().hasAttribute('data-keyboard')).toBe(true)
    expect(host().style.getPropertyValue('--basalt-keyboard-inset')).toBe('')
  })
})
