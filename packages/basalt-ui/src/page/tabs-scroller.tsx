/**
 * The page bar's tabs home. The tabs stay on the band's one line and scroll sideways; from the
 * `regular` container tier an arrow sits on each edge of the tab list that has more behind it, so a
 * mouse without a sideways wheel reaches every tab. Below that tier a finger scrolls, and the end
 * fades so a cut tab reads as more. The arrows are for a pointer alone: the arrow keys of the tab
 * list already walk every tab into view.
 */
import { useRef, useState } from 'react'
import type { FocusEvent, PointerEvent, ReactElement, ReactNode, TouchEvent } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { cn } from '../core/cn'
import { buttonVariants } from '../ui/button'

/** The edges of the tab list with tabs behind them, as offsets into the home; `null`: none. */
type Cut = { left: number | null; right: number | null }

const WHOLE: Cut = { left: null, right: null }

/** The share of the list's width one press moves, so the tab that was cut stays in view. */
const STEP = 0.75

const listOf = (home: HTMLElement): HTMLElement | null =>
  home.querySelector<HTMLElement>('[data-slot="tabs-list"]')

const px = (length: string): number => Number.parseFloat(length) || 0

function measure(home: HTMLElement): Cut {
  const list = listOf(home)
  if (list === null || list.scrollWidth - list.clientWidth <= 1) return WHOLE
  const box = list.getBoundingClientRect()
  const origin = home.getBoundingClientRect().left
  // `scrollLeft` runs from 0 down to the negative overflow in a right-to-left list.
  const rtl = getComputedStyle(list).direction === 'rtl'
  const from = rtl ? list.scrollWidth - list.clientWidth + list.scrollLeft : list.scrollLeft
  return {
    left: from > 1 ? box.left - origin : null,
    right: from + list.clientWidth < list.scrollWidth - 1 ? box.right - origin : null,
  }
}

/**
 * Brings the selected tab whole into the window the list shows past its scroll padding, the nearer
 * edge first. A tab wider than that window stays where it is: scrolling it either way would only
 * move the cut from one edge to the other. Focus inside the strip wins: the reader's own focus is
 * not scrolled away from.
 */
function reveal(list: HTMLElement, home: HTMLElement): void {
  const tab = home.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
  if (tab === null || home.contains(document.activeElement)) return
  const style = getComputedStyle(list)
  const view = list.getBoundingClientRect()
  // The end padding and the scroll padding both keep a tab clear of the arrow or the fade.
  const left = view.left + Math.max(px(style.scrollPaddingLeft), px(style.paddingLeft))
  const right = view.right - Math.max(px(style.scrollPaddingRight), px(style.paddingRight))
  const own = tab.getBoundingClientRect()
  if (own.width > right - left) return
  const cutLeft = own.left - left
  const cutRight = own.right - right
  const shift = cutLeft < 0 ? cutLeft : Math.max(cutRight, 0)
  if (shift !== 0) list.scrollBy?.({ left: shift, behavior: 'instant' })
}

function Arrow({
  side,
  at,
  onClick,
}: {
  side: 'left' | 'right'
  at: number
  onClick: () => void
}): ReactElement {
  return (
    <span
      data-slot="page-bar-tabs-arrow"
      data-side={side}
      className={cn(
        'absolute inset-y-0 flex items-center @max-regular:hidden',
        // Written out: the gradient utilities add their custom properties to every page's sheet.
        side === 'left'
          ? 'bg-[linear-gradient(to_right,var(--basalt-surface)_55%,transparent)] pr-6'
          : '-translate-x-full bg-[linear-gradient(to_left,var(--basalt-surface)_55%,transparent)] pl-6',
      )}
      style={{ left: at }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className={buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' })}
        onClick={onClick}
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="none">
          <path
            d={side === 'left' ? 'M10 4L6 8l4 4' : 'M6 4l4 4-4 4'}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </span>
  )
}

export function TabsScroller({
  children,
  'data-slot': slot,
}: {
  children: ReactNode
  /** Written by the bar, where the docs generator reads the bar's slots. */
  'data-slot': string
}): ReactElement {
  const [home, setHome] = useState<HTMLDivElement | null>(null)
  const [cut, setCut] = useState<Cut>(WHOLE)
  // Once the reader has scrolled the strip it is theirs: the selected tab is not brought back.
  const touched = useRef(false)

  useIsomorphicLayoutEffect(() => {
    if (home === null) return undefined
    const read = (): void => {
      const next = measure(home)
      setCut((last) => (last.left === next.left && last.right === next.right ? last : next))
    }
    // Only a change of the tabs or the strip reveals the selected tab. A scroll never does, so a
    // reveal's own scroll, or the reader's, is not pulled back.
    const settle = (): void => {
      const list = listOf(home)
      if (list !== null && !touched.current) reveal(list, home)
      read()
    }
    settle()
    // The tabs and their counts arrive after the first paint, and scroll does not bubble.
    const mutations = new MutationObserver(settle)
    mutations.observe(home, { childList: true, subtree: true, characterData: true })
    const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(settle)
    sizes?.observe(home)
    home.addEventListener('scroll', read, { capture: true, passive: true })
    // Focus leaving the strip is a change too: a count that widened the selected tab while focus was
    // in the strip is revealed then.
    const leave = (event: Event): void => {
      const next = (event as globalThis.FocusEvent).relatedTarget
      if (!(next instanceof Node) || !home.contains(next)) settle()
    }
    home.addEventListener('focusout', leave)
    // A DOM shim has a `fonts` set with no `ready`.
    void document.fonts?.ready?.then(settle)
    return () => {
      mutations.disconnect()
      sizes?.disconnect()
      home.removeEventListener('scroll', read, { capture: true })
      home.removeEventListener('focusout', leave)
    }
  }, [home])

  const touch = (): void => {
    touched.current = true
  }

  // A press or a touch on the strip itself; the rest of the bar (a page scroll, a control) is not the strip.
  const onStripInput = (event: PointerEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>): void => {
    if (
      event.target instanceof Node &&
      home?.querySelector('[data-slot="tabs-list"]')?.contains(event.target)
    )
      touch()
  }

  // Focus moved to another tab is the reader moving the strip; the selected tab taking focus is not.
  const focusMoved = (event: FocusEvent<HTMLDivElement>): void => {
    if (event.target instanceof Element && event.target.getAttribute('aria-selected') !== 'true')
      touch()
  }

  const step = (way: -1 | 1): void => {
    touch()
    const list = home === null ? null : listOf(home)
    list?.scrollBy({ left: way * list.clientWidth * STEP })
  }

  return (
    <div
      ref={setHome}
      data-slot={slot}
      onPointerDown={onStripInput}
      onWheel={(event) => {
        if (event.deltaX !== 0) touch()
      }}
      onTouchStart={onStripInput}
      onFocus={focusMoved}
      // The list keeps an arrow's width as scroll padding, so a tab the keys reach is not under one;
      // below `regular` it keeps the fade's width free at its end instead.
      className="relative flex min-w-0 shrink-[999] @regular:min-w-32 @regular:[&_[data-slot=tabs-list]]:scroll-px-12 @max-regular:mask-[linear-gradient(to_right,black_calc(100%-1rem),transparent)] @max-regular:[&_[data-slot=tabs-list]]:pe-4"
    >
      {children}
      {cut.left !== null && (
        <Arrow
          side="left"
          at={cut.left}
          onClick={() => {
            step(-1)
          }}
        />
      )}
      {cut.right !== null && (
        <Arrow
          side="right"
          at={cut.right}
          onClick={() => {
            step(1)
          }}
        />
      )}
    </div>
  )
}
