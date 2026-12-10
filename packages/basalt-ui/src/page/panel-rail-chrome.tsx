/**
 * What `PanelRail` draws into its frame once the first paint is behind it: the strip's buttons with
 * their tips and badges, the open panel's header, resize handle and body, and the movements. A chunk of its own
 * (`panel-rail.tsx` asks for it), so none of it is in the screen's static graph.
 */
import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactElement, RefObject } from 'react'
import { focusLost } from '../common/focus'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { useFormat } from '../core/format'
import { PANEL_BODY, PanelHandle } from '../core/panel'
import type { PanelHandleProps } from '../core/panel'
import type { Persisted } from '../core/persisted'
import type { IconComponent } from '../core/ports'
import { cubicBezier, MOTION_DURATION_MS, MOTION_EASE_STANDARD } from '../tokens/motion'
import { CountBadge } from '../ui/badge'
import { ScrollArea } from '../ui/scroll-area'
import { Toolbar, ToolbarButton } from '../ui/toolbar'
import { RichTooltip } from '../ui/tooltip'
import { widthStore } from './core/panel-store'
import type { PanelRailBadge, RailPanel } from './panel-rail'
import { PanelHeader, panelKeys, usePanelLabels } from './record-panel'

/** The width the reader dragged the panel to, on this device. */
export const RAIL_WIDTH: Persisted<number | null> = widthStore('rail')

/** Runs `keyframes` on the standard spring, as `--basalt-spring` says it; `false` under reduced motion. */
function spring(element: Element | null, keyframes: Keyframe[]): boolean {
  if (element === null || typeof element.animate !== 'function') return false
  const value = getComputedStyle(element).getPropertyValue('--basalt-spring').trim()
  // A minifier or an app's own sheet may write the duration in seconds.
  const duration = Number.parseFloat(value) * (/^[\d.]+ms/.test(value) ? 1 : 1000)
  if (!(duration > 0)) return false
  element.animate(keyframes, { duration, easing: value.slice(value.indexOf(' ') + 1) })
  return true
}

/** A fade, which moves nothing and so stays under reduced motion. `undefined` where nothing animates. */
function fade(element: Element | null, from: 0 | 1): Animation | undefined {
  if (element === null || typeof element.animate !== 'function') return undefined
  return element.animate([{ opacity: from }, { opacity: 1 - from }], {
    duration: MOTION_DURATION_MS.fast,
    easing: cubicBezier(MOTION_EASE_STANDARD),
    fill: 'forwards',
  })
}

/**
 * An opening or a close: the screen moves from where its centre stood and the panel in from the
 * rail. A switch moves neither: only the strip's marker slides.
 */
export function RailMotion({
  open,
  pushed,
  value,
  listed,
  row,
  surface,
  box,
  openerRef,
}: {
  open: string
  /** How far the panel pushes the screen, in px. */
  pushed: number
  /** What the handle holds, listed or not. */
  value: string
  /** Whether the app has handed the rail any panel yet. */
  listed: boolean
  row: RefObject<HTMLDivElement | null>
  surface: RefObject<HTMLDivElement | null>
  box: RefObject<HTMLElement | null>
  /** What had the focus when the panel opened, for a panel without a button to give it back. */
  openerRef: RefObject<Element | null>
}): null {
  const was = useRef({ open, pushed, value, listed })
  useIsomorphicLayoutEffect(() => {
    const before = was.current
    was.current = { open, pushed, value, listed }
    if ((before.open === '') === (open === '')) return
    if (open !== '') openerRef.current = document.activeElement
    // A panel that arrives with the list (an app whose panels need data passes `[]` first) was open
    // all along: nothing slides.
    if (open !== '' && (!before.listed || before.value === value)) return
    const side = row.current !== null && getComputedStyle(row.current).direction === 'rtl' ? -1 : 1
    const delta = (pushed - before.pushed) / 2
    if (delta !== 0)
      spring(surface.current, [{ translate: `${side * delta}px 0` }, { translate: '0 0' }])
    if (open === '') return
    const slid = spring(box.current, [{ translate: `${side * 100}% 0` }, { translate: '0 0' }])
    if (!slid) fade(box.current, 0)
  }, [open, pushed, value, listed])
  return null
}

function RailBadge({ id, badge }: { id: string; badge: PanelRailBadge }): ReactElement {
  const format = useFormat()
  const dot = typeof badge === 'object' && 'dot' in badge
  const count = typeof badge === 'number' ? badge : 'count' in badge ? badge.count : 0
  const label = typeof badge === 'number' ? format.number(badge) : badge.label
  return (
    <span data-slot="panel-rail-badge" className="pointer-events-none">
      {dot ? (
        <span
          aria-hidden="true"
          className="absolute end-0 top-0 size-2 rounded-full bg-brand animate-enter-item"
        />
      ) : (
        // Off the glyph's corner, on the rail's ground: the chip's own fill is see-through.
        <span
          key={count}
          className="absolute -end-2 -top-1.5 rounded-full bg-background animate-enter-item"
        >
          <CountBadge count={count} aria-hidden="true" />
        </span>
      )}
      <span id={id} className="sr-only">
        {label}
      </span>
    </span>
  )
}

const counts = (badge: PanelRailBadge | undefined): badge is PanelRailBadge => {
  if (badge === undefined) return false
  if (typeof badge === 'number') return badge > 0
  return 'dot' in badge ? badge.dot : badge.count > 0
}

/** One button: its tip, the marker while its panel is open, and its badge beside it. */
function RailButton({
  panel: { id, label, description, shortcut, icon: Icon, badge, buttonAttributes },
  pressed,
  marker,
  register,
  onPress,
}: {
  panel: RailPanel & { icon: IconComponent }
  pressed: boolean
  marker: RefObject<HTMLSpanElement | null>
  register: (element: HTMLElement | null) => void
  onPress: () => void
}): ReactElement {
  const described = useId()
  const counted = counts(badge)
  return (
    <span className="relative flex justify-center">
      <RichTooltip
        title={label}
        side="inline-start"
        {...(description !== undefined && { description })}
        {...(shortcut !== undefined && { shortcut })}
      >
        <ToolbarButton
          {...buttonAttributes}
          ref={register}
          shape="icon"
          variant="ghost"
          aria-label={label}
          aria-pressed={pressed}
          {...(shortcut !== undefined && { 'aria-keyshortcuts': shortcut })}
          {...(counted && { 'aria-describedby': described })}
          data-panel={id}
          className="relative"
          onClick={onPress}
        >
          {pressed && (
            <span
              ref={marker}
              aria-hidden="true"
              data-slot="panel-rail-marker"
              className="absolute inset-0 rounded-ctrl bg-selected"
            />
          )}
          <Icon className="relative size-icon" aria-hidden="true" />
        </ToolbarButton>
      </RichTooltip>
      {counted && <RailBadge id={described} badge={badge} />}
    </span>
  )
}

/** The icon toolbar; the marker slides from the button it stood on. */
export function RailStrip({
  name,
  panels,
  open,
  buttons,
  onPick,
}: {
  name: string
  panels: readonly RailPanel[]
  open: string
  /** Each drawn button by its panel's id, for the frame to give the focus back to. */
  buttons: RefObject<Map<string, HTMLElement>>
  onPick: (id: string) => void
}): ReactElement {
  const marker = useRef<HTMLSpanElement>(null)
  const was = useRef(open)
  useIsomorphicLayoutEffect(() => {
    const before = was.current
    was.current = open
    const from = buttons.current.get(before)
    const to = buttons.current.get(open)
    if (from === undefined || to === undefined || from === to) return
    const dy = from.getBoundingClientRect().top - to.getBoundingClientRect().top
    spring(marker.current, [{ translate: `0 ${dy}px` }, { translate: '0 0' }])
  }, [buttons, open])

  return (
    <Toolbar aria-label={name} orientation="vertical">
      {panels.map((panel) => {
        const { icon } = panel
        if (icon === undefined) return null
        return (
          <RailButton
            key={panel.id}
            panel={{ ...panel, icon }}
            pressed={panel.id === open}
            marker={marker}
            register={(element) => {
              if (element === null) buttons.current.delete(panel.id)
              else buttons.current.set(panel.id, element)
            }}
            onPress={() => onPick(panel.id === open ? '' : panel.id)}
          />
        )
      })}
    </Toolbar>
  )
}

/** The open panel inside its box: the handle on its start edge, the header and the scrolling body. */
export function RailPanelContent({
  panels,
  active,
  box,
  min,
  widest,
  width,
  onClose,
}: {
  panels: readonly RailPanel[]
  active: RailPanel
  box: RefObject<HTMLElement | null>
  min: number
  widest: number
  width: { resize: PanelHandleProps['onResize']; commit: PanelHandleProps['onCommit'] }
  onClose: () => void
}): ReactElement {
  const labels = usePanelLabels()
  const scroll = useRef<HTMLDivElement>(null)
  const entering = useRef<HTMLDivElement>(null)
  const exiting = useRef<HTMLDivElement>(null)

  // The content a switch fades out stays mounted under its key until it has faded.
  const [held, setHeld] = useState({ id: active.id, leaving: '' })
  if (active.id !== held.id) setHeld({ id: active.id, leaving: held.id })
  const leaving = panels.find((panel) => panel.id === held.leaving)

  // Another panel starts at its top, and the two contents cross-fade.
  useIsomorphicLayoutEffect(() => {
    if (scroll.current !== null) scroll.current.scrollTop = 0
    if (held.leaving === '') return
    fade(entering.current, 0)
    const out = fade(exiting.current, 1)
    const drop = (): void => setHeld((now) => ({ ...now, leaving: '' }))
    if (out === undefined) drop()
    else out.onfinish = drop
  }, [held.id, held.leaving])

  return (
    <>
      {/* A room with nothing to resize has no handle: its one width is the room's, not the
          reader's, so no key or double click there touches the remembered one. */}
      {widest > min && (
        <PanelHandle
          panel={box}
          min={min}
          label={labels.resize}
          onResize={width.resize}
          onCommit={width.commit}
        />
      )}
      <PanelHeader
        titleProps={{ 'data-slot': 'panel-rail-title' }}
        closeProps={{ 'data-slot': 'panel-rail-close' }}
        title={active.label}
        onClose={onClose}
        closeLabel={labels.close}
      />
      <ScrollArea ref={scroll} className={PANEL_BODY}>
        <div className="relative">
          {leaving !== undefined && (
            <div
              key={leaving.id}
              ref={exiting}
              inert
              aria-hidden="true"
              className="absolute inset-x-0 top-0"
            >
              {leaving.render()}
            </div>
          )}
          <div key={active.id} ref={entering}>
            {active.render()}
          </div>
        </div>
      </ScrollArea>
    </>
  )
}

/** The keys the panel's box answers: Escape closes it, or is the app's with `onEscape`. */
export function railKeys(
  event: KeyboardEvent<HTMLElement>,
  { onClose, onEscape }: { onClose: () => void; onEscape: (() => void) | undefined },
): void {
  // A popup the panel opened bubbles here from its portal: its keys are its own.
  if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return
  if (onEscape === undefined) {
    panelKeys(event, { onClose })
    // Out of a field, focus stays in the panel, so the next Escape closes it.
    if (event.key === 'Escape' && focusLost()) event.currentTarget.focus()
    return
  }
  if (event.key !== 'Escape' || event.defaultPrevented) return
  event.preventDefault()
  event.stopPropagation()
  onEscape()
}
