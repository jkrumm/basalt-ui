/**
 * The pointer's line on a part that draws its own time axis (`IntervalTrack`, time-axis `MiniBars`):
 * it reads and writes the shared cursor of a group, so one line runs through the part and the charts
 * above it.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { chartCursor } from '../core/cursor'
import { CV } from '../core/theme'

/** The part's x axis: its two ends as numbers, and the slot a line stands in the middle of. */
export type TimeSpan = { from: number; to: number; step?: number | undefined; date: boolean }

/** The plot's place inside the element that takes the pointer, px. */
export type PlotSpan = (width: number) => { left: number; width: number }

/** Where the line stands as a share of the plot, or `null` off the axis. */
export function ruleShare(x: unknown, span: TimeSpan): number | null {
  const { from, to, step, date } = span
  // Charts whose x types differ never share a line.
  if (date !== x instanceof Date || !(to > from)) return null
  const at = x instanceof Date ? x.getTime() : x
  if (typeof at !== 'number' || at < from || at > to) return null
  if (step === undefined || !(step > 0)) return (at - from) / (to - from)
  const start =
    from + Math.min(Math.floor((at - from) / step), Math.ceil((to - from) / step) - 1) * step
  return ((start + Math.min(start + step, to)) / 2 - from) / (to - from)
}

const noSubscribe = (): (() => void) => () => {}
const nothing = (): null => null

/**
 * The line's share of the plot under `group`'s cursor, and the pointer of `element` written to it.
 * Without a group or a span it does nothing.
 */
export function useTimeCursor(
  /** A state-held node, so a remounted part is listened to again. */
  element: HTMLElement | null,
  input: {
    group: string | undefined
    span: TimeSpan | undefined
    plot: PlotSpan
    /** The element is a layer that takes no pointer: its parent's pointer is read. */
    layer?: boolean
  },
): number | null {
  const { group, span, plot, layer = false } = input
  const active = group !== undefined && span !== undefined
  const cursor = active ? chartCursor(group) : undefined
  const state = useSyncExternalStore(
    cursor?.subscribe ?? noSubscribe,
    cursor?.getState ?? nothing,
    nothing,
  )
  // The latest span and plot, so the listeners stand once.
  const [held] = useState<{ span: TimeSpan | undefined; plot: PlotSpan }>(() => ({ span, plot }))
  Object.assign(held, { span, plot })
  const written = useRef<unknown>(null)
  useEffect(() => {
    const node = layer ? element?.parentElement : element
    if (!active || !node) return undefined
    const own = chartCursor(group)
    const clear = (): void => {
      if (written.current !== null && own.getState() === written.current) own.setState(null)
      written.current = null
    }
    const move = (event: PointerEvent): void => {
      const now = held.span
      if (now === undefined) return
      const box = node.getBoundingClientRect()
      const area = held.plot(box.width)
      const share = (event.clientX - box.left - area.left) / area.width
      if (!(share >= 0 && share <= 1)) return clear()
      const at = now.from + share * (now.to - now.from)
      own.setState({
        anchor: 'value',
        value: { x: now.date ? new Date(at) : at },
        source: 'pointer',
        pinned: false,
      })
      written.current = own.getState()
    }
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerdown', move)
    node.addEventListener('pointerleave', clear)
    return () => {
      node.removeEventListener('pointermove', move)
      node.removeEventListener('pointerdown', move)
      node.removeEventListener('pointerleave', clear)
      clear()
    }
  }, [active, group, element, held, layer])
  if (span === undefined || state?.anchor !== 'value') return null
  return ruleShare(state.value.x, span)
}

const LINE: CSSProperties = {
  position: 'absolute',
  width: 0,
  translate: '-0.5px 0',
  borderInlineStartWidth: 1,
  borderInlineStartStyle: 'dashed',
  borderInlineStartColor: CV.crosshair,
  pointerEvents: 'none',
}

/** The line itself, over its part's plot: `left` is its place in the part's box. */
export function TimeRule(props: {
  left: number | string
  top?: number
  height?: number
}): ReactElement {
  const { left, top = 0, height } = props
  return (
    <span
      aria-hidden="true"
      data-slot="time-rule"
      style={{ ...LINE, left, top, ...(height === undefined ? { bottom: 0 } : { height }) }}
    />
  )
}
