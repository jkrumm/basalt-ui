/**
 * The marked stretch over a plot (`range`): the veil outside it, its two edges, the gestures that
 * make and move it, and the live region that reads it. Listeners sit on the chart's root in the
 * capture phase, so a press that stays put reaches the engine untouched (selection, focus, tooltip)
 * and one that drags never turns into a click. Nothing here changes the domain.
 */
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { CSSProperties, ReactElement, RefObject } from 'react'
import { useFormat } from '../../core/format'
import { useMessages } from '../../core/messages/use-messages'
import type { Translate } from '../../core/messages/use-messages'
import { charts } from '../../core/messages/charts'
import type { ChartRange, ChartStretch } from '../contract'
import { DIMMED } from '../core/theme'
import {
  bucketAt,
  bucketsOf,
  columnsOf,
  describeSpan,
  spanOf,
  spanOfValue,
  valueOfSpan,
} from '../range-model'
import type { Bucket, RangeWords, Span } from '../range-model'
import type { ChartX } from '../types'

/** Under this much movement, px, a press is a click. */
const DRAG_PX = 5
/** The grab width of an edge, px. */
const HANDLE_PX = 12

/** The plot inside the chart box and each x value's px in it, as the engine laid them out. */
export type RangeGeometry = {
  x: number
  y: number
  width: number
  height: number
  /** An x value's share of the plot's width, `null` off the axis. */
  fraction: (x: ChartX) => number | null
}

export type RangeBrushProps = {
  range: ChartRange
  /** Every datum's x, in data order. */
  values: readonly ChartX[]
  format: ((x: ChartX) => string) | undefined
  geometry: RangeGeometry | null
  /** The x of the datum in focus, for the keyboard. */
  focused: () => ChartX | null
  draft: ChartStretch<ChartX> | null
  setDraft: (draft: ChartStretch<ChartX> | null) => void
  /** The x one tap marked: a second tap elsewhere takes the stretch between. */
  tapped: RefObject<ChartX | null>
  /** `false`: a touch on the plot marks nothing (`compare`, whose tap stays the tooltip's). */
  taps?: boolean | undefined
  /** A slot axis (`x.end`): a column is its stretch's own ends, not halfway between two points. */
  slots?: boolean | undefined
}

type Press = {
  id: number
  x: number
  y: number
  anchor: number
  head: number
  touch: boolean
  /** A press on an edge drags at once: it has no click to keep. */
  dragging: boolean
}

const EDGES = ['start', 'end'] as const

const veil: CSSProperties = {
  position: 'absolute',
  pointerEvents: 'none',
  background: 'var(--basalt-chart-guide-halo, var(--basalt-card-face))',
  opacity: 1 - DIMMED,
}

const handle: CSSProperties = {
  position: 'absolute',
  width: HANDLE_PX,
  marginInlineStart: -HANDLE_PX / 2,
  padding: 0,
  border: 0,
  background:
    'linear-gradient(var(--basalt-ink-muted), var(--basalt-ink-muted)) center / 2px 100% no-repeat',
  cursor: 'ew-resize',
  touchAction: 'none',
  pointerEvents: 'auto',
}

const srOnly: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
}

/** The sentences of a stretch in the reader's words. */
export const rangeWords = (t: Translate<typeof charts>): RangeWords => ({
  to: (from, to, length) => t('charts.rangeSpan', from, to, length),
  one: (at, length) => t('charts.rangeStep', at, length),
  points: (n) => t('charts.rangePoints', n),
})

export function RangeBrush(props: RangeBrushProps): ReactElement {
  const { range, values, geometry, draft, setDraft } = props
  const t = useMessages(charts)
  const f = useFormat()
  const layer = useRef<HTMLDivElement>(null)
  const press = useRef<Press | null>(null)
  /** The click a drag's release fires, not to reach the engine. */
  const swallow = useRef(false)
  /** The keyboard's stretch: it grows from the focused datum until Enter or Escape. */
  const keys = useRef<{ anchor: number; head: number } | null>(null)
  const [said, setSaid] = useState('')

  const buckets = bucketsOf(values, range.snap?.bind(range))
  const plot = geometry && { left: geometry.x, right: geometry.x + geometry.width }
  const columns =
    geometry && plot
      ? columnsOf(
          buckets,
          (x) => {
            const at = geometry.fraction(x)
            return at === null ? null : geometry.x + at * geometry.width
          },
          plot,
          props.slots,
        )
      : []
  const span = spanOfValue(buckets, draft ?? range.value)

  const say = (next: Span | null): void => {
    setSaid(
      next === null
        ? ''
        : describeSpan(buckets, next, {
            format: props.format,
            f,
            words: rangeWords(t),
          }),
    )
  }
  const preview = (next: Span): void => {
    setDraft(valueOfSpan(buckets, next))
    say(next)
  }
  const commit = (next: Span | null): void => {
    setDraft(null)
    say(next)
    range.onChange(next === null ? null : valueOfSpan(buckets, next))
  }
  const drop = (): void => {
    press.current = null
    keys.current = null
    setDraft(null)
    say(spanOfValue(buckets, range.value))
  }

  /** The pointer's px in the chart box. */
  const local = (event: PointerEvent): { x: number; y: number } => {
    const box = layer.current?.getBoundingClientRect()
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }
  }

  const onPointerDown = useEffectEvent((event: PointerEvent, root: HTMLElement) => {
    swallow.current = false
    if (geometry === null || columns.length === 0 || event.button > 0 || !event.isPrimary) return
    if (inReadout(event)) return
    const at = local(event)
    // `compare` alone leaves a finger to scroll and the tooltip, on an edge handle too.
    if (props.taps === false && event.pointerType === 'touch') return
    const edge = (event.target as Element).closest('[data-range-handle]')
    const inPlot =
      at.x >= geometry.x &&
      at.x <= geometry.x + geometry.width &&
      at.y >= geometry.y &&
      at.y <= geometry.y + geometry.height
    if (edge === null && !inPlot) return
    const held = edge === null ? null : spanOfValue(buckets, range.value)
    const start = edge?.getAttribute('data-range-handle') === 'start'
    const anchor = held === null ? bucketAt(columns, at.x) : held[start ? 1 : 0]
    const head = held === null ? anchor : held[start ? 0 : 1]
    // A plot that shows no datum has nothing to mark.
    if (anchor < 0) return
    if (keys.current !== null) drop()
    press.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      anchor,
      head,
      touch: event.pointerType === 'touch',
      dragging: held !== null,
    }
    if (held !== null) {
      event.stopPropagation()
      root.setPointerCapture?.(event.pointerId)
    }
  })

  const onPointerMove = useEffectEvent((event: PointerEvent, root: HTMLElement) => {
    const now = press.current
    if (now === null || now.id !== event.pointerId) return
    // Released outside the chart before it was a drag: no `pointerup` came, and a hover drags nothing.
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      drop()
      return
    }
    if (!now.dragging) {
      // A finger that moves scrolls the page or scrubs the tooltip: touch marks by tapping.
      if (Math.hypot(event.clientX - now.x, event.clientY - now.y) < DRAG_PX) return
      if (now.touch) {
        press.current = null
        return
      }
      now.dragging = true
      root.setPointerCapture?.(event.pointerId)
      // The engine sees no more moves: let its tooltip and crosshair go.
      root.querySelector('.basalt-chart')?.dispatchEvent(new MouseEvent('mouseleave'))
      window.getSelection()?.removeAllRanges()
    }
    event.preventDefault()
    const under = bucketAt(columns, local(event).x)
    if (under < 0) return
    now.head = under
    preview(spanOf(now.anchor, now.head))
  })

  const onPointerUp = useEffectEvent((event: PointerEvent) => {
    const now = press.current
    if (now === null || now.id !== event.pointerId) return
    press.current = null
    if (now.dragging) {
      swallow.current = true
      props.tapped.current = null
      commit(spanOf(now.anchor, now.head))
      return
    }
    const held = spanOfValue(buckets, range.value)
    const inside = held !== null && now.anchor >= held[0] && now.anchor <= held[1]
    if (!now.touch) {
      // A click beside the stretch clears it; the click itself goes on to selection and focus.
      if (held !== null && !inside) commit(null)
      return
    }
    const marked = props.tapped.current
    const from = marked === null ? -1 : buckets.findIndex((b) => b.xs.some((v) => sameX(v, marked)))
    const single = held !== null && held[0] === from && held[1] === from
    if (single && from !== now.anchor) {
      props.tapped.current = null
      commit(spanOf(from, now.anchor))
      return
    }
    props.tapped.current = inside ? null : ((buckets[now.anchor] as Bucket).xs[0] as ChartX)
    commit(inside ? null : [now.anchor, now.anchor])
  })

  const onPointerCancel = useEffectEvent(() => {
    if (press.current !== null) drop()
  })

  const onClick = useEffectEvent((event: Event) => {
    if (!swallow.current) return
    swallow.current = false
    event.stopPropagation()
    event.preventDefault()
  })

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // The read-out's button keeps its own keys, Escape aside.
    if (inReadout(event) && event.key !== 'Escape') return
    // A draft dropped from outside (the read-out's zoom) takes the keys' stretch with it.
    if (draft === null) keys.current = null
    const take = (): void => {
      event.preventDefault()
      event.stopPropagation()
    }
    const last = buckets.length - 1
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const edge = (event.target as Element).closest('[data-range-handle]')
    if (event.key === 'Escape') {
      if (keys.current === null && press.current === null && draft === null) {
        if (range.value === null) return
        take()
        commit(null)
        return
      }
      take()
      drop()
      return
    }
    if (edge !== null && step !== 0) {
      take()
      const held = spanOfValue(buckets, range.value)
      if (held === null) return
      const [a, b] = held
      const next: Span =
        edge.getAttribute('data-range-handle') === 'start'
          ? [Math.min(b, Math.max(0, a + step)), b]
          : [a, Math.max(a, Math.min(last, b + step))]
      commit(next)
      return
    }
    if (event.shiftKey && step !== 0) {
      let now = keys.current
      if (now === null) {
        const x = props.focused()
        const at = x === null ? -1 : buckets.findIndex((b) => b.xs.some((v) => sameX(v, x)))
        if (at < 0) return
        // In the marked stretch the arrow widens it on that side; elsewhere a new one starts.
        const held = spanOfValue(buckets, range.value)
        now =
          held === null || at < held[0] || at > held[1]
            ? { anchor: at, head: at }
            : step > 0
              ? { anchor: held[0], head: held[1] }
              : { anchor: held[1], head: held[0] }
      }
      take()
      keys.current = { anchor: now.anchor, head: Math.min(last, Math.max(0, now.head + step)) }
      preview(spanOf(keys.current.anchor, keys.current.head))
      return
    }
    if (keys.current === null) return
    if (event.key === 'Enter') {
      take()
      const { anchor, head } = keys.current
      keys.current = null
      commit(spanOf(anchor, head))
    } else if (step !== 0) drop()
  })

  /** A keyboard draft does not outlive the focus that made it. */
  const onFocusOut = useEffectEvent((event: FocusEvent, root: HTMLElement) => {
    if (keys.current !== null && !root.contains(event.relatedTarget as Node | null)) drop()
  })

  useEffect(() => {
    const root = layer.current?.closest<HTMLElement>('[data-basalt-chart]')
    if (!root) return undefined
    const stop = new AbortController()
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      listen: (event: HTMLElementEventMap[K]) => void,
    ): void => root.addEventListener(type, listen, { capture: true, signal: stop.signal })
    on('pointerdown', (event) => onPointerDown(event, root))
    on('pointermove', (event) => onPointerMove(event, root))
    on('pointerup', (event) => onPointerUp(event))
    on('pointercancel', () => onPointerCancel())
    on('click', (event) => onClick(event))
    on('keydown', (event) => onKeyDown(event))
    on('focusout', (event) => onFocusOut(event, root))
    return () => stop.abort()
  }, [])

  const left = span && columns[span[0]]?.left
  const right = span && columns[span[1]]?.right
  return (
    <div
      ref={layer}
      data-basalt-range=""
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    >
      {geometry && plot && span && typeof left === 'number' && typeof right === 'number' && (
        <>
          <div
            data-range-veil="before"
            style={{
              ...veil,
              top: geometry.y,
              height: geometry.height,
              left: plot.left,
              width: left - plot.left,
            }}
          />
          <div
            data-range-veil="after"
            style={{
              ...veil,
              top: geometry.y,
              height: geometry.height,
              left: right,
              width: plot.right - right,
            }}
          />
          {EDGES.map((edge) => {
            const i = edge === 'start' ? span[0] : span[1]
            return (
              <button
                key={edge}
                type="button"
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a range input cannot be an edge standing over the plot
                role="slider"
                data-range-handle={edge}
                aria-label={t(edge === 'start' ? 'charts.rangeStart' : 'charts.rangeEnd')}
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={buckets.length - 1}
                aria-valuenow={i}
                aria-valuetext={String(
                  props.format?.((buckets[i] as Bucket).from) ??
                    labelOf((buckets[i] as Bucket).from),
                )}
                style={{
                  ...handle,
                  ...(props.taps === false && { touchAction: 'pan-y' }),
                  top: geometry.y,
                  height: geometry.height,
                  left: edge === 'start' ? left : right,
                }}
              />
            )
          })}
        </>
      )}
      <span aria-live="polite" data-range-live="" style={srOnly}>
        {said}
      </span>
    </div>
  )
}

const inReadout = (event: Event): boolean =>
  (event.target as Element).closest('[data-range-readout]') !== null

const sameX = (a: ChartX, b: ChartX): boolean =>
  a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b

const labelOf = (x: ChartX): string =>
  x instanceof Date ? x.toISOString().slice(0, 16).replace('T', ' ') : String(x)
