/**
 * The page bar's tabs home. The tabs stay on the band's one line and scroll sideways; from the
 * `regular` container tier an arrow sits on each edge of the tab list that has more behind it, so a
 * mouse without a sideways wheel reaches every tab. Below that tier a finger scrolls, and each edge
 * with tabs behind it fades so a cut tab reads as more. The fade is on the tab list, so a control
 * beside it, or in a custom slot, keeps its focus ring and its end. A count an edge would cut is not drawn. The arrows are for a pointer alone: the arrow keys of the tab
 * list already walk every tab into view.
 */
import { useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { cn } from '../core/cn'
import { revealShift, stripWindow } from '../core/reveal-in-strip'
import { buttonVariants } from '../ui/button'

/** The edges of the tab list with tabs behind them, as offsets into the home; `null`: none. */
type Cut = { left: number | null; right: number | null }

const WHOLE: Cut = { left: null, right: null }

/** The share of the list's width one press moves, so the tab that was cut stays in view. */
const STEP = 0.75

const listOf = (home: HTMLElement): HTMLElement | null =>
  home.querySelector<HTMLElement>('[data-slot="tabs-list"]')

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
 * Marks each count that an edge of the strip would cut, so it draws whole or not at all: a half
 * count reads as another number. An edge with tabs behind it keeps the list's padding, or scroll
 * padding, free for its fade or arrow.
 */
function markCounts(list: HTMLElement, cut: Cut): void {
  const view = list.getBoundingClientRect()
  const clear = stripWindow(list)
  const left = cut.left === null ? view.left : clear.left
  const right = cut.right === null ? view.right : clear.right
  for (const count of list.querySelectorAll('[data-badge="count"]')) {
    const own = count.getBoundingClientRect()
    count.toggleAttribute('data-cut', own.left < left - 0.5 || own.right > right + 0.5)
  }
}

/** The open tab, or the open link of a `LinkTabs` strip. */
const selectedOf = (home: HTMLElement): HTMLElement | null =>
  home.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], a[aria-current="page"]')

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

  useIsomorphicLayoutEffect(() => {
    if (home === null) return undefined
    // The selected tab at the last look, and whether it was cut then: only the reader scrolling the
    // strip leaves it cut, since a change of the tabs or the strip is followed by a reveal.
    let seen: { tab: HTMLElement; cut: boolean } | undefined
    const read = (): void => {
      const list = listOf(home)
      const tab = selectedOf(home)
      seen = list === null || tab === null ? undefined : { tab, cut: revealShift(list, tab) !== 0 }
      const next = measure(home)
      if (list !== null) markCounts(list, next)
      setCut((last) => (last.left === next.left && last.right === next.right ? last : next))
    }
    // Runs on a change of the tabs or the strip, never on a scroll: a tab the reader scrolled away
    // from stays away.
    const settle = (): void => {
      const list = listOf(home)
      const tab = selectedOf(home)
      if (list !== null && tab !== null && !(seen?.tab === tab && seen.cut)) {
        const shift = revealShift(list, tab)
        if (shift !== 0) list.scrollBy?.({ left: shift, behavior: 'instant' })
      }
      read()
    }
    settle()
    // The tabs and their counts arrive after the first paint, and scroll does not bubble.
    const mutations = new MutationObserver(settle)
    mutations.observe(home, {
      childList: true,
      subtree: true,
      characterData: true,
      // A link strip changes its open tab by this attribute alone, on a route change.
      attributeFilter: ['aria-current'],
    })
    const sizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(settle)
    sizes?.observe(home)
    home.addEventListener('scroll', read, { capture: true, passive: true })
    // A DOM shim has a `fonts` set with no `ready`.
    void document.fonts?.ready?.then(settle)
    return () => {
      mutations.disconnect()
      sizes?.disconnect()
      home.removeEventListener('scroll', read, { capture: true })
    }
  }, [home])

  const step = (way: -1 | 1): void => {
    const list = home === null ? null : listOf(home)
    list?.scrollBy({ left: way * list.clientWidth * STEP })
  }

  return (
    <div
      ref={setHome}
      data-slot={slot}
      data-more-left={cut.left === null ? undefined : ''}
      // The list keeps an arrow's width as scroll padding, so a tab the keys reach is not under one;
      // below `regular` it keeps the fades' width free instead. The start fades once tabs sit behind it.
      className="relative flex min-w-0 shrink-[999] @regular:min-w-32 @regular:[&_[data-slot=tabs-list]]:scroll-px-12 @max-regular:[&_[data-slot=tabs-list]]:mask-[linear-gradient(to_right,black_calc(100%-1rem),transparent)] @max-regular:data-more-left:[&_[data-slot=tabs-list]]:mask-[linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-1rem),transparent)] @max-regular:[&_[data-slot=tabs-list]]:pe-4 @max-regular:[&_[data-slot=tabs-list]]:scroll-ps-6 [&_[data-cut]]:opacity-0"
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
