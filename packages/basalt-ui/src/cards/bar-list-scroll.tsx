import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'

/**
 * How many rows of body a list card holds; anything beyond scrolls inside the card. A whole number,
 * 3 or more: a fraction rounds down and a smaller or unusable count holds 3 (`listRows`).
 */
export type ListRows = number

export const DEFAULT_ROWS = 5

const FEWEST_ROWS = 3

/** The rows a body holds for a requested count: whole, at least three, the default when unusable. */
export const listRows = (rows: number | undefined): number =>
  rows === undefined || !Number.isFinite(rows)
    ? DEFAULT_ROWS
    : Math.max(FEWEST_ROWS, Math.floor(rows))

/** The spacing steps of one row: `h-10` (40 px) for a one-line row, `h-12` for two lines, `h-14` for an event, `min-h-16` for a `BarList` row with a detail. A row that can be a target and is 40 px passes `var(--basalt-card-bar-row)` instead, with `ROW_STEP`. */
export type RowSteps = 10 | 12 | 14 | 16

/** The body's step for a 40 px row that grows to 44 px on a touch pointer, so a full list never scrolls by the difference: 10 on a fine pointer, 11 on a coarse one. */
export const ROW_STEP = '[--basalt-card-bar-row:10] pointer-coarse:[--basalt-card-bar-row:11]'

/**
 * The inset's height for `rows` rows: rows times the row height plus the inset's 24 px of padding, in
 * the spacing scale the row classes use. One height per count is what keeps a loading, empty or error
 * card exactly as tall as a ready one, at any count.
 */
export const bodyHeight = (
  rows: number,
  steps: RowSteps | 'var(--basalt-card-bar-row)',
  grows = false,
): CSSProperties => {
  const size =
    typeof steps === 'number'
      ? `calc(var(--spacing) * ${rows * steps + 6})`
      : `calc(var(--spacing) * (${rows} * ${steps} + 6))`
  // A body that grows keeps the height as its floor: a row of wrapped text is taller than its step.
  return grows ? { minHeight: size } : { height: size }
}

/**
 * How many lines a row's second line may take: it wraps onto that many and ends in an ellipsis past
 * them, or onto as many as it needs (`'all'`). Absent, it is one line that truncates.
 */
export type DetailLines = 2 | 3 | 4 | 5 | 6 | 'all'

const CLAMP: Readonly<Record<Exclude<DetailLines, 'all'>, string>> = {
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
  5: 'line-clamp-5',
  6: 'line-clamp-6',
}

/** The classes of a second line: one truncating line, `n` clamped lines, or all of it wrapped. */
export const detailClass = (lines: DetailLines | undefined): string =>
  lines === undefined ? 'truncate' : lines === 'all' ? 'wrap-break-word' : CLAMP[lines]

/**
 * Whether a list's body grows past its rows' height: a row wraps its second line and every row fits
 * the body, so nothing scrolls. A longer list keeps its one height and scrolls.
 */
export const growsBody = (
  items: readonly { readonly detailLines?: DetailLines | undefined }[],
  rows: number,
): boolean => items.length <= rows && items.some((item) => item.detailLines !== undefined)

/**
 * Whether the element's content is taller than its box. Measured after paint and on every resize,
 * so the server render and the first client render agree (`false`).
 */
function useScrollable(): [(el: HTMLDivElement | null) => void, boolean] {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [scrollable, setScrollable] = useState(false)
  const frame = useRef(0)
  useEffect(() => {
    if (el === null) return undefined
    const measure = (): void => setScrollable(el.scrollHeight > el.clientHeight)
    measure()
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(measure)
    })
    observer.observe(el)
    // The rows change the content's height without changing the box's.
    if (el.firstElementChild !== null) observer.observe(el.firstElementChild)
    return () => {
      cancelAnimationFrame(frame.current)
      observer.disconnect()
    }
  }, [el])
  return [setEl, scrollable]
}

/**
 * The scroll node of a list card. It reads as a region named by the card's title, whether or not it
 * scrolls, as a named `ScrollArea` does; it is a keyboard stop only while it scrolls, so a short list
 * adds no tab stop and a long one stays reachable without a pointer. A classic scrollbar takes its
 * room on both edges, so the rows keep equal insets left and right. A `fit` region has no role and
 * no name: the page owns its scroll.
 */
export function ScrollRegion({
  label,
  children,
  fit = false,
}: {
  label: string
  children: ReactNode
  /** The region takes its content's height and never scrolls: the page owns the scroll. */
  fit?: boolean
}): ReactElement {
  const [ref, scrollable] = useScrollable()
  return (
    <div
      ref={ref}
      data-slot="list-scroll"
      {...(!fit && { role: 'region', 'aria-label': label })}
      {...(scrollable && !fit && { tabIndex: 0 })}
      className={cn(
        '-mx-2 flex flex-col px-2 [scrollbar-gutter:stable_both-edges] focus-ring focus-visible:-outline-offset-2',
        !fit && 'min-h-0 flex-1 overflow-y-auto overscroll-contain',
      )}
    >
      {/* Grows to the region, so a list in a card a grid row stretched can share the extra height among its rows. */}
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  )
}
