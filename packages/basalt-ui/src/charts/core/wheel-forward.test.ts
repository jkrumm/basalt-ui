/**
 * A wheel turn over the tooltip reaches the chart's scroller (Issue 7322): the tooltip is fixed and in
 * the top layer, so the browser sends the turn to the viewport instead.
 */
import { describe, expect, test } from 'bun:test'
import { forwardWheel } from './wheel-forward'

function scroller(): { main: HTMLElement; chart: HTMLElement; tip: HTMLElement } {
  const main = document.createElement('main')
  main.style.overflowY = 'auto'
  const chart = document.createElement('div')
  main.append(chart)
  const tip = document.createElement('div')
  document.body.append(main, tip)
  // happy-dom has no layout: the scroller reports room for 400 px of content.
  Object.defineProperty(main, 'scrollHeight', { value: 1000, configurable: true })
  Object.defineProperty(main, 'clientHeight', { value: 600, configurable: true })
  return { main, chart, tip }
}

function wheel(init: WheelEventInit): WheelEvent {
  return new WheelEvent('wheel', { cancelable: true, ...init })
}

describe('forwardWheel', () => {
  test("scrolls the chart's scroller and cancels the turn", () => {
    const { main, chart, tip } = scroller()
    const event = wheel({ deltaY: 120 })
    forwardWheel(event, tip, chart)
    expect(main.scrollTop).toBe(120)
    expect(event.defaultPrevented).toBe(true)
  })

  test('a diagonal turn splits: a sideways strip takes x, the shell takes y', () => {
    const { main, chart, tip } = scroller()
    const strip = document.createElement('div')
    strip.style.overflowX = 'auto'
    Object.defineProperty(strip, 'scrollWidth', { value: 900, configurable: true })
    Object.defineProperty(strip, 'clientWidth', { value: 300, configurable: true })
    main.append(strip)
    strip.append(chart)
    const event = wheel({ deltaX: 40, deltaY: 30 })
    forwardWheel(event, tip, chart)
    expect(strip.scrollLeft).toBe(40)
    expect(main.scrollTop).toBe(30)
    expect(event.defaultPrevented).toBe(true)
  })

  test('an axis no element takes goes to the document, and the turn is cancelled once', () => {
    const strip = document.createElement('div')
    strip.style.overflowX = 'auto'
    Object.defineProperty(strip, 'scrollWidth', { value: 900, configurable: true })
    Object.defineProperty(strip, 'clientWidth', { value: 300, configurable: true })
    const chart = document.createElement('div')
    const tip = document.createElement('div')
    strip.append(chart)
    document.body.append(strip, tip)
    const scrolled: ScrollToOptions[] = []
    const real = window.scrollBy
    window.scrollBy = ((options: ScrollToOptions) => void scrolled.push(options)) as typeof real
    const event = wheel({ deltaX: 40, deltaY: 30 })
    try {
      forwardWheel(event, tip, chart)
    } finally {
      window.scrollBy = real
    }
    expect(strip.scrollLeft).toBe(40)
    expect(scrolled).toEqual([{ left: 0, top: 30, behavior: 'instant' }])
    expect(event.defaultPrevented).toBe(true)
  })

  test('with no element to take the turn the browser keeps it', () => {
    const chart = document.createElement('div')
    const tip = document.createElement('div')
    document.body.append(chart, tip)
    const event = wheel({ deltaY: 30 })
    forwardWheel(event, tip, chart)
    expect(event.defaultPrevented).toBe(false)
  })

  test('a line-mode turn counts 16 px a line', () => {
    const { main, chart, tip } = scroller()
    forwardWheel(wheel({ deltaY: 3, deltaMode: 1 }), tip, chart)
    expect(main.scrollTop).toBe(48)
  })

  test('leaves the turn alone at the end of the range', () => {
    const { main, chart, tip } = scroller()
    main.scrollTop = 400
    const event = wheel({ deltaY: 120 })
    forwardWheel(event, tip, chart)
    expect(main.scrollTop).toBe(400)
    expect(event.defaultPrevented).toBe(false)
  })

  test('a pinch-zoom turn (ctrl) is not forwarded', () => {
    const { main, chart, tip } = scroller()
    const event = wheel({ deltaY: 120 })
    // happy-dom drops `ctrlKey` from the init.
    Object.defineProperty(event, 'ctrlKey', { value: true })
    forwardWheel(event, tip, chart)
    expect(main.scrollTop).toBe(0)
  })

  test('without a chart or a scroller it does nothing', () => {
    const { chart, tip } = scroller()
    const bare = document.createElement('div')
    document.body.append(bare)
    const event = wheel({ deltaY: 120 })
    forwardWheel(event, tip, undefined)
    forwardWheel(event, tip, bare)
    expect(event.defaultPrevented).toBe(false)
    expect(chart.isConnected).toBe(true)
  })
})
