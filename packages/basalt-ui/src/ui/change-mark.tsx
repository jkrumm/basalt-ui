import { renderElement } from '@ui-sdk/react/primitive'
import type { RenderProp } from '@ui-sdk/react/primitive'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, FocusEvent, PointerEvent, ReactElement } from 'react'
import { useChangeHover } from '../core/change-hover'
import { cn } from '../core/cn'
import { change as words } from '../core/messages/change'
import { useText } from '../core/messages/use-text'
import { Tooltip } from './tooltip'

export { useChangeHover, type ChangeHover } from '../core/change-hover'

// An outline is drawn on `::before`: a border of the button's own would shrink its `100%`, and the hit area with it.

/**
 * The `ChangeMark` cva table: a 12 px square whose ink is the change's state. `data-lit` (the change
 * is hovered or focused somewhere on the page) draws the outline.
 *
 * @example
 * changeMarkVariants({ state: 'working' }) // class string for a hand-drawn mark
 */
export const changeMarkVariants = cva(
  'relative inline-block size-3 shrink-0 after:absolute after:top-1/2 after:left-1/2 after:h-[min(1.5rem,calc(100%+var(--basalt-hit-gap,100rem)))] after:w-[min(1.5rem,calc(100%+var(--basalt-hit-gap,100rem)))] after:-translate-1/2 pointer-coarse:after:h-[min(2.75rem,calc(100%+var(--basalt-hit-gap,100rem)))] pointer-coarse:after:w-[min(2.75rem,calc(100%+var(--basalt-hit-gap,100rem)))] rounded-[3px] outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand data-lit:outline-2 data-lit:outline-foreground',
  {
    variants: {
      state: {
        shipped: 'bg-muted-foreground/70',
        working: 'bg-foreground',
        ready:
          'before:absolute before:inset-0 before:rounded-[inherit] before:border before:border-foreground',
        blocked:
          'before:absolute before:inset-0 before:rounded-[inherit] before:border-2 before:border-dotted before:border-muted-foreground',
        stuck: 'bg-warn outline-1 outline-warn',
        asks: 'bg-brand',
      },
    },
    defaultVariants: { state: 'working' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const changeMarkParts = ['change-mark'] as const

/**
 * shipped, at work, can start (full outline), cannot start yet (dotted outline), stuck (amber), asks
 * (accent: it waits for the reader).
 */
export type ChangeState = NonNullable<VariantProps<typeof changeMarkVariants>['state']>

/** The message key of each state's word. */
const STATE_WORD = {
  shipped: 'change.shipped',
  working: 'change.working',
  ready: 'change.ready',
  blocked: 'change.blocked',
  stuck: 'change.stuck',
  asks: 'change.asks',
} as const satisfies Record<ChangeState, string>

export type ChangeMarkProps = Omit<ComponentProps<'button'>, 'children' | 'className'> & {
  /** The change's id: every mark of one id lights together across the page. */
  change: string
  /** The change's name, shown on hover and read with the state. */
  label: string
  state?: ChangeState | undefined
  /** The element to draw in place of the `button`: `<span />` inside a row that is itself a control. */
  render?: RenderProp | undefined
  /** Layout only (`mt-2`). Size and paint belong to the table. */
  className?: string | undefined
}

/**
 * One change as one square, the same in every place: solid grey shipped, solid ink at work, a full
 * outline can start, a dotted outline cannot yet, amber stuck, accent asks the reader. Hovering or focusing it names it and
 * lights every mark of the same `change` on the page. A row of a flat `RowList` joins the same light
 * with its `change`, a `DataTable` row with `getChangeId`, anything else (a bar, a node of a flow)
 * with `useChangeHover(change)`. The element carries `data-change` with that id, so the app
 * finds its mark to light it from elsewhere or to animate it from one place to the next.
 *
 * @useWhen one change (a ticket, a task, a run) appears in several parts of a page and the reader should follow it
 * @neverWhen the square stands for a count, a state per period or a health (use Meter, Waffle, MiniBars or Status)
 * @instead Waffle, Status, MiniBars
 * @example
 * <ChangeMark change="12646" label="A belt of stations" state="working" onClick={open} />
 */
export function ChangeMark({
  change,
  label,
  state = 'working',
  render,
  className,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...props
}: ChangeMarkProps): ReactElement {
  const word = useText(words)(STATE_WORD[state])
  const name = `${label}, ${word}`
  const hover = useChangeHover(change)
  const element = renderElement(
    'button',
    {
      type: render === undefined ? 'button' : undefined,
      ...props,
      'aria-label': name,
      'data-slot': 'change-mark',
      'data-name': 'change-mark',
      'data-state': state,
      'data-change': change,
      'data-basalt-hit': '',
      'data-lit': hover.lit ? '' : undefined,
      className: cn(changeMarkVariants({ state }), className),
      onPointerEnter: (event: PointerEvent<HTMLButtonElement>) => {
        onPointerEnter?.(event)
        hover.enter()
      },
      onPointerLeave: (event: PointerEvent<HTMLButtonElement>) => {
        onPointerLeave?.(event)
        hover.leave()
      },
      onFocus: (event: FocusEvent<HTMLButtonElement>) => {
        onFocus?.(event)
        hover.focus()
      },
      onBlur: (event: FocusEvent<HTMLButtonElement>) => {
        onBlur?.(event)
        hover.blur()
      },
    },
    render,
  )
  return (
    <Tooltip label={name} delay={100}>
      {element}
    </Tooltip>
  )
}
