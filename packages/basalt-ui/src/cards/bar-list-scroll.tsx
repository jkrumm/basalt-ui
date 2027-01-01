import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import type { DetailLines } from './detail-lines'

/**
 * How many rows of body a list card holds; anything beyond scrolls inside the card. A whole number,
 * 1 or more for a `BarList` or a `RowList`, 3 or more for an `EventList`: a fraction rounds down, a
 * smaller count holds the fewest and an unusable one the default (`listRows`).
 */
export type ListRows = number

export const DEFAULT_ROWS = 5

const FEWEST_ROWS = 3

/** Below this many rows a body is too short for a stacked empty or error arm, which is at least 96 px; it draws as one line. */
export const STACKED_ARM_ROWS = 3

/** The rows a body holds for a requested count: whole, at least `fewest`, the default when unusable. */
export const listRows = (rows: number | undefined, fewest: number = FEWEST_ROWS): number =>
  rows === undefined || !Number.isFinite(rows) ? DEFAULT_ROWS : Math.max(fewest, Math.floor(rows))

/** The spacing steps of one row: `h-10` (40 px) for a one-line row, `h-12` for two lines, `h-14` for an event, `min-h-16` for a `BarList` row with a detail, 84 px for one that also prints a part's sentence. A row that can be a target and is 40 px passes `var(--basalt-card-bar-row)` instead, with `ROW_STEP`. */
export type RowSteps = 10 | 12 | 14 | 16 | 21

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
  /** The inset's own padding in the same steps; `0` for a body with none. */
  pad = 6,
): CSSProperties => {
  const size =
    typeof steps === 'number'
      ? `calc(var(--spacing) * ${rows * steps + pad})`
      : `calc(var(--spacing) * (${rows} * ${steps} + ${pad}))`
  // A body that grows keeps the height as its floor: a row of wrapped text is taller than its step.
  return grows ? { minHeight: size } : { height: size }
}

export type { DetailLines } from './detail-lines'
export { detailClass } from './detail-lines'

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
        // A list that is the tab stop is taller than the port that scrolls it, so the port draws its ring.
        'has-[[role=list]:focus-visible]:[outline:2px_solid_var(--basalt-brand)] has-[[role=list]:focus-visible]:-outline-offset-2',
        !fit && 'min-h-0 flex-1 overflow-y-auto overscroll-contain',
      )}
    >
      {/* Grows to the region, so a list in a card a grid row stretched can share the extra height among its rows. */}
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  )
}
