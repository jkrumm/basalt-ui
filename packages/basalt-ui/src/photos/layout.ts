/**
 * Where each photo of a grid sits, as numbers: no DOM and no React, so a grid, a viewer and their
 * tests share one answer. All positions are whole pixels in typed arrays, one slot per photo.
 */

/** One photo of a grid: its identity and its width divided by its height (0 = unknown). */
export type GridPhoto = { readonly id: string; readonly ratio: number }

/** A group of photos begins at index `start`; groups are listed in ascending order. */
export type GridGroup = { readonly key: string; readonly start: number }

export type PhotoHeader = { readonly key: string; readonly top: number }

export type PhotoLayout = {
  readonly count: number
  readonly x: Int32Array
  readonly y: Int32Array
  readonly w: Int32Array
  readonly h: Int32Array
  /** The height of the whole grid. */
  readonly height: number
  readonly headers: readonly PhotoHeader[]
  /** The space a group heading covers at the top of the view; 0 without groups. */
  readonly headerHeight: number
  /** The photo above and below each photo, -1 where there is none. */
  readonly up: Int32Array
  readonly down: Int32Array
  /** The lowest bottom edge of the photos up to and including each one. */
  readonly reach: Int32Array
}

export type PhotoStep = 'left' | 'right' | 'up' | 'down' | 'home' | 'end'

export type RowsOptions = {
  readonly width: number
  readonly rowHeight: number
  readonly gap: number
  readonly groups?: readonly GridGroup[]
  /** The height of a group heading, its spacing included. */
  readonly headerHeight?: number
}

export type ColumnsOptions = {
  readonly width: number
  readonly columnWidth: number
  readonly gap: number
}

/** The width over height a photo is drawn at: unknown is 3:2, extremes are held to 1:2 and 3:1. */
export function ratioOf(photo: GridPhoto): number {
  const { ratio } = photo
  if (ratio === 0 || !Number.isFinite(ratio)) return 1.5
  return Math.min(3, Math.max(0.5, ratio))
}

type Arrays = Pick<PhotoLayout, 'x' | 'y' | 'w' | 'h' | 'up' | 'down' | 'reach'>

function arrays(count: number): Arrays {
  return {
    x: new Int32Array(count),
    y: new Int32Array(count),
    w: new Int32Array(count),
    h: new Int32Array(count),
    up: new Int32Array(count).fill(-1),
    down: new Int32Array(count).fill(-1),
    reach: new Int32Array(count),
  }
}

function fillReach({ y, h, reach }: Arrays): void {
  let lowest = 0
  for (let i = 0; i < reach.length; i++) {
    lowest = Math.max(lowest, (y[i] as number) + (h[i] as number))
    reach[i] = lowest
  }
}

/** For each photo of `[from, to)`, the horizontally nearest one of `[start, end)` (leftmost on a tie). */
function link(
  { x, w }: Arrays,
  target: Int32Array,
  from: number,
  to: number,
  start: number,
  end: number,
): void {
  const center = (i: number): number => (x[i] as number) * 2 + (w[i] as number)
  let near = start
  for (let i = from; i < to; i++) {
    const at = center(i)
    while (near + 1 < end && Math.abs(center(near + 1) - at) < Math.abs(center(near) - at)) near++
    target[i] = near
  }
}

/**
 * Justified rows: every full row fills the width, the last row of the grid and of each group stays at
 * `rowHeight` or below.
 *
 * @useWhen photos of mixed shapes read left to right in order, with or without headed groups (days, albums).
 * @neverWhen the photos should fill equal columns (`layoutColumns`).
 * @instead layoutColumns
 *
 * @example
 * const layout = layoutRows(photos, { width, rowHeight: 180, gap: 4, groups: days })
 */
export function layoutRows(photos: readonly GridPhoto[], options: RowsOptions): PhotoLayout {
  const width = Math.max(0, Math.floor(options.width))
  const gap = Math.max(0, Math.round(options.gap))
  const { rowHeight, groups = [] } = options
  const headerHeight = groups.length > 0 ? Math.max(0, Math.round(options.headerHeight ?? 32)) : 0
  const count = photos.length
  const out = arrays(count)
  const headers: PhotoHeader[] = []

  let top = 0
  let afterRow = false
  let previousStart = 0
  let previousEnd = 0
  let group = 0
  let start = 0

  while (start < count) {
    while (group < groups.length && (groups[group] as GridGroup).start <= start) {
      const { key } = groups[group] as GridGroup
      const next = groups[group + 1]
      group++
      // A group with no photo of its own draws no heading.
      if (next !== undefined && next.start <= start) continue
      headers.push({ key, top })
      top += headerHeight
      afterRow = false
    }
    const limit = Math.min(count, groups[group]?.start ?? count)

    // Take photos while the row stays narrower than the width at rowHeight.
    let end = start
    let sum = 0
    let full = false
    while (end < limit && !full) {
      const ratio = ratioOf(photos[end] as GridPhoto)
      const gaps = gap * (end - start)
      if ((sum + ratio) * rowHeight + gaps < width) {
        sum += ratio
        end++
        continue
      }
      full = true
      const lone = end === start
      const withIt = (width - gaps) / (sum + ratio)
      if (lone || Math.abs(withIt - rowHeight) < Math.abs((width - gaps + gap) / sum - rowHeight)) {
        sum += ratio
        end++
      }
    }

    const justified = (width - gap * (end - start - 1)) / sum
    const exact = full ? justified : Math.min(rowHeight, justified)
    const height = Math.max(0, full ? Math.round(exact) : Math.floor(exact))
    if (afterRow) top += gap
    let before = 0
    for (let i = start; i < end; i++) {
      const ratio = ratioOf(photos[i] as GridPhoto)
      const offset = gap * (i - start)
      // Rounded from the running edge, so a rounding error never moves a gap.
      const left = Math.round(before * exact + offset)
      before += ratio
      out.x[i] = left
      out.w[i] = Math.max(0, Math.round(before * exact + offset) - left)
      out.y[i] = top
      out.h[i] = height
    }
    if (previousEnd > previousStart) {
      link(out, out.up, start, end, previousStart, previousEnd)
      link(out, out.down, previousStart, previousEnd, start, end)
    }
    top += height
    afterRow = true
    previousStart = start
    previousEnd = end
    start = end
  }

  fillReach(out)
  return { count, ...out, height: top, headers, headerHeight }
}

/**
 * Equal columns, each photo placed in the shortest one (the leftmost on a tie), at its own shape.
 *
 * @useWhen photos of mixed shapes should be seen uncropped at one width, and reading order may wander across columns.
 * @neverWhen order reads strictly left to right, or the photos sit under group headings (`layoutRows`).
 * @instead layoutRows
 *
 * @example
 * const layout = layoutColumns(photos, { width, columnWidth: 240, gap: 4 })
 */
export function layoutColumns(photos: readonly GridPhoto[], options: ColumnsOptions): PhotoLayout {
  const width = Math.max(0, Math.floor(options.width))
  const gap = Math.max(0, Math.round(options.gap))
  const columns = Math.max(1, Math.floor((width + gap) / (Math.max(1, options.columnWidth) + gap)))
  const span = Math.max(0, (width - gap * (columns - 1)) / columns)
  const count = photos.length
  const out = arrays(count)
  const next = new Int32Array(columns)
  const last = new Int32Array(columns).fill(-1)
  let height = 0

  for (let i = 0; i < count; i++) {
    let column = 0
    for (let c = 1; c < columns; c++) if ((next[c] as number) < (next[column] as number)) column = c
    const left = Math.round(column * (span + gap))
    const w = Math.round(column * (span + gap) + span) - left
    const h = Math.round(w / ratioOf(photos[i] as GridPhoto))
    const y = next[column] as number
    out.x[i] = left
    out.y[i] = y
    out.w[i] = w
    out.h[i] = h
    const above = last[column] as number
    out.up[i] = above
    if (above >= 0) out.down[above] = i
    last[column] = i
    next[column] = y + h + gap
    height = Math.max(height, y + h)
  }

  fillReach(out)
  return { count, ...out, height, headers: [], headerHeight: 0 }
}

/** The first index whose value passes, in an array whose passing values are all at the end. */
function firstIndex(values: Int32Array, passes: (value: number) => boolean): number {
  let low = 0
  let high = values.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (passes(values[middle] as number)) high = middle
    else low = middle + 1
  }
  return low
}

/**
 * The photos to draw for a scroll position, as the half open index range `[from, to)`. It covers
 * every photo that intersects the view, `ahead` pixels below it and `behind` pixels above it.
 *
 * @useWhen a grid draws only the photos near the viewport.
 * @neverWhen the grid is small enough to draw whole.
 * @instead revealTop
 *
 * @example
 * const { from, to } = windowOf(layout, scrollTop, viewportHeight, 800, 400)
 */
export function windowOf(
  layout: PhotoLayout,
  scrollTop: number,
  height: number,
  ahead: number,
  behind: number,
): { from: number; to: number } {
  const top = scrollTop - behind
  const bottom = scrollTop + height + ahead
  // Both arrays only grow with the index, in rows and in columns.
  const from = firstIndex(layout.reach, (lowest) => lowest > top)
  const to = firstIndex(layout.y, (y) => y >= bottom)
  return { from, to: Math.max(from, to) }
}

/**
 * The photo a key press moves to from `index`; `index` itself where there is none that way.
 *
 * @useWhen arrow, Home and End keys move the focus or the open photo through a grid.
 * @neverWhen moving through a plain list, where index arithmetic is enough.
 * @instead revealTop
 *
 * @example
 * const next = step(layout, focused, 'down')
 */
export function step(layout: PhotoLayout, index: number, direction: PhotoStep): number {
  const last = layout.count - 1
  if (last < 0) return index
  switch (direction) {
    case 'home':
      return 0
    case 'end':
      return last
    case 'left':
      return Math.max(0, index - 1)
    case 'right':
      return Math.min(last, index + 1)
    case 'up':
    case 'down': {
      const target = (direction === 'up' ? layout.up : layout.down)[index] ?? -1
      return target < 0 ? index : target
    }
  }
}

/**
 * The scroll position that brings a photo into view, its group heading's height kept clear above it;
 * `null` when it is in view already.
 *
 * @useWhen the focus or the open photo moved by key and the grid has to follow.
 * @neverWhen the reader scrolled: following them back fights the wheel.
 * @instead windowOf
 *
 * @example
 * const top = revealTop(layout, next, { scrollTop, height })
 * if (top !== null) scroller.scrollTop = top
 */
export function revealTop(
  layout: PhotoLayout,
  index: number,
  view: { readonly scrollTop: number; readonly height: number },
): number | null {
  const y = layout.y[index]
  if (y === undefined) return null
  const top = y - layout.headerHeight
  const bottom = y + (layout.h[index] as number)
  if (top >= view.scrollTop && bottom <= view.scrollTop + view.height) return null
  // A photo taller than the view shows its top.
  const target = Math.max(0, top < view.scrollTop ? top : Math.min(top, bottom - view.height))
  return target === view.scrollTop ? null : target
}
