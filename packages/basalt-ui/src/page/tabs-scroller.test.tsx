/**
 * `TabsScroller` keeps the selected tab whole when a late count widens it, and leaves a strip whose
 * selected tab the reader has scrolled away alone. The strip's geometry is a small model: each tab's
 * width is its `data-w`, the list's scroll offset moves every tab, and `scrollBy` clamps to the
 * overflow.
 */
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { settle } from '../../tests/support/settle'
import { TabsScroller } from './tabs-scroller'

const VIEW = 200

let scroll = 0

const tabsOf = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="tab"]')]
const list = (): HTMLElement => document.querySelector<HTMLElement>('[data-slot="tabs-list"]')!
const widthOf = (tab: HTMLElement): number => Number(tab.getAttribute('data-w'))
const total = (): number => tabsOf().reduce((sum, tab) => sum + widthOf(tab), 0)
const overflow = (): number => Math.max(0, total() - VIEW)

/** The tab's visible box in the strip's view: its left and right edges, from the scroll offset. */
function boxOf(tab: HTMLElement): { left: number; right: number } {
  const before = tabsOf()
    .slice(0, tabsOf().indexOf(tab))
    .reduce((sum, other) => sum + widthOf(other), 0)
  return { left: before - scroll, right: before - scroll + widthOf(tab) }
}

function model(el: HTMLElement): void {
  if (el.getAttribute('data-slot') !== 'tabs-list') return
  Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => VIEW })
  Object.defineProperty(el, 'scrollWidth', { configurable: true, get: () => total() })
  Object.defineProperty(el, 'scrollLeft', {
    configurable: true,
    get: () => scroll,
    set: (value: number) => {
      scroll = Math.min(Math.max(0, value), overflow())
    },
  })
  Object.defineProperty(el, 'scrollBy', {
    configurable: true,
    value: (options: ScrollToOptions = {}) => {
      el.scrollLeft = scroll + (options.left ?? 0)
    },
  })
}

let boxes: ReturnType<typeof spyOn> | undefined

beforeEach(() => {
  scroll = 0
  boxes = spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element,
  ) {
    const el = this as HTMLElement
    if (el.getAttribute('data-slot') === 'tabs-list') {
      return { left: 0, right: VIEW, top: 0, bottom: 40, width: VIEW, height: 40 } as DOMRect
    }
    if (el.getAttribute('role') === 'tab') {
      const { left, right } = boxOf(el)
      return { left, right, top: 0, bottom: 40, width: right - left, height: 40 } as DOMRect
    }
    if (el.getAttribute('data-badge') === 'count') {
      // The count is the last 16 px of its tab.
      const { right } = boxOf(el.closest<HTMLElement>('[role="tab"]')!)
      return { left: right - 16, right, top: 0, bottom: 40, width: 16, height: 40 } as DOMRect
    }
    return { left: 0, right: VIEW, top: 0, bottom: 40, width: VIEW, height: 40 } as DOMRect
  })
})

afterEach(() => {
  cleanup()
  boxes?.mockRestore()
})

function strip(width: number): void {
  render(
    <TabsScroller data-slot="page-bar-tabs">
      <div
        data-slot="tabs-list"
        ref={(el) => {
          if (el !== null) model(el)
        }}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <div
            key={n}
            role="tab"
            aria-selected={n === 5}
            tabIndex={-1}
            data-w={n === 5 ? width : 30}
            className="shrink-0"
          >
            {n === 5 ? 'Mail' : 'Tab ' + n}
            <span data-badge="count">{n}</span>
          </div>
        ))}
      </div>
    </TabsScroller>,
  )
}

/** The count arrives: the selected last tab grows and its label changes. */
function count(): void {
  tabsOf()[4]!.setAttribute('data-w', '90')
  tabsOf()[4]!.textContent = 'Mail 4'
}

/** The reader drags the strip to `to`. */
function drag(to: number): void {
  list().scrollLeft = to
  fireEvent.scroll(list())
}

describe('TabsScroller and a late count', () => {
  test('brings the selected last tab whole when its count widens it', async () => {
    strip(60)
    await settle()
    expect(boxOf(tabsOf()[4]!).right).toBeLessThanOrEqual(VIEW)
    count()
    await settle({ until: () => expect(boxOf(tabsOf()[4]!).right).toBe(VIEW) })
    expect(boxOf(tabsOf()[4]!).left).toBeGreaterThanOrEqual(0)
  })

  test('leaves a selected tab wider than the strip where it is', async () => {
    strip(260)
    await settle()
    expect(scroll).toBe(0)
  })

  test('leaves the strip where the reader scrolled the selected tab away', async () => {
    strip(120)
    await settle()
    drag(0)
    count()
    await settle()
    expect(scroll).toBe(0)
  })

  test('marks the start edge only while tabs sit behind it', async () => {
    strip(100)
    await settle()
    const home = document.querySelector('[data-slot="page-bar-tabs"]')!
    drag(20)
    await settle({ until: () => expect(home.hasAttribute('data-more-left')).toBe(true) })
    drag(0)
    await settle({ until: () => expect(home.hasAttribute('data-more-left')).toBe(false) })
  })

  test('hides a count an edge of the strip cuts', async () => {
    strip(100)
    await settle()
    const hidden = (): boolean[] =>
      tabsOf().map((tab) => tab.querySelector('[data-badge]')!.hasAttribute('data-cut'))
    // Five tabs of 30, 30, 30, 30 and 100 in a view of 200: scrolled to its end, 20 px.
    drag(20)
    await settle({ until: () => expect(hidden()).toEqual([true, false, false, false, false]) })
    // At the start the last 20 px of the last tab, and so its count, are past the end.
    drag(0)
    await settle({ until: () => expect(hidden()).toEqual([false, false, false, false, true]) })
  })

  test('keeps the selected tab whole after a scroll that left it in view', async () => {
    strip(100)
    await settle()
    drag(20)
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[0]!.setAttribute('data-w', '50')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle({ until: () => expect(boxOf(tabsOf()[4]!).right).toBe(VIEW) })
  })
})
