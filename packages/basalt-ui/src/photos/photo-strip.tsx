import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { ratioOf } from './layout'
import type { GridPhoto } from './layout'

const GAP = 4
/** Pixels drawn beyond each side of the view. */
const AHEAD = 400
/** The width assumed until the strip is measured. */
const INITIAL_WIDTH = 1024

export type PhotoStripProps = {
  photos: readonly GridPhoto[]
  /** The id of the photo shown elsewhere; kept in the middle of the strip. */
  current: string | null
  onCurrentChange(id: string): void
  /** The thumbnail of a photo, at least `px` device pixels on its long edge. */
  src(id: string, px: number): string
  /** The accessible name of the thumbnail at `index`. */
  label(index: number): string
  /** Thumbnail height in px; 72 by default. */
  height?: number
}

const noChange = (): (() => void) => () => {}
const deviceRatio = (): number => window.devicePixelRatio || 1

export const isRtl = (node: Element): boolean => getComputedStyle(node).direction === 'rtl'

/** The first thumbnail that ends after `x`. */
function indexAt(starts: Float64Array, x: number): number {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if ((starts[middle + 1] as number) > x) high = middle
    else low = middle + 1
  }
  return low
}

/**
 * One horizontal row of thumbnails, each as wide as its photo's shape. It draws only those near the
 * view, so a library of tens of thousands costs what a screen of it costs, keeps the current one in
 * the middle, and moves it with the arrow, Home and End keys. Nothing animates.
 *
 * @useWhen a viewer shows one photo and offers the rest of a long set underneath it.
 * @neverWhen the pictures open in an overlay (`Lightbox` has its own strip).
 * @instead Lightbox
 *
 * @example
 * <PhotoStrip photos={photos} current={id} onCurrentChange={setId}
 *   src={(id, px) => `/thumbs/${id}?px=${px}`} label={(i) => photos[i].id} />
 */
export function PhotoStrip({
  photos,
  current,
  onCurrentChange,
  src,
  label,
  height = 72,
}: PhotoStripProps): ReactElement {
  const scroller = useRef<HTMLDivElement>(null)
  const dpr = useSyncExternalStore(noChange, deviceRatio, () => 1)
  // The left edge of each thumbnail, and one more for where the next would start.
  const starts = useMemo(() => {
    const edges = new Float64Array(photos.length + 1)
    for (let i = 0; i < photos.length; i++) {
      edges[i + 1] =
        (edges[i] as number) + Math.round(ratioOf(photos[i] as GridPhoto) * height) + GAP
    }
    return edges
  }, [photos, height])
  const at = useMemo(() => photos.findIndex((photo) => photo.id === current), [photos, current])

  const total = photos.length === 0 ? 0 : (starts[photos.length] as number) - GAP
  const centre = at < 0 ? null : ((starts[at] as number) + (starts[at + 1] as number) - GAP) / 2
  const [width, setWidth] = useState(INITIAL_WIDTH)
  const [offset, setOffset] = useState(() =>
    Math.max(0, Math.min((centre ?? 0) - INITIAL_WIDTH / 2, total - INITIAL_WIDTH)),
  )

  useIsomorphicLayoutEffect(() => {
    const node = scroller.current
    if (node === null) return
    const measure = (): void => {
      if (node.clientWidth > 0) setWidth(node.clientWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // Only a new current or a new size moves the strip: a reader who scrolled it away is left there.
  useIsomorphicLayoutEffect(() => {
    const node = scroller.current
    if (node === null || centre === null) return
    const left = Math.max(0, centre - width / 2)
    node.scrollLeft = isRtl(node) ? -left : left
    // Read back: the browser holds it inside the row's ends.
    setOffset(Math.abs(node.scrollLeft))
  }, [centre, width])

  // A key moved the current one: the focus goes with it, unless the caller showed another.
  const follow = useRef<string | null>(null)
  useEffect(() => {
    const asked = follow.current
    follow.current = null
    if (asked === null || asked !== current) return
    scroller.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({
      preventScroll: true,
    })
  }, [current])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    const step = isRtl(event.currentTarget) ? -1 : 1
    const target =
      event.key === 'ArrowRight'
        ? at + step
        : event.key === 'ArrowLeft'
          ? at - step
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? photos.length - 1
              : null
    if (target === null) return
    event.preventDefault()
    // With no current one, the first arrow takes the first photo.
    const arrow = event.key !== 'Home' && event.key !== 'End'
    const next = photos[at < 0 && arrow ? 0 : target]
    if (next === undefined || next.id === current) return
    follow.current = next.id
    onCurrentChange(next.id)
  }

  const from = indexAt(starts, offset - AHEAD)
  const drawn: number[] = []
  for (let i = from; i < photos.length && (starts[i] as number) < offset + width + AHEAD; i++) {
    drawn.push(i)
  }
  // The current thumbnail stays mounted wherever the strip is scrolled, so it keeps the focus.
  const stop = Math.max(0, at)
  if (photos.length > 0 && !drawn.includes(stop)) {
    if (stop < from) drawn.unshift(stop)
    else drawn.push(stop)
  }

  return (
    <div
      ref={scroller}
      data-slot="photo-strip"
      className="min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-color:var(--basalt-line)_transparent] [scrollbar-width:thin]"
      onScroll={(event) => setOffset(Math.abs(event.currentTarget.scrollLeft))}
    >
      <ul className="relative m-0 list-none p-0" style={{ width: total, height }}>
        {drawn.map((i) => {
          const photo = photos[i] as GridPhoto
          const wide = (starts[i + 1] as number) - (starts[i] as number) - GAP
          return (
            <li
              key={photo.id}
              aria-setsize={photos.length}
              aria-posinset={i + 1}
              className="absolute inset-y-0"
              style={{ insetInlineStart: starts[i], width: wide }}
            >
              <button
                type="button"
                aria-label={label(i)}
                aria-current={i === at}
                tabIndex={i === stop ? 0 : -1}
                onClick={() => onCurrentChange(photo.id)}
                onKeyDown={onKeyDown}
                className={cn(
                  'relative block size-full overflow-hidden rounded-ctrl bg-muted focus-ring',
                  i !== at && 'opacity-70 hover:opacity-100',
                )}
              >
                <img
                  src={src(photo.id, Math.ceil(Math.max(wide, height) * dpr))}
                  alt=""
                  decoding="async"
                  draggable={false}
                  className="size-full object-cover"
                />
                {/* Drawn over the picture: the focus ring keeps the button's own outline. */}
                {i === at ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-ctrl ring-2 ring-primary ring-inset"
                  />
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
