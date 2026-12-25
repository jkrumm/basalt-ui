import { useCallback, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import type { Box, BoxSlot } from '../../core/ports'
import type { ChartPane, ChartRange, ChartStretch } from '../contract'
import type { ChartX } from '../types'
import { PaneGutterContext } from '../pane-gutter'
import { PaneToolsContext } from '../pane-tools'
import type { PaneTools } from '../pane-tools'
import { RangeContext } from '../range-context'
import { ServerFrameContext, useServerFrame } from '../sizing'

/** A pane's floor: the `short` chart box (`h-40`), the smallest chart the card draws alone. */
const FLOOR = 160

/**
 * The height `count` panes need at their floors with the 4 px gaps (`gap-1`) between them, in px. The
 * card sets it in rem (px / 16), as `h-40` and `gap-1` are, so it keeps the root size as they do.
 */
export const panesFloorPx = (count: number): number => Math.max(0, count * (FLOOR + 4) - 4)

/** Calls a pane's slot as a component, so a throw lands in the card's boundary and hooks keep their order. */
function PaneSlot({ chart, phase }: { chart: BoxSlot; phase: Box['phase'] }): ReactNode {
  return chart({ height: 'fill', phase })
}

/** One pane's tools: its own legend row's end under its index, and the one the pane above offered. */
function PaneToolsProvider({
  index,
  above,
  offer,
  children,
}: {
  index: number
  above: HTMLElement | null
  offer: (index: number, end: HTMLElement | null) => void
  children: ReactNode
}): ReactElement {
  const own = useCallback((end: HTMLElement | null) => offer(index, end), [index, offer])
  const tools = useMemo<PaneTools>(() => ({ offer: own, above }), [own, above])
  return <PaneToolsContext value={tools}>{children}</PaneToolsContext>
}

/** A weight below zero or not finite counts as none: the pane keeps no share. */
const shareOf = (weight: number | undefined): number =>
  weight === undefined ? 1 : Number.isFinite(weight) && weight > 0 ? weight : 0

/**
 * Each pane's height in a group `outer` px tall, as the column's flex lays it out: the space less the
 * gaps is split by weight, a pane whose share falls under the floor is held at it, and the others split
 * what is left by weight, until no share falls under. The group is never shorter than its floors.
 */
export function paneHeights(outer: number, weights: readonly number[]): number[] {
  const held = weights.map(() => false)
  for (;;) {
    let rest = Math.max(outer, panesFloorPx(weights.length)) - 4 * (weights.length - 1)
    let free = 0
    for (const [i, w] of weights.entries()) {
      if (held[i]) rest -= FLOOR
      else free += w
    }
    const heights = weights.map((w, i) => (held[i] || free === 0 ? FLOOR : (rest * w) / free))
    if (heights.every((h) => h >= FLOOR)) return heights
    for (const [i, h] of heights.entries()) if (h < FLOOR) held[i] = true
  }
}

/**
 * The panes of a `ChartCard` (`panes`): a column that fills the chart box, each pane taking its share
 * by `weight` above a 160 px floor (`h-40`, the `short` box) and its slot called with `height: 'fill'`,
 * 4 px apart. A pane holding a `RangeNavigator` is a strip: its own height and no share (the box still
 * reserves a floor per pane, so the plot above takes the strip's unused part), and
 * its presets sit on the legend row of the pane above where they fit, else under it
 * ({@link PaneToolsContext}). The card grows its
 * box to hold every floor ({@link panesFloorPx}), so five panes at 390 stay readable without a floor
 * in the page. Not exported: `ChartCard` is the one way in, so
 * `./charts` keeps its 13 value symbols (docs/v3/ARCHITECTURE.md section 3).
 */
export function ChartPanes({
  box,
  panes,
  range,
}: {
  box: Box
  panes: readonly ChartPane[]
  range?: ChartRange | undefined
}): ReactElement {
  const frame = useServerFrame()
  const [draft, setDraft] = useState<ChartStretch<ChartX> | null>(null)
  const tapped = useRef<ChartX | null>(null)
  const marked = useMemo(() => ({ range, draft, setDraft, tapped }), [range, draft])
  // What each pane's labels need now; the widest is the gutter a pane with no `y.gutter` of its own locks,
  // so one x is one column. Held per pane, so it follows the labels when data or the window changes.
  const [needs, setNeeds] = useState<ReadonlyMap<string, number>>(() => new Map())
  const report = useCallback((pane: string, left: number | undefined) => {
    setNeeds((was) => {
      const before = was.get(pane)
      if (left === undefined ? before === undefined : Math.abs((before ?? -1) - left) < 0.01)
        return was
      const next = new Map(was)
      if (left === undefined) next.delete(pane)
      else next.set(pane, left)
      return next
    })
  }, [])
  const gutter = needs.size === 0 ? undefined : Math.max(...needs.values())
  const shared = useMemo(() => ({ gutter, report }), [gutter, report])
  // The end of each pane's legend row, by pane: a navigator draws its presets in the one above it.
  const [ends, setEnds] = useState<readonly (HTMLElement | null)[]>([])
  const offer = useCallback((index: number, end: HTMLElement | null) => {
    setEnds((was) =>
      (was[index] ?? null) === end ? was : Object.assign([...was], { [index]: end }),
    )
  }, [])
  // Each pane's share of the box above its floor, the height its server picture is drawn at.
  const outer = box.height === 'fill' ? frame.height : box.height
  const heights =
    outer === undefined
      ? undefined
      : paneHeights(
          outer,
          panes.map((pane) => shareOf(pane.weight)),
        )
  const style: CSSProperties | undefined =
    box.height === 'fill'
      ? undefined
      : { height: `${Math.max(box.height, panesFloorPx(panes.length))}px` }
  return (
    <PaneGutterContext value={shared}>
      <RangeContext value={range === undefined ? undefined : marked}>
        <div
          data-slot="chart-panes"
          className={
            box.height === 'fill'
              ? 'flex h-full min-h-0 flex-col gap-1'
              : 'flex min-h-0 flex-col gap-1'
          }
          style={style}
        >
          {panes.map((pane, index) => (
            <div
              // oxlint-disable-next-line react/no-array-index-key -- a pane is its position in the stack; panes are never reordered
              key={index}
              data-slot="chart-pane"
              // A strip (a `RangeNavigator`) keeps its own height and the other panes take the rest.
              className="min-h-40 min-w-0 grow-(--basalt-chart-pane-grow) basis-0 has-data-basalt-strip:min-h-0 has-data-basalt-strip:shrink-0 has-data-basalt-strip:grow-0 has-data-basalt-strip:basis-auto [&>[data-basalt-chart]]:h-full"
              style={{ '--basalt-chart-pane-grow': shareOf(pane.weight) } as CSSProperties}
            >
              <ServerFrameContext
                value={
                  heights === undefined
                    ? { width: frame.width }
                    : { width: frame.width, height: heights[index]! }
                }
              >
                <PaneToolsProvider index={index} above={ends[index - 1] ?? null} offer={offer}>
                  <PaneSlot chart={pane.chart} phase={box.phase} />
                </PaneToolsProvider>
              </ServerFrameContext>
            </div>
          ))}
        </div>
      </RangeContext>
    </PaneGutterContext>
  )
}
