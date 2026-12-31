import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode, Ref, RefObject } from 'react'
import { cn } from '../core/cn'
import type { DragData, DragLike } from '../core/ports'
import { layoutColumns, layoutRows, revealTop, step, windowOf } from './layout'
import type { GridGroup, GridPhoto, PhotoLayout, PhotoStep } from './layout'
import { pick } from './selection'
import type { PhotoSelection } from './selection'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const photoGridParts = ['photo-grid', 'photo-grid-cell', 'photo-grid-actions'] as const

/** The space between two pictures: the marks of both neighbours (3 px each) and 2 px between them. */
const GAP = 8
const HEADER_HEIGHT = 32
const STEPS: readonly number[] = [320, 640, 1280]
/** The width a grid with `windowed={false}` is laid out for until it is measured (server HTML). */
const UNMEASURED_WIDTH = 1024
const NOTHING: PhotoSelection = { ids: new Set(), anchor: null }

const KEYS: Readonly<Record<string, PhotoStep>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Home: 'home',
  End: 'end',
}

/** What `control` hands the app. */
export type PhotoGridControl = {
  /** Focuses the current photo without scrolling; with no current photo, the one Tab would reach. */
  focus(): void
  /** The picture's box in the viewport, or null while it is not mounted or out of view. */
  boxOf(id: string): DOMRect | null
}

/** What the grid draws after its window moved. */
export type PhotoGridWindow = {
  /** The photos in view, in order. */
  readonly visible: readonly string[]
  /** Every photo in the DOM, those in view first. */
  readonly mounted: readonly string[]
  /** The largest step a mounted picture asks `src` for. */
  readonly px: number
}

export type PhotoGridProps = {
  /** The photos in reading order. Keep the array's identity while it does not change: a new one is laid out again. */
  photos: readonly GridPhoto[]
  /** `rows` (default): justified rows. `columns`: equal columns, without groups. */
  layout?: 'rows' | 'columns' | undefined
  /** The height a row aims for in px; with `layout="columns"` the column width. */
  rowHeight: number
  /**
   * The space between two pictures in px, default 8. A cell reaches half of it past its picture, so
   * under 6 the rings of the current and the selected photo overlap the picture's edge.
   */
  gap?: number | undefined
  /** Headed runs of photos (days, albums), rows only. Keep the array's identity while it does not change. */
  groups?: readonly GridGroup[] | undefined
  /** What a group's heading shows. Default: its key. */
  groupHeader?: ((key: string) => ReactNode) | undefined
  /** The URL of a photo at `px` pixels on its long edge. `px` is one of `steps`. */
  src(id: string, px: number): string
  /** The sizes `src` is asked for, ascending. Default 320, 640 and 1280. */
  steps?: readonly number[] | undefined
  /** The accessible name of the photo at `index`. */
  label(index: number): string
  /** The photo the keys move from and the viewer opens; null for none. */
  current: string | null
  onCurrentChange(id: string): void
  selection?: PhotoSelection | undefined
  /** Without it, a click only makes a photo current. */
  onSelectionChange?: ((next: PhotoSelection) => void) | undefined
  /** Enter or a double click. `box` is the picture's box in the viewport, for a viewer that grows out of it. */
  onOpen(id: string, box: DOMRect): void
  /**
   * Small signs at the picture's lower edge. Return undefined for a photo without any. Signs only: a
   * photo is an option of a list and may hold no control; buttons go in `actions`.
   */
  badges?: ((id: string) => ReactNode) | undefined
  /**
   * The buttons of one photo (stars, reject), drawn at the top of the hovered tile, else of the current
   * one. They sit outside the list, after it in tab order, in a group named by `label`; each needs a
   * name of its own. Return undefined for a photo without any.
   */
  actions?: ((id: string) => ReactNode) | undefined
  /** Whether a photo steps back, at 35 % opacity (rejected, filtered out). */
  dim?: ((id: string) => boolean) | undefined
  /**
   * Photos are dragged through `port` (`drag` from `basalt-ui/ui/sortable-list`). `data` packs the ids
   * a drag carries: every selected photo for a selected one, else the one. It is read once per
   * selection, so it depends on its ids alone.
   */
  drag?: { readonly port: DragLike; data(ids: readonly string[]): DragData } | undefined
  /** Called when the mounted photos change, never per scrolled pixel. */
  onWindow?: ((window: PhotoGridWindow) => void) | undefined
  control?: Ref<PhotoGridControl> | undefined
  /** `false` mounts every photo, for server HTML and small sets. Default true. */
  windowed?: boolean | undefined
  /** Layout and the bound that makes it scroll (`h-96`, `min-h-0 flex-1`). */
  className?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

/** The selected ids as one drag object, packed when the first cell asks for it. */
type Pack = (data: (ids: readonly string[]) => DragData) => DragData

/** The mounted range, and the part of it that was in view when it was taken. Both half open. */
type Shown = {
  readonly from: number
  readonly to: number
  readonly first: number
  readonly last: number
}

type View = { readonly width: number; readonly height: number; readonly dpr: number }

type Section = {
  readonly key: string | null
  readonly start: number
  readonly end: number
  readonly top: number
  readonly bottom: number
}

/** The runs of photos under one heading, with the photos before the first heading as a run of their own. */
function sectionsOf(layout: PhotoLayout, groups: readonly GridGroup[], gap: number): Section[] {
  const { count, headers, height } = layout
  const drawn = groups.filter(
    ({ start }, i) => start < count && (groups[i + 1]?.start ?? count) > Math.max(0, start),
  )
  const sections: Section[] = drawn.map(({ key, start }, i) => ({
    key,
    start,
    end: drawn[i + 1]?.start ?? count,
    top: headers[i]?.top ?? 0,
    bottom: headers[i + 1]?.top ?? height + gap,
  }))
  const lead = sections[0]?.start ?? count
  if (lead === 0) return sections
  const bottom = sections[0]?.top ?? height + gap
  return [{ key: null, start: 0, end: lead, top: 0, bottom }, ...sections]
}

/** The first step that covers the picture's long edge in device pixels, else the largest. */
function pxOf(layout: PhotoLayout, index: number, steps: readonly number[], dpr: number): number {
  const edge = Math.max(layout.w[index] ?? 0, layout.h[index] ?? 0) * dpr
  return steps.find((each) => each >= edge) ?? steps.at(-1) ?? Math.ceil(edge)
}

const cellOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('[data-slot="photo-grid-cell"]') : null

/** A control inside the badges keeps its own click and keys. */
function onOwnControl(target: EventTarget, cell: HTMLElement): boolean {
  if (!(target instanceof Element)) return false
  const control = target.closest('a, button, input, select, textarea')
  return control !== null && cell.contains(control)
}

const pictureOf = (cell: HTMLElement): Element => cell.querySelector('[data-picture]') ?? cell

/**
 * A grid of photos that stays fast at 50,000: only the pictures near the view are in the DOM, in
 * justified rows (with headings that stick) or equal columns. A click makes a photo current and selects
 * it, Shift ranges, Cmd or Ctrl toggles; the arrows, Home and End move, Shift extends, Enter or a double
 * click opens and Cmd or Ctrl A selects all. A click on a heading selects its group. The grid is one tab
 * stop and leaves every other key to the page. It fills the box `className` gives it and scrolls inside it.
 *
 * @useWhen people look through, select, drag and open many photos of mixed shapes
 * @neverWhen the pictures are cards with a title and facts (use CardGrid), or there is one picture (use Photo)
 * @instead CardGrid
 * @example
 * <PhotoGrid className="min-h-0 flex-1" aria-label="Library" photos={photos} rowHeight={180}
 *   src={(id, px) => `/thumbs/${id}?w=${px}`} label={(i) => names[i]}
 *   current={current} onCurrentChange={setCurrent}
 *   selection={selection} onSelectionChange={setSelection} onOpen={(id) => open(id)} />
 */
export function PhotoGrid({
  photos,
  layout: kind = 'rows',
  rowHeight,
  gap = GAP,
  groups,
  groupHeader,
  src,
  steps = STEPS,
  label,
  current,
  onCurrentChange,
  selection,
  onSelectionChange,
  onOpen,
  badges,
  actions,
  dim,
  drag,
  onWindow,
  control,
  windowed = true,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
}: PhotoGridProps): ReactElement {
  const scroller = useRef<HTMLDivElement>(null)
  const headingId = useId()
  const [view, setView] = useState<View>({ width: 0, height: 0, dpr: 1 })
  const measured = view.width > 0
  const width = measured ? view.width : windowed ? 0 : UNMEASURED_WIDTH

  /** A cell reaches half the gap past its picture, so its marks are drawn inside its own box. */
  const half = gap / 2

  const layout = useMemo(() => {
    const inner = Math.max(0, width - gap)
    return kind === 'columns'
      ? layoutColumns(photos, { width: inner, columnWidth: rowHeight, gap })
      : layoutRows(photos, {
          width: inner,
          rowHeight,
          gap,
          headerHeight: HEADER_HEIGHT,
          ...(groups && { groups }),
        })
  }, [photos, kind, rowHeight, gap, groups, width])
  const sections = useMemo(
    () => sectionsOf(layout, kind === 'rows' ? (groups ?? []) : [], gap),
    [layout, kind, groups, gap],
  )
  const order = useMemo(() => photos.map(({ id }) => id), [photos])
  const indexOf = useMemo(() => new Map(order.map((id, i) => [id, i])), [order])
  const currentIndex = current === null ? -1 : (indexOf.get(current) ?? -1)

  // --- The window -------------------------------------------------------------------------

  const [shown, setShown] = useState<Shown>({ from: 0, to: 0, first: 0, last: 0 })
  const scroll = useRef({ top: 0, down: true })

  const show = (top: number, moved: boolean): void => {
    const { height } = view
    const { down } = scroll.current
    const seen = windowOf(layout, top - half, height, 0, 0)
    const range = windowed
      ? windowOf(layout, top - half, height, down ? height : height / 2, down ? height / 2 : height)
      : { from: 0, to: layout.count }
    const next = { ...range, first: seen.from, last: seen.to }
    setShown((was) => {
      const same = was.from === next.from && was.to === next.to
      // A scroll that mounts nothing changes no state, so what is in view is as old as the range.
      return same && (moved || (was.first === next.first && was.last === next.last)) ? was : next
    })
  }

  const measure = useEffectEvent((): void => {
    const el = scroller.current
    // A hidden grid measures 0: it keeps its last layout, so it comes back as it was.
    if (!el || el.clientWidth === 0) return
    const next = {
      width: el.clientWidth,
      height: el.clientHeight,
      dpr: window.devicePixelRatio || 1,
    }
    setView((was) =>
      was.width === next.width && was.height === next.height && was.dpr === next.dpr ? was : next,
    )
  })
  useLayoutEffect(() => {
    measure()
    const el = scroller.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measure())
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  // A window dragged to a screen of another density keeps its size, so nothing else reports it.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(`(resolution: ${view.dpr}dppx)`)
    const changed = (): void => measure()
    query.addEventListener('change', changed)
    return () => query.removeEventListener('change', changed)
  }, [view.dpr])

  const scrolled = useEffectEvent((): void => {
    const el = scroller.current
    if (!el) return
    const top = el.scrollTop
    if (top === scroll.current.top) return
    scroll.current = { top, down: top > scroll.current.top }
    show(top, true)
  })
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let frame = 0
    const onScroll = (): void => {
      frame ||= requestAnimationFrame(() => {
        frame = 0
        scrolled()
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  // --- Place: what stays in view when the photos, the width or the current photo change ------

  const placed = useRef<{
    layout: PhotoLayout
    order: readonly string[]
    indexOf: ReadonlyMap<string, number>
    height: number
    current: string | null
  } | null>(null)
  const hadFocus = useRef(false)

  const place = useEffectEvent((): void => {
    const el = scroller.current
    if (!el || !measured) return
    const last = placed.current
    placed.current = { layout, order, indexOf, height: view.height, current }
    const relaid = last !== null && (last.layout !== layout || last.height !== view.height)
    // The browser may have clamped the offset to the new height already, so a new layout reads the last known one.
    let top = relaid ? scroll.current.top : el.scrollTop
    // A photo that was not loaded at the last placement was never placed.
    let keep =
      last === null || last.current !== current || (current !== null && !last.indexOf.has(current))
    if (relaid) {
      const seen = windowOf(last.layout, top - half, last.height, 0, 0)
      const at = last.current === null ? -1 : (last.indexOf.get(last.current) ?? -1)
      const inView = at >= seen.from && at < seen.to
      keep ||= inView
      const held = inView ? at : seen.from
      const now = indexOf.get(last.order[held] ?? '')
      if (top > 0 && now !== undefined)
        top += (layout.y[now] as number) - (last.layout.y[held] as number)
    }
    top = Math.max(0, Math.min(top, layout.height + gap - view.height))
    if (keep && currentIndex >= 0) {
      // Short of a cell's own margin, so the ring of the photo comes into view with it.
      const box = { scrollTop: top, height: view.height - gap }
      top = revealTop(layout, currentIndex, box) ?? top
    }
    if (top !== el.scrollTop) el.scrollTop = top
    if (top !== scroll.current.top)
      scroll.current = { top, down: relaid ? scroll.current.down : top > scroll.current.top }
    show(top, false)

    const active = document.activeElement
    const lost = active === null || active === document.body
    if (hadFocus.current && last?.current !== current && (lost || el.contains(active)))
      cellAt(currentIndex)?.focus({ preventScroll: true })
  })
  useLayoutEffect(() => {
    place()
  }, [layout, view.height, windowed, current, currentIndex])

  function cellAt(index: number): HTMLElement | null {
    return (
      scroller.current?.querySelector<HTMLElement>(
        `[data-slot="photo-grid-cell"][data-index="${index}"]`,
      ) ?? null
    )
  }

  // --- What is drawn ------------------------------------------------------------------------

  // The range can be a render older than the photos.
  const from = Math.min(shown.from, layout.count)
  const to = windowed ? Math.min(shown.to, layout.count) : layout.count
  const inRange = currentIndex >= from && currentIndex < to
  const tabStop = currentIndex >= 0 ? currentIndex : Math.max(from, Math.min(shown.first, to - 1))
  const pixels = (index: number): number => pxOf(layout, index, steps, view.dpr)

  const report = useEffectEvent((): void => {
    if (!onWindow || !measured) return
    const visible = order.slice(shown.first, shown.last)
    const mounted = [...visible, ...order.slice(from, shown.first), ...order.slice(shown.last, to)]
    if (currentIndex >= 0 && !inRange) mounted.push(order[currentIndex] as string)
    let px = 0
    for (let i = from; i < to; i++) px = Math.max(px, pixels(i))
    onWindow({ visible, mounted, px })
  })
  useEffect(() => {
    report()
  }, [shown, layout, order, view.dpr])

  // --- Selection and keys -------------------------------------------------------------------

  const chosen = selection ?? NOTHING
  const selects = onSelectionChange !== undefined
  const choose = (id: string, range: boolean, toggle: boolean): void => {
    // A range with nothing to start from starts at the current photo.
    const lost = chosen.anchor === null || !indexOf.has(chosen.anchor)
    const base = range && lost && currentIndex >= 0 ? { ...chosen, anchor: current } : chosen
    onSelectionChange?.(pick(base, order, id, { range, toggle }))
  }
  const go = (id: string): void => {
    if (id !== current) onCurrentChange(id)
  }

  /** The photo of the first click: revealing it can move another one under the second click. */
  const pressed = useRef<string | null>(null)

  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    const { target, shiftKey, metaKey, ctrlKey, detail } = event
    const toggle = metaKey || ctrlKey
    const heading = target instanceof Element ? target.closest<HTMLElement>('[data-section]') : null
    if (heading) {
      const section = sections[Number(heading.dataset['section'])]
      if (!section || onOwnControl(target, heading)) return
      const ids = order.slice(section.start, section.end)
      onSelectionChange?.({
        ids: new Set(toggle ? [...chosen.ids, ...ids] : ids),
        anchor: ids[0] ?? null,
      })
      return
    }
    const cell = cellOf(target)
    const id = cell && order[Number(cell.dataset['index'])]
    if (!cell || !id || onOwnControl(target, cell)) return
    if (detail > 1 && !toggle && !shiftKey) return
    pressed.current = id
    choose(id, shiftKey, toggle)
    go(id)
  }

  /** One function for good, so a click handler on every photo does not render them all again. */
  const latestClick = useRef(onClick)
  useLayoutEffect(() => {
    latestClick.current = onClick
  })
  const onPhotoClick = useCallback(
    (event: MouseEvent<HTMLDivElement>): void => latestClick.current(event),
    [],
  )

  const open = (id: string): void => {
    const cell = cellAt(indexOf.get(id) ?? -1)
    if (cell) onOpen(id, pictureOf(cell).getBoundingClientRect())
  }

  const onDoubleClick = (event: MouseEvent<HTMLDivElement>): void => {
    const cell = cellOf(event.target)
    if (!cell || onOwnControl(event.target, cell) || pressed.current === null) return
    if (event.shiftKey || event.metaKey || event.ctrlKey) return
    open(pressed.current)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const { key, target, shiftKey, metaKey, ctrlKey, altKey } = event
    const cell = cellOf(target)
    if (!cell || cell !== target || event.defaultPrevented) return
    const index = Number(cell.dataset['index'])
    const id = order[index]
    if (id === undefined || altKey) return
    if (metaKey || ctrlKey) {
      if (key.toLowerCase() !== 'a' || shiftKey || !selects) return
      event.preventDefault()
      onSelectionChange({ ids: new Set(order), anchor: chosen.anchor ?? id })
      return
    }
    if (key === 'Enter') {
      if (shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
      event.preventDefault()
      open(id)
      return
    }
    const direction = KEYS[key]
    if (!direction) return
    event.preventDefault()
    const next = order[step(layout, index, direction)] as string
    if (shiftKey) choose(next, true, false)
    go(next)
  }

  useImperativeHandle(control, () => ({
    focus: () => cellAt(tabStop)?.focus({ preventScroll: true }),
    boxOf: (id) => {
      const cell = cellAt(indexOf.get(id) ?? -1)
      const port = scroller.current?.getBoundingClientRect()
      if (!cell || !port) return null
      const box = pictureOf(cell).getBoundingClientRect()
      const inView =
        box.bottom > port.top &&
        box.top < port.bottom &&
        box.right > port.left &&
        box.left < port.right
      return inView ? box : null
    },
  }))

  // --- Drag ---------------------------------------------------------------------------------

  const { ids } = chosen
  const pack = useMemo<Pack>(() => {
    let packed: DragData | undefined
    return (data) => (packed ??= data(order.filter((id) => ids.has(id))))
  }, [order, ids])
  const packer = useRef(drag?.data)
  useLayoutEffect(() => {
    packer.current = drag?.data
  })
  const port = drag?.port
  const attach = useCallback(
    (element: HTMLElement, id: string, shared: Pack | null) => {
      const data = packer.current
      if (!port || !data) return undefined
      return port.item({ element, data: shared ? shared(data) : data([id]) })
    },
    [port],
  )

  // --- Render -------------------------------------------------------------------------------

  const cell = (index: number, top: number): ReactElement => {
    const { id } = photos[index] as GridPhoto
    const selected = ids.has(id)
    const inView = index >= shown.first && index < shown.last
    return (
      <Cell
        key={id}
        id={id}
        index={index}
        count={layout.count}
        x={layout.x[index] as number}
        y={(layout.y[index] as number) - top}
        w={layout.w[index] as number}
        h={layout.h[index] as number}
        gap={gap}
        src={src(id, pixels(index))}
        label={label(index)}
        tabStop={index === tabStop}
        current={index === currentIndex}
        selected={selected}
        selectable={selects || selection !== undefined}
        dim={dim?.(id) ?? false}
        badges={badges?.(id)}
        priority={!windowed ? undefined : inView ? 'high' : 'low'}
        onClick={onPhotoClick}
        attach={port ? attach : undefined}
        pack={port && selected ? pack : null}
      />
    )
  }

  const drawn: ReactElement[] = []
  sections.forEach((section, at) => {
    const cells: ReactElement[] = []
    const holds = currentIndex >= section.start && currentIndex < section.end
    if (holds && currentIndex < from) cells.push(cell(currentIndex, section.top))
    const end = Math.min(to, section.end)
    for (let i = Math.max(from, section.start); i < end; i++) cells.push(cell(i, section.top))
    if (holds && currentIndex >= to) cells.push(cell(currentIndex, section.top))
    if (cells.length === 0) return
    const named = section.key !== null
    const heading = `${headingId}-${at}`
    drawn.push(
      <div
        key={section.key ?? ''}
        role={named ? 'group' : 'presentation'}
        aria-labelledby={named ? heading : undefined}
        className="absolute inset-x-0"
        style={{ top: section.top, height: section.bottom - section.top }}
      >
        {section.key !== null && (
          <div
            id={heading}
            role="presentation"
            data-section={at}
            data-activatable={selects ? '' : undefined}
            onClick={selects ? onClick : undefined}
            className="sticky top-0 z-2 flex min-w-0 items-center bg-surface px-1 text-sm font-medium text-foreground select-none"
            style={{ height: HEADER_HEIGHT }}
          >
            {groupHeader ? groupHeader(section.key) : section.key}
          </div>
        )}
        {cells}
      </div>,
    )
  })

  return (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- one tab stop: a photo in the list holds it (roving tabindex)
    <div
      ref={scroller}
      data-slot="photo-grid"
      // The events bubble up from the list and the actions, the two parts that are operated.
      role="presentation"
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onFocus={(event) => {
        hadFocus.current = true
        const at = cellOf(event.target)
        // Reached by key with no current photo: the photo that took the focus is it.
        if (currentIndex >= 0 || at !== event.target || !at.matches(':focus-visible')) return
        const id = order[Number(at.dataset['index'])]
        if (id !== undefined) go(id)
      }}
      // The press left the focus on a photo that is not current, and it would be lost once that unmounts.
      // Not earlier: a focus moved during the press keeps the browser from starting the drag.
      onDragStart={() => {
        if (hadFocus.current) cellAt(currentIndex)?.focus({ preventScroll: true })
      }}
      onBlur={() => {
        hadFocus.current = false
      }}
      className={cn(
        'relative min-h-0 min-w-0 overflow-y-auto overscroll-contain bg-surface [overflow-anchor:none] [scrollbar-color:var(--basalt-line)_transparent] [scrollbar-gutter:stable] [scrollbar-width:thin]',
        className,
      )}
    >
      {/* The list is inside the scroller, so the actions scroll with their photo and stay out of it. */}
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a select cannot hold pictures
        role="listbox"
        // Its letter keys are commands, not typeahead: the shell reads this on the list.
        data-typeahead="off"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-multiselectable={selects || selection !== undefined ? true : undefined}
        className="relative w-full"
        style={{ height: layout.count > 0 ? layout.height + gap : 0 }}
      >
        {width > 0 && drawn}
      </div>
      {actions && width > 0 && (
        <TileActions
          scroller={scroller}
          layout={layout}
          order={order}
          indexOf={indexOf}
          current={current}
          gap={gap}
          label={label}
          actions={actions}
        />
      )}
    </div>
  )
}

/** The actions of the hovered photo, else of the current one, over its tile. */
function TileActions({
  scroller,
  layout,
  order,
  indexOf,
  current,
  gap,
  label,
  actions,
}: {
  scroller: RefObject<HTMLDivElement | null>
  layout: PhotoLayout
  order: readonly string[]
  indexOf: ReadonlyMap<string, number>
  current: string | null
  gap: number
  label: (index: number) => string
  actions: (id: string) => ReactNode
}): ReactElement | null {
  // A hover holds only while the current photo stays: a key that moves it takes the actions along.
  const [hover, setHover] = useState<{ id: string; current: string | null } | null>(null)
  const hovered = hover?.current === current ? hover.id : null
  // The keyboard's photo: the pointer does not move the actions from under a focused button.
  const [held, setHeld] = useState<string | null>(null)
  const over = useEffectEvent((event: Event): void => {
    const cell = cellOf(event.target)
    const under = cell ? order[Number(cell.dataset['index'])] : undefined
    if (under !== undefined) setHover({ id: under, current })
  })
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const enter = (event: Event): void => over(event)
    const leave = (): void => setHover(null)
    el.addEventListener('pointerover', enter)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointerover', enter)
      el.removeEventListener('pointerleave', leave)
    }
  }, [scroller])

  const id = [held, hovered, current].find((each) => each !== null && indexOf.has(each))
  if (id === undefined || id === null) return null
  const index = indexOf.get(id) as number
  // The range can be a render older than the photos.
  if (index >= layout.count) return null
  const content = actions(id)
  if (content === undefined || content === null || content === false) return null
  return (
    <div
      className="pointer-events-none absolute z-1 flex justify-end p-1"
      style={{
        left: (layout.x[index] as number) + gap / 2,
        top: (layout.y[index] as number) + gap / 2,
        width: layout.w[index] as number,
      }}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- it only hears its buttons' focus */}
      <div
        data-slot="photo-grid-actions"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is a form's group
        role="group"
        aria-label={label(index)}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible')) setHeld(id)
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setHeld(null)
        }}
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-end gap-1 rounded-chip bg-surface p-0.5"
      >
        {content}
      </div>
    </div>
  )
}

type CellProps = {
  id: string
  index: number
  count: number
  x: number
  y: number
  w: number
  h: number
  gap: number
  src: string
  label: string
  tabStop: boolean
  current: boolean
  selected: boolean
  selectable: boolean
  dim: boolean
  badges: ReactNode
  priority: 'high' | 'low' | undefined
  onClick: (event: MouseEvent<HTMLDivElement>) => void
  attach:
    | ((element: HTMLElement, id: string, pack: Pack | null) => (() => void) | undefined)
    | undefined
  pack: Pack | null
}

const Cell = memo(function Cell({
  id,
  index,
  count,
  x,
  y,
  w,
  h,
  gap,
  src,
  label,
  tabStop,
  current,
  selected,
  selectable,
  dim,
  badges,
  priority,
  onClick,
  attach,
  pack,
}: CellProps): ReactElement {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (element.current) return attach?.(element.current, id, pack)
  }, [attach, id, pack])
  const signs = badges !== undefined && badges !== null && badges !== false
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the listbox handles the keys of every photo
    <div
      ref={element}
      data-slot="photo-grid-cell"
      data-index={index}
      data-current={current ? '' : undefined}
      data-selected={selected ? '' : undefined}
      data-dim={dim ? '' : undefined}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an option element draws only text
      role="option"
      aria-label={label}
      aria-selected={selectable ? selected : undefined}
      aria-setsize={count}
      aria-posinset={index + 1}
      tabIndex={tabStop ? 0 : -1}
      onClick={onClick}
      className={cn(
        'absolute -outline-offset-3 select-none [contain:strict] focus-visible:outline-2 focus-visible:outline-foreground',
        selected && 'outline-2 outline-foreground/50',
        current && 'outline-2 outline-foreground',
      )}
      style={{ left: x, top: y, width: w + gap, height: h + gap }}
    >
      <span
        data-picture=""
        className={cn('absolute block overflow-hidden bg-muted', dim && 'opacity-35')}
        style={{ inset: gap / 2 }}
      >
        <Picture src={src} priority={priority} />
      </span>
      {selected && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute start-0 top-0 flex size-4 items-center justify-center rounded-chip bg-foreground text-surface"
        >
          <svg
            viewBox="0 0 12 12"
            className="size-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 6.5 5 9l4.5-6" />
          </svg>
        </span>
      )}
      {signs && (
        <span
          className="absolute flex flex-wrap items-center gap-1 p-1"
          style={{ insetInline: gap / 2, bottom: gap / 2 }}
        >
          {badges}
        </span>
      )}
    </div>
  )
})

/** The picture alone: its box is the quiet fill until it is there, and a failed one is asked once more. */
function Picture({
  src,
  priority,
}: {
  src: string
  priority: 'high' | 'low' | undefined
}): ReactElement {
  const [failed, setFailed] = useState({ src, times: 0 })
  const times = failed.src === src ? failed.times : 0
  const img = useRef<HTMLImageElement>(null)
  const fail = (): void => setFailed((was) => ({ src, times: was.src === src ? was.times + 1 : 1 }))
  const missed = useEffectEvent(fail)
  useEffect(() => {
    // Server HTML: the picture can fail before anything listens.
    if (img.current?.complete && img.current.naturalWidth === 0) missed()
  }, [])
  if (times > 1)
    return (
      <span
        data-failed=""
        className="flex size-full items-center justify-center text-muted-foreground"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-icon"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m2 2 20 20M10.4 10.4a2 2 0 1 1-2.8-2.8M13.5 13.5 6 21M18 12l3 3M3.6 3.6A2 2 0 0 0 3 5v14a2 2 0 0 0 2 2h14a2 2 0 0 0 1.4-.6M21 15V5a2 2 0 0 0-2-2H9" />
        </svg>
      </span>
    )
  return (
    <img
      key={times}
      ref={img}
      src={src}
      alt=""
      decoding="async"
      loading={priority === undefined ? 'lazy' : undefined}
      fetchPriority={priority}
      draggable={false}
      onError={fail}
      className="block size-full object-cover"
    />
  )
}
