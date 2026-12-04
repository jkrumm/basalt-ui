import { cva } from 'class-variance-authority'
import { useEffect, useRef } from 'react'
import type { KeyboardEvent, MouseEvent, PointerEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { Button } from './button'
import type { ButtonProps } from './button'

/**
 * The `RemotePad` cva table: the D-pad and the key rows in one column. No axes.
 *
 * @example
 * remotePadVariants() // class string for a hand-built pad
 */
export const remotePadVariants = cva('flex flex-col gap-6')

// A coarse pointer opens the rows up to a 44 px pitch, so the hit areas of two keys never overlap.
const DPAD = 'grid grid-cols-3 gap-2 pointer-coarse:gap-y-4'
// The `key` size draws every key at least 56 px, so the keys need no hit area and sit centred in
// their cell: the round select is wider than an arrow.
const DPAD_KEY = 'grid w-max grid-cols-[auto_auto_auto] place-items-center gap-2 self-center'
const ROW = 'grid auto-cols-fr grid-flow-col gap-2'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const remotePadParts = ['remote-pad'] as const

/** How long a repeating key is held before it repeats, and the pause between two repeats. */
const REPEAT_DELAY = 400
const REPEAT_INTERVAL = 150

export type RemoteKey<K extends string = string> = {
  /** What `onKey` receives. */
  key: K
  /** The key's accessible name, and its text when it has no icon. */
  label: string
  /** Drawn instead of the label. Decorative: the label stays the name. */
  icon?: ReactNode
  /** Holding the key down presses it again and again. On by default for the four arrows only. */
  repeat?: boolean
  variant?: ButtonProps['variant']
  disabled?: boolean
}

export type RemoteDirection = 'up' | 'left' | 'select' | 'right' | 'down'

export type RemotePadProps<K extends string = string> = {
  /** The D-pad cluster. An arrow without an `icon` draws its own. */
  dpad: Readonly<Record<RemoteDirection, RemoteKey<K>>>
  /** Rows of keys under the D-pad (back, home, play; volume); a row splits its width evenly. */
  rows?: readonly (readonly RemoteKey<K>[])[] | undefined
  /** One press of any key, repeats included. */
  onKey: (key: K) => void
  disabled?: boolean
  /**
   * `key` draws the phone remote: arrows 64 px square, a round 80 px select, row keys 56 px high
   * with an iconed key's word under its icon. `default` draws the compact control-height keys.
   */
  size?: 'default' | 'key'
  /** Names the pad: "TV remote". */
  'aria-label': string
  /** Layout only (`max-w-xs`). */
  className?: string
}

/** The arrow's turn from pointing up. */
const ARROWS = { up: '', right: 'rotate-90', down: 'rotate-180', left: '-rotate-90' } as const

const PLACE: Record<RemoteDirection, string> = {
  up: 'col-start-2',
  left: 'col-start-1',
  select: '',
  right: '',
  down: 'col-start-2',
}

function Arrow({ turn }: { turn: string }): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className={cn('size-icon', turn)} fill="none" aria-hidden="true">
      <path
        d="M8 13V3M3.5 7.5 8 3l4.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/**
 * Press and hold. A tap stays a plain click, so a scroll that starts on a key presses nothing; a
 * held pointer presses after the delay and then at the interval, and the click that ends the hold
 * is swallowed. A held Enter repeats the click by itself, so a key that does not repeat refuses it.
 */
function useHoldRepeat(press: () => void, repeat: boolean) {
  const latest = useRef(press)
  const release = useRef<(() => void) | null>(null)
  const repeated = useRef(false)
  useEffect(() => {
    latest.current = press
  })
  useEffect(() => () => release.current?.(), [])

  const stop = (): void => release.current?.()

  return {
    onPointerDown(event: PointerEvent<HTMLElement>): void {
      stop()
      repeated.current = false
      if (!repeat || event.button !== 0) return
      const node = event.currentTarget
      const { pointerId } = event
      let timer = setTimeout(function again() {
        if (node.matches(':disabled')) return stop()
        repeated.current = true
        timer = setTimeout(again, REPEAT_INTERVAL)
        latest.current()
      }, REPEAT_DELAY)
      // Another finger lifting is not the end of this hold.
      const lifted = (end: globalThis.PointerEvent): void => {
        if (end.pointerId === pointerId) stop()
      }
      window.addEventListener('pointerup', lifted)
      window.addEventListener('pointercancel', lifted)
      window.addEventListener('blur', stop)
      release.current = () => {
        clearTimeout(timer)
        window.removeEventListener('pointerup', lifted)
        window.removeEventListener('pointercancel', lifted)
        window.removeEventListener('blur', stop)
        release.current = null
      }
    },
    onPointerLeave: stop,
    onKeyDown(event: KeyboardEvent): void {
      if (!repeat && event.repeat && event.key === 'Enter') event.preventDefault()
    },
    onClick(event: MouseEvent): void {
      // `detail` is 0 for a keyboard or scripted click, which no hold ever ends in.
      const endsHold = repeated.current && event.detail !== 0
      repeated.current = false
      if (!endsHold) press()
    },
    // A long press must not open the system's menu while the key is repeating.
    onContextMenu(event: MouseEvent): void {
      if (release.current !== null) event.preventDefault()
    },
  }
}

type KeyProps = {
  spec: RemoteKey
  press: (key: string) => void
  repeat: boolean
  disabled: boolean
  size: 'default' | 'key'
  /** Where the key sits: an arrow, the round select, or a key of a row. */
  place: 'arrow' | 'select' | 'row'
  glyph?: ReactNode
  className?: string
}

const TOUCH = 'min-w-0 touch-manipulation [-webkit-touch-callout:none]'

/** The Button axes of a key: the compact keys keep the default size, the phone keys take `pad` or `key`. */
function keyAxes(size: KeyProps['size'], place: KeyProps['place']) {
  if (size === 'default') return { size: 'md', shape: 'default', fill: 'w-full' } as const
  if (place === 'arrow') return { size: 'pad', shape: 'icon', fill: '' } as const
  if (place === 'select') return { size: 'pad', shape: 'round', fill: '' } as const
  return { size: 'key', shape: 'default', fill: '' } as const
}

function PadKey({
  spec,
  press,
  repeat,
  disabled,
  size,
  place,
  glyph,
  className,
}: KeyProps): ReactElement {
  const hold = useHoldRepeat(() => press(spec.key), repeat)
  const icon = spec.icon ?? glyph
  // A phone key states its word under its own icon; an arrow's glyph stays a bare arrow.
  const stacked = size === 'key' && spec.icon !== undefined
  const axes = keyAxes(size, place)
  const children =
    icon === undefined ? (
      <span className="truncate">{spec.label}</span>
    ) : (
      <>
        <span className="inline-flex" aria-hidden="true">
          {icon}
        </span>
        {stacked && <span className="max-w-full truncate text-xs">{spec.label}</span>}
      </>
    )
  const common = {
    ...hold,
    type: 'button',
    variant: spec.variant,
    size: axes.size,
    disabled: disabled || spec.disabled === true,
    'data-key': spec.key,
    className: cn(TOUCH, axes.fill, className),
    children,
  } as const
  if (axes.shape === 'icon') return <Button {...common} shape="icon" aria-label={spec.label} />
  const named = icon === undefined || stacked ? undefined : spec.label
  if (axes.shape === 'round') return <Button {...common} shape="round" aria-label={named} />
  return <Button {...common} aria-label={named} />
}

/**
 * A remote control: a D-pad (up, left, select, right, down) over rows of keys, with one `onKey`
 * handler. It sends and shows nothing else: a key is never busy, so three taps are three presses,
 * and what became of a command belongs to the page. Arrows repeat while held; another key repeats
 * with `repeat`.
 *
 * @useWhen the page drives a device or a cursor key by key: a TV, a player, a camera mount
 * @neverWhen the actions have no spatial or remote layout (use Button in a row or a Toolbar)
 * @instead Button, Toolbar
 * @example
 * <RemotePad
 *   aria-label="TV remote"
 *   onKey={send}
 *   dpad={{
 *     up: { key: 'up', label: 'Up' },
 *     left: { key: 'left', label: 'Left' },
 *     select: { key: 'select', label: 'Select', variant: 'primary' },
 *     right: { key: 'right', label: 'Right' },
 *     down: { key: 'down', label: 'Down' },
 *   }}
 *   rows={[[{ key: 'back', label: 'Back' }, { key: 'home', label: 'Home' }]]}
 * />
 */
export function RemotePad<K extends string = string>({
  dpad,
  rows = [],
  onKey,
  disabled = false,
  size = 'default',
  'aria-label': name,
  className,
}: RemotePadProps<K>): ReactElement {
  // Every key that reaches here is one of the specs, so it is a K.
  const press = (key: string): void => onKey(key as K)
  const directions = ['up', 'left', 'select', 'right', 'down'] as const
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a named set of keys, not a form fieldset
      role="group"
      aria-label={name}
      data-slot="remote-pad"
      className={cn(remotePadVariants(), className)}
    >
      <div className={size === 'key' ? DPAD_KEY : DPAD}>
        {directions.map((direction) => (
          <PadKey
            key={direction}
            spec={dpad[direction]}
            press={press}
            repeat={dpad[direction].repeat ?? direction !== 'select'}
            disabled={disabled}
            size={size}
            place={direction === 'select' ? 'select' : 'arrow'}
            glyph={direction === 'select' ? undefined : <Arrow turn={ARROWS[direction]} />}
            className={PLACE[direction]}
          />
        ))}
      </div>
      {rows.length > 0 && (
        <div className="flex flex-col gap-4">
          {rows.map((row) => (
            <div key={row.map((spec) => spec.key).join(' ')} className={ROW}>
              {row.map((spec) => (
                <PadKey
                  key={spec.key}
                  spec={spec}
                  press={press}
                  repeat={spec.repeat ?? false}
                  disabled={disabled}
                  size={size}
                  place="row"
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
