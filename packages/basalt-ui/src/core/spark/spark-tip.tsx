/**
 * The tooltip of a `Sparkline` and `MiniBars`: the point's name over its value, on the raised
 * surface the chart kinds' tooltip wears, in the top layer so a card that clips its overflow (a
 * StatCard's chart box) does not cut it. Hand-placed over the plot, above the point or below it where
 * the window leaves no room; the surface wears the chart tooltip's tokens (`.basalt-tip` in
 * `charts/chart-box.module.css`), restated in utilities because `core` does not import the charts
 * sheet; change the two together. A visual aid only, never the way a value is read (the label row and the
 * live region are).
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { useIsomorphicLayoutEffect } from '../../common/isomorphic-layout-effect'

/** Milliseconds a pointer rests before the tip shows, so one crossing a table of sparklines flashes none. */
const SHOW_DELAY = 150
/** Air between the tip and the plot, px. */
const GAP = 6
/** Air to the window's edge, px. */
const EDGE = 8

export type SparkTipProps = {
  plot: HTMLElement
  /** The point the tip names, and its place across the plot: client x. */
  index: number
  xOf: (index: number, plot: HTMLElement) => number
  title: string | null
  value: string
}

export function SparkTip({ plot, index, xOf, title, value }: SparkTipProps): ReactElement | null {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), SHOW_DELAY)
    return () => clearTimeout(timer)
  }, [])
  useIsomorphicLayoutEffect(() => {
    const el = ref.current
    if (el === null) return
    if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) el.showPopover()
    const box = plot.getBoundingClientRect()
    const width = el.offsetWidth
    const height = el.offsetHeight
    const room = document.documentElement.clientWidth
    const left = Math.min(Math.max(xOf(index, plot) - width / 2, EDGE), room - width - EDGE)
    const above = box.top - height - GAP
    el.style.left = `${Math.max(left, 0)}px`
    el.style.top = `${above >= EDGE ? above : box.bottom + GAP}px`
  }, [shown, index, value, title, plot, xOf])
  if (!shown) return null
  return createPortal(
    <div
      ref={ref}
      popover="manual"
      data-slot="spark-tip"
      aria-hidden="true"
      className="pointer-events-none fixed inset-auto m-0 flex max-w-[min(20rem,80vw)] flex-col gap-0.5 overflow-visible rounded-chip border border-border bg-popover px-2 py-1 text-xs shadow-overlay"
    >
      {title === null ? null : <span className="text-muted-foreground">{title}</span>}
      <span className="font-medium tabular-nums">{value}</span>
    </div>,
    document.body,
  )
}
