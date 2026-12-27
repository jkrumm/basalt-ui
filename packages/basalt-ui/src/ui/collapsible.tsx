import {
  Collapsible as SdkCollapsible,
  CollapsiblePanel as SdkCollapsiblePanel,
  CollapsibleTrigger as SdkCollapsibleTrigger,
} from '@ui-sdk/react/collapsible'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { Chevron } from '../core/chevron'
import { cn } from '../core/cn'
import { unlessDisabled } from '../core/disabled-click'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const collapsibleParts = {
  collapsible: 'collapsible',
  'collapsible-trigger': 'collapsible-trigger',
  'collapsible-content': 'collapsible-panel',
} as const

type LayoutClass = {
  /** Layout only (`w-full`, `mt-2`). */
  className?: string
}

export type CollapsibleProps = Omit<
  ComponentProps<typeof SdkCollapsible>,
  'className' | 'controller'
> &
  LayoutClass

/**
 * One show and hide region on UI SDK, controlled with `open` or left to `defaultOpen`. Works with
 * no provider. For a list of sections that belong together use `Accordion`.
 *
 * @useWhen one region hides and shows behind a trigger (advanced options)
 * @neverWhen several sections belong together (use Accordion), or the content must stay visible
 * @instead Accordion, Section
 * @example
 * <Collapsible>
 *   <CollapsibleTrigger>Advanced options</CollapsibleTrigger>
 *   <CollapsibleContent>...</CollapsibleContent>
 * </Collapsible>
 */
export function Collapsible({ className, ...props }: CollapsibleProps): ReactElement {
  return <SdkCollapsible {...props} data-name="collapsible" className={className} />
}

export type CollapsibleTriggerProps = Omit<
  ComponentProps<typeof SdkCollapsibleTrigger>,
  'className' | 'children'
> &
  LayoutClass & {
    /** `row` is the disclosure row; without it the trigger has no look. */
    variant?: 'row'
    children?: ReactNode
  }

/**
 * The button that toggles the region. `variant="row"` is the disclosure row ("show the rest"): full
 * width, a chevron that turns while the region is open, and a label that wraps inside a narrow card,
 * so never pass it a `Button`, whose label stays on one line. Without a variant it has no look of its
 * own: it owns focus and the pointer-tier hit floor, and its content (or a `Button` through
 * `render`) brings the look. It sets `aria-controls` only while the region is in the page: read
 * `aria-expanded`.
 *
 * @example
 * <CollapsibleTrigger variant="row">Timer, lock, direction and more</CollapsibleTrigger>
 */
export function CollapsibleTrigger({
  variant,
  className,
  disabled,
  onClick,
  ...props
}: CollapsibleTriggerProps): ReactElement {
  const row = variant === 'row'
  return (
    <SdkCollapsibleTrigger
      {...props}
      data-name="collapsible-trigger"
      // The library's trigger reads only the root's `disabled`, an element that is no button ignores the
      // attribute, and it runs the app's handler unless the event is already prevented.
      {...(disabled && { disabled: true, 'aria-disabled': true, 'data-disabled': '' })}
      onClick={unlessDisabled(onClick)}
      className={cn(
        'relative rounded-ctrl pointer-coarse:min-w-11 focus-ring data-disabled:pointer-events-none data-disabled:opacity-50 after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-6 after:-translate-y-1/2 pointer-coarse:after:min-h-11',
        row &&
          'group flex min-h-row w-full items-center justify-between gap-3 px-2 py-2 text-start text-sm font-medium text-foreground transition-colors hover:bg-accent motion-reduce:transition-none',
        className,
      )}
      // Spread, not a `children` attribute: an explicit `undefined` would erase the `render` element's own.
      {...(row && {
        children: (
          <>
            <span className="min-w-0 wrap-break-word">{props.children}</span>
            <span className="inline-flex shrink-0 transition-transform group-data-open:rotate-180 motion-reduce:transition-none">
              <Chevron />
            </span>
          </>
        ),
      })}
    />
  )
}

export type CollapsibleContentProps = Omit<
  ComponentProps<typeof SdkCollapsiblePanel>,
  'className'
> &
  LayoutClass

/**
 * The region. It animates its height from the measured content and skips the animation under
 * reduced motion. It clips only while closed or moving, so an open region shows a focus ring, a
 * shadow or a tooltip that reaches past its edge. `hiddenUntilFound` lets the browser's find in page open it on a match;
 * `keepMounted` keeps it in the DOM while closed so inner state survives.
 *
 * @example
 * <CollapsibleContent hiddenUntilFound>Standard shipping takes 3 to 5 days.</CollapsibleContent>
 */
export function CollapsibleContent({ className, ...props }: CollapsibleContentProps): ReactElement {
  return (
    <SdkCollapsiblePanel
      {...props}
      data-name="collapsible-content"
      className={cn(
        'flow-root h-(--collapsible-panel-height) transition-[height,overflow] transition-discrete ease-standard [transition-delay:0s,var(--basalt-dur-fast)] [transition-duration:var(--basalt-dur-fast),0s] data-closed:overflow-clip data-closed:[transition-delay:0s] data-ending-style:overflow-clip data-starting-style:overflow-clip motion-reduce:transition-none [&[hidden]:not([hidden="until-found"])]:hidden data-ending-style:h-0 data-starting-style:h-0',
        className,
      )}
    />
  )
}
