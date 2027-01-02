import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, jest, test } from 'bun:test'
import { InfoGlyph } from './info-hint'
import { bindContextTrigger, contextHandlers, LONG_PRESS_MS } from './context-trigger'

afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

describe('contextHandlers', () => {
  test("a right click in a definition's panel is the browser's, though the panel sits in the host", () => {
    let opened = 0
    const handlers = contextHandlers(() => ({
      onOpen: () => {
        opened += 1
      },
      disabled: false,
    }))
    render(
      <div data-testid="head">
        <span>Cycle</span>
        <InfoGlyph title="Cycle">Median filed to closed.</InfoGlyph>
      </div>,
    )
    screen.getByTestId('head').addEventListener('contextmenu', handlers.contextmenu)
    fireEvent.contextMenu(screen.getByText('Median filed to closed.'))
    expect(opened).toBe(0)
    fireEvent.contextMenu(screen.getByText('Cycle', { selector: '[data-testid="head"] > span' }))
    expect(opened).toBe(1)
  })

  test.each(['select-content', 'combobox-content', 'autocomplete-content', 'menu-content'])(
    "a right click in a popup is not the host's, though %s sits in it",
    (slot) => {
      let opened = 0
      const handlers = contextHandlers(() => ({
        onOpen: () => {
          opened += 1
        },
        disabled: false,
      }))
      render(
        <div data-testid="card">
          <div data-slot={slot}>
            <span>Berlin</span>
          </div>
        </div>,
      )
      screen.getByTestId('card').addEventListener('contextmenu', handlers.contextmenu)
      fireEvent.contextMenu(screen.getByText('Berlin'))
      expect(opened).toBe(0)
    },
  )
})

describe('a long press', () => {
  const finger = { touches: [{ clientX: 20, clientY: 20 }] }

  /** A link with a trigger, held until its menu has opened. */
  const hold = (): { link: HTMLElement; clicks: () => number; unbind: () => void } => {
    jest.useFakeTimers()
    let clicks = 0
    render(
      <a href="/invoice" data-testid="row">
        Invoice
      </a>,
    )
    const link = screen.getByTestId('row')
    link.addEventListener('click', (e) => {
      e.preventDefault()
      clicks += 1
    })
    const unbind = bindContextTrigger(
      link,
      contextHandlers(() => ({ onOpen: () => {}, disabled: false })),
    )
    fireEvent.touchStart(link, finger)
    jest.advanceTimersByTime(LONG_PRESS_MS)
    return { link, clicks: () => clicks, unbind }
  }

  test('released seconds later, is still no tap', () => {
    const { link, unbind } = hold()
    jest.advanceTimersByTime(3000)
    // A prevented touchend is what keeps the browser from making mouse events and a click of it.
    expect(fireEvent.touchEnd(link)).toBe(false)
    unbind()
  })

  test.each(['touchEnd', 'touchCancel'] as const)('swallows no click long after its %s', (end) => {
    const { link, clicks, unbind } = hold()
    jest.advanceTimersByTime(3000)
    fireEvent[end](link)
    jest.advanceTimersByTime(3000)
    fireEvent.click(link)
    expect(clicks()).toBe(1)
    unbind()
  })

  test('leaves the next press its click', () => {
    const { link, clicks, unbind } = hold()
    jest.advanceTimersByTime(3000)
    fireEvent.touchEnd(link)
    fireEvent.pointerDown(document.body)
    fireEvent.click(link)
    expect(clicks()).toBe(1)
    unbind()
  })
})
