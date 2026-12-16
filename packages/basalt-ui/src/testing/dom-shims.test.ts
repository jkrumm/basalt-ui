/** `installDomShims`: idempotent, fills the gaps, and refuses a runtime it does not know. */
import { describe, expect, spyOn, test } from 'bun:test'
import { inspect } from 'node:util'

import { domRunner, installDomShims } from './dom-shims'

const NAMES = ['ResizeObserver', 'IntersectionObserver', 'matchMedia', 'PointerEvent'] as const

const snapshot = (): unknown[] => [
  ...NAMES.map((name) => (globalThis as Record<string, unknown>)[name]),
  ...NAMES.map((name) => (window as unknown as Record<string, unknown>)[name]),
  window.scrollTo,
  Element.prototype.scrollTo,
  Element.prototype.scrollIntoView,
]

describe('installDomShims', () => {
  test('runs under a supported runner', () => {
    expect(['jsdom', 'happy-dom']).toContain(domRunner() ?? 'none')
  })

  test('the jsdom lane really runs jsdom', () => {
    const expected = process.env['BASALT_EXPECT_DOM']
    if (expected !== undefined) expect(domRunner() as string).toBe(expected)
  })

  test('installs every API a Base UI mount touches', () => {
    installDomShims()
    for (const name of NAMES)
      expect(typeof (globalThis as Record<string, unknown>)[name]).toBe('function')
    expect(typeof window.scrollTo).toBe('function')
    expect(typeof Element.prototype.scrollIntoView).toBe('function')
    // happy-dom evaluates the query itself; the shim answers `false`. Either way it returns a list.
    expect(typeof window.matchMedia('(min-width: 1px)').matches).toBe('boolean')
    const observer = new ResizeObserver(() => {})
    observer.observe(document.body)
    observer.disconnect()
  })

  test('a second call leaves the globals unchanged', () => {
    installDomShims()
    const first = snapshot()
    installDomShims()
    const second = snapshot()
    expect(second).toHaveLength(first.length)
    second.forEach((value, i) => expect(value).toBe(first[i]))
  })

  test('PointerEvent carries the pointer fields', () => {
    installDomShims()
    const event = new PointerEvent('pointerdown', { pointerType: 'touch', pointerId: 7 })
    expect(event.pointerType).toBe('touch')
    expect(event.pointerId).toBe(7)
    expect(event).toBeInstanceOf(MouseEvent)
  })

  test('a DOM node inspects as one line, so a failed matcher never prints the state behind it', () => {
    installDomShims()
    const seats = document.createElement('div')
    seats.id = 'seat-list'
    seats.setAttribute('data-testid', 'seats')
    Object.assign(seats, { fiber: { deep: { state: 'x' } } })
    const printed = inspect(seats)
    expect(printed).toContain('<div id="seat-list" data-testid="seats">')
    expect(printed).not.toContain('\n')
    expect(printed).not.toContain('fiber')
    expect(inspect(document)).not.toContain('\n')
  })

  test('lists, events, the window and a style declaration inspect as one line too', () => {
    installDomShims()
    document.body.innerHTML = '<div></div><div></div>'
    expect(inspect(document.querySelectorAll('div'))).toBe('[NodeList of 2]')
    expect(inspect(document.getElementsByTagName('div'))).toBe('[HTMLCollection of 2]')
    expect(inspect(new Event('click'))).toBe('[Event]')
    expect(inspect(new MouseEvent('click'))).toBe('[MouseEvent]')
    expect(inspect(window)).toBe('[Window]')
    expect(inspect(document.body.style)).toMatch(/^\[CSSStyle\w+\]$/)
  })

  test('the Popover API exists and its calls do not throw', () => {
    installDomShims()
    const panel = document.createElement('div')
    document.body.append(panel)
    expect(() => {
      panel.showPopover()
      panel.hidePopover()
      panel.togglePopover()
    }).not.toThrow()
    panel.remove()
  })

  test('scrollTo does not log "not implemented"', () => {
    installDomShims()
    const spy = spyOn(console, 'error').mockImplementation(() => {})
    try {
      window.scrollTo(0, 10)
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })
})
