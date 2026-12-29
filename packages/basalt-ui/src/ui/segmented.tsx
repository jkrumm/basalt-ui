import { useFieldControl } from '@ui-sdk/react/field'
import { Toggle as SdkToggle, ToggleGroup as SdkToggleGroup } from '@ui-sdk/react/toggle'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { createContext, useContext, useRef, useState } from 'react'
import type { ComponentProps, KeyboardEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { scopeClass, useControlScope } from '../core/control-scope'
import type { Undefinable } from './button'

/**
 * The `Segmented` cva table: the drawn track holding a row of options; the selected one is drawn
 * raised. The track is tinted with an ink mix, so it reads on a card and on the page alike. Each
 * option sizes to its label on one line; a row wider than its track scrolls sideways rather than break
 * a label. The track is at least one control high on every pointer; a coarse one gets a 44 px target
 * per option through its `::after`, and `--basalt-hit-reach` is how far that target passes the track.
 * `variant="chips"` draws no track: loose options that wrap onto further lines, for filters.
 *
 * @example
 * segmentedVariants({ size: 'sm' })
 */
export const segmentedVariants = cva('group/segmented inline-flex min-w-0 max-w-full', {
  variants: {
    variant: {
      track: 'rounded-ctrl bg-accent',
      chips: '',
    },
    size: {
      md: 'min-h-ctl pointer-coarse:[--basalt-hit-reach:max(0px,calc((2.75rem-var(--basalt-ctl-h))/2))]',
      sm: 'min-h-6 pointer-coarse:[--basalt-hit-reach:0.625rem]',
    },
    fill: {
      true: 'flex w-full',
      false: '',
    },
  },
  compoundVariants: [
    { variant: 'chips', class: 'min-h-0 pointer-coarse:[--basalt-hit-reach:0px]' },
  ],
  defaultVariants: { variant: 'track', size: 'md', fill: false },
})

// The scroll box inside the track. It clips on both axes, so for a coarse pointer it is as tall as
// the option's hit target: padding grows it past the track and the same negative margin takes it out
// of the layout. It is the toggle group itself, and the options' focus ring sits inside them so this
// box does not clip it.
const SCROLLER =
  'relative flex min-w-0 flex-1 items-stretch overflow-x-auto overflow-y-hidden rounded-[inherit] -my-(--basalt-hit-reach,0px) px-0.5 py-[calc(var(--basalt-hit-reach,0px)+0.125rem)] [scrollbar-width:none]'

// Loose chips wrap instead: nothing scrolls, so nothing clips and the box needs no reach.
const WRAPPER = 'flex min-w-0 flex-1 flex-wrap gap-1'

// The pressed option draws the raised face itself, in CSS: the server HTML shows the selection, and
// no measured rect decides where it sits.
// Forced colors drop the fill and the shadow: an outline marks the selection (no layout box of its own).
const OWN_FACE =
  'data-pressed:bg-segment data-pressed:shadow-raised forced-colors:data-pressed:outline-2 forced-colors:data-pressed:-outline-offset-2 forced-colors:data-pressed:outline-current'

/**
 * The `SegmentedItem` cva table: one option. Its drawn height is the track's; the `::after` overlay
 * reaches 24 px for a fine pointer and 44 px for a coarse one.
 *
 * @example
 * segmentedItemVariants({ size: 'md' })
 */
export const segmentedItemVariants = cva(
  `relative z-1 flex flex-auto shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-chip text-center font-medium text-muted-foreground transition-colors select-none motion-reduce:transition-none group-data-[fill=true]/segmented:flex-1 group-data-[fill=true]/segmented:basis-0 focus-ring focus-visible:-outline-offset-2 after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-6 after:-translate-y-1/2 pointer-coarse:after:min-h-11 hover:text-foreground data-pressed:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50`,
  {
    variants: {
      variant: {
        track: OWN_FACE,
        chips:
          'flex-none min-h-6 pointer-coarse:min-h-11 hover:bg-accent data-pressed:bg-selected forced-colors:data-pressed:outline-2 forced-colors:data-pressed:-outline-offset-2 forced-colors:data-pressed:outline-current',
      },
      size: {
        md: 'px-3 text-sm',
        sm: 'px-2 text-xs',
      },
    },
    // A chip is one size of text whatever the row's `size` is.
    compoundVariants: [{ variant: 'chips', class: 'px-2 text-xs' }],
    defaultVariants: { variant: 'track', size: 'md' },
  },
)

/** Each part's `data-name` to its `data-slot`: the item's is UI SDK's. Read by the generator for `SLOTS`. */
export const segmentedParts = {
  segmented: 'segmented',
  'segmented-item': 'toggle',
} as const

type Size = NonNullable<VariantProps<typeof segmentedVariants>['size']>

type Look = NonNullable<VariantProps<typeof segmentedVariants>['variant']>

type Group = {
  size: Size | null | undefined
  variant: Look | null | undefined
  select: ((value: string) => void) | undefined
  /** True while an arrow key is down: the focus it moves is a selection. */
  viaArrow: { current: boolean } | undefined
}
const GroupContext = createContext<Group>({
  size: undefined,
  variant: undefined,
  select: undefined,
  viaArrow: undefined,
})

export type SegmentedOption<V extends string = string> = {
  value: V
  label: ReactNode
  /** How many the option holds, printed after its label as given: format a large figure first. */
  count?: number | string
  disabled?: boolean
  /** Names an option whose label is an icon. */
  'aria-label'?: string
}

type Shared = Omit<VariantProps<typeof segmentedVariants>, 'fill'> & {
  /** `chips` draws loose options that wrap, with no track; `track` (default) is the drawn switch. */
  /** The track takes its box's width and every option an equal share of it (a phone's full-width switch). */
  fill?: boolean
  disabled?: boolean
  /** Layout only (`w-full`, `mt-2`). Height belongs to `size`. */
  className?: string
  /** Names the group; a wrapping `<fieldset>` legend or `aria-labelledby` does too. */
  'aria-label'?: string
  'aria-labelledby'?: string
}

type Items<V extends string> =
  | {
      /** The options as data; use `children` with `SegmentedItem` when an option has its own layout. */
      options: readonly SegmentedOption<V>[]
      children?: never
    }
  | { options?: never; children: ReactNode }

type Single<V extends string> = {
  multiple?: false
  value?: V
  defaultValue?: V
  /** Fires with the new value. Picking the selected option again keeps it: there is no empty state. */
  onValueChange?: (value: V) => void
}

type Multiple<V extends string> = {
  /** Several options can be on at once; each is drawn raised. */
  multiple: true
  value?: readonly V[]
  defaultValue?: readonly V[]
  onValueChange?: (value: V[]) => void
}

/** `V` is the options' value union, so a bound field of that union takes the writer as it is. */
export type SegmentedProps<V extends string = string> = Shared &
  Items<V> &
  (Single<V> | Multiple<V>)

const ARROWS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'])

/** The `data-*` attributes a caller passed: a test id or a hook, read off the root. Other props belong to the group. */
function dataAttributes(props: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('data-')))
}

/**
 * A row of options on UI SDK's toggle group. Single select (the default) keeps exactly one option
 * on and draws it raised; the arrow keys move the selection through the options in DOM order.
 * `multiple` lets several be on. The raised face is CSS on the pressed option, so a server render
 * shows the selection with no script. Works with no provider.
 *
 * @useWhen a view or a range is one of two to five short options switched in place, or (`variant="chips"`) rows are filtered by chips with a count each
 * @neverWhen a track's options are more than five (use Select or chips), or they open different pages (use Tabs or InnerNav)
 * @instead Select, Tabs, InnerNav
 * @example
 * <Segmented value={range} onValueChange={setRange} aria-label="Range"
 *   options={[{ value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }]} />
 * <Segmented variant="chips" multiple aria-label="State" options={[{ value: 'open', label: 'Open', count: 4 }]} />
 * <Segmented multiple defaultValue={['a']} aria-label="Series">
 *   <SegmentedItem value="a">A</SegmentedItem><SegmentedItem value="b">B</SegmentedItem>
 * </Segmented>
 */
export function Segmented<V extends string = string>(props: SegmentedProps<V>): ReactElement {
  // The toggle group speaks plain strings; every string it reports is one of the options' values.
  const {
    size: ownSize,
    variant: ownVariant,
    fill = false,
    className,
    options,
    children,
    ...rest
  } = props as unknown as SegmentedProps
  const scope = useControlScope()
  const size = ownSize ?? scope?.size
  const variant = ownVariant ?? 'track'
  const multiple = rest.multiple === true
  const [inner, setInner] = useState<string | undefined>(
    rest.multiple === true ? undefined : rest.defaultValue,
  )
  const current = rest.multiple === true ? undefined : (rest.value ?? inner)
  const viaArrow = useRef(false)
  // The group is a field's control: unclaimed, UI SDK's Field names its first button instead.
  const field = useFieldControl()

  const select = (value: string): void => {
    if (rest.multiple === true) return
    if (value === current) return
    setInner(value)
    rest.onValueChange?.(value)
  }

  const groupValue =
    rest.multiple === true
      ? {
          value: rest.value === undefined ? undefined : [...rest.value],
          defaultValue: rest.defaultValue === undefined ? undefined : [...rest.defaultValue],
        }
      : { value: current === undefined ? [] : [current] }

  const groupProps = {
    multiple,
    // A single select never ends up with nothing on.
    deselectable: multiple,
    disabled: rest.disabled,
    'aria-label': rest['aria-label'],
    'aria-labelledby': rest['aria-labelledby'],
    ...groupValue,
    onValueChange: (next: string[]): void => {
      if (rest.multiple === true) rest.onValueChange?.(next)
      else if (next[0] !== undefined) select(next[0])
    },
  }

  return (
    <GroupContext value={{ size, variant, select: multiple ? undefined : select, viaArrow }}>
      <div
        {...dataAttributes(rest)}
        data-slot="segmented"
        data-name="segmented"
        data-variant={variant}
        data-fill={fill}
        data-multiple={multiple ? '' : undefined}
        className={cn(segmentedVariants({ variant, size, fill }), scopeClass(scope), className)}
      >
        <SdkToggleGroup
          {...(groupProps as ComponentProps<typeof SdkToggleGroup>)}
          // The scroller is basalt's own box, not a part: it carries no `data-slot`.
          render={({ 'data-slot': _slot, ...group }: Record<string, unknown>) => (
            <div {...(field ? field.props(group) : group)} />
          )}
          className={variant === 'chips' ? WRAPPER : SCROLLER}
          onKeyDownCapture={(event: KeyboardEvent) => {
            viaArrow.current = ARROWS.has(event.key)
          }}
          onKeyUpCapture={() => {
            viaArrow.current = false
          }}
        >
          {options === undefined
            ? children
            : options.map((option) => (
                <SegmentedItem
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  aria-label={option['aria-label']}
                >
                  {option.label}
                  {option.count === undefined ? null : (
                    <span className="text-muted-foreground tabular-nums">{option.count}</span>
                  )}
                </SegmentedItem>
              ))}
        </SdkToggleGroup>
      </div>
    </GroupContext>
  )
}

export type SegmentedItemProps = Undefinable<
  Omit<
    ComponentProps<typeof SdkToggle>,
    | 'className'
    | 'render'
    | 'pressed'
    | 'defaultPressed'
    | 'onPressedChange'
    | 'value'
    | 'controller'
    | 'debug'
  >
> & {
  value: string
  /** Layout only (`px-4`). */
  className?: string
}

/**
 * One option of a `Segmented`, for an option with its own layout (an icon and a count). It takes
 * the group's `size` and, in single select, becomes the selection when an arrow key reaches it, unless it is disabled.
 *
 * @example
 * <SegmentedItem value="week">Week</SegmentedItem>
 */
export function SegmentedItem({ className, onFocus, ...props }: SegmentedItemProps): ReactElement {
  const group = useContext(GroupContext)
  return (
    <SdkToggle
      {...(props as ComponentProps<typeof SdkToggle>)}
      data-name="segmented-item"
      className={cn(segmentedItemVariants({ variant: group.variant, size: group.size }), className)}
      onFocus={(event) => {
        onFocus?.(event)
        // UI SDK keeps a disabled option focusable: an arrow key reaches it and must not select it.
        const disabled = event.currentTarget.matches(':disabled, [aria-disabled="true"]')
        if (group.viaArrow?.current === true && !disabled) group.select?.(props.value)
      }}
    />
  )
}
