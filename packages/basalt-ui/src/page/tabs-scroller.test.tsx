/**
 * `TabsScroller` keeps the selected tab whole when a late count widens it, and leaves a strip the
 * reader has scrolled alone. The strip's geometry is a small model: each tab's width is its
 * `data-w`, the list's scroll offset moves every tab, and `scrollBy` clamps to the overflow.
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
          </div>
        ))}
      </div>
    </TabsScroller>,
  )
}

describe('TabsScroller and a late count', () => {
  test('brings the selected last tab whole when its count widens it', async () => {
    strip(60)
    await settle()
    expect(boxOf(tabsOf()[4]!).right).toBeLessThanOrEqual(VIEW)
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle({ until: () => expect(boxOf(tabsOf()[4]!).right).toBe(VIEW) })
    expect(boxOf(tabsOf()[4]!).left).toBeGreaterThanOrEqual(0)
  })

  test('leaves a selected tab wider than the strip where it is', async () => {
    strip(260)
    await settle()
    expect(scroll).toBe(0)
  })

  test('leaves the strip alone while focus is on another tab', async () => {
    strip(60)
    await settle()
    tabsOf()[1]!.focus()
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle()
    expect(scroll).toBe(0)
  })

  test('leaves the strip alone once the reader moved focus to another tab and left it', async () => {
    strip(60)
    await settle()
    tabsOf()[1]!.focus()
    tabsOf()[1]!.blur()
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle()
    expect(scroll).toBe(0)
  })

  test('leaves the strip alone while focus is on the selected tab', async () => {
    strip(60)
    await settle()
    tabsOf()[4]!.focus()
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle()
    expect(scroll).toBe(0)
  })

  test('reveals the selected tab once focus leaves the strip', async () => {
    strip(60)
    await settle()
    tabsOf()[4]!.focus()
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle()
    expect(scroll).toBe(0)
    tabsOf()[4]!.blur()
    await settle({ until: () => expect(boxOf(tabsOf()[4]!).right).toBe(VIEW) })
  })

  test('leaves the strip where the reader scrolled it', async () => {
    strip(60)
    await settle()
    fireEvent.wheel(list(), { deltaX: 40 })
    tabsOf()[4]!.setAttribute('data-w', '90')
    tabsOf()[4]!.textContent = 'Mail 4'
    await settle()
    expect(scroll).toBe(0)
  })
})
