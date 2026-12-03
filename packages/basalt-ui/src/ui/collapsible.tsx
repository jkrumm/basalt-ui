import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const collapsibleParts = [
  'collapsible',
  'collapsible-trigger',
  'collapsible-content',
] as const

type LayoutClass = {
  /** Layout only (`w-full`, `mt-2`). */
  className?: string
}

export type CollapsibleProps = Omit<BaseCollapsible.Root.Props, 'className'> & LayoutClass

/**
 * One show and hide region on Base UI, controlled with `open` or left to `defaultOpen`. Works with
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
  return <BaseCollapsible.Root {...props} data-slot="collapsible" className={className} />
}

export type CollapsibleTriggerProps = Omit<BaseCollapsible.Trigger.Props, 'className'> & LayoutClass

/**
 * The button that toggles the region. It has no look of its own: it owns focus and the pointer-tier
 * hit floor, and the caller styles the content (or passes a `Button` through `render`). Base UI sets
 * its `aria-controls` only while the region is open, also with `keepMounted`: read `aria-expanded`.
 *
 * @example
 * <CollapsibleTrigger className="text-sm font-medium">Advanced options</CollapsibleTrigger>
 */
export function CollapsibleTrigger({ className, ...props }: CollapsibleTriggerProps): ReactElement {
  return (
    <BaseCollapsible.Trigger
      {...props}
      data-slot="collapsible-trigger"
      className={cn(
        'relative rounded-ctrl focus-ring data-disabled:pointer-events-none data-disabled:opacity-50 after:absolute after:inset-x-0 after:top-1/2 after:h-full after:min-h-6 after:-translate-y-1/2 pointer-coarse:after:min-h-11',
        className,
      )}
    />
  )
}

export type CollapsibleContentProps = Omit<BaseCollapsible.Panel.Props, 'className'> & LayoutClass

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
    <BaseCollapsible.Panel
      {...props}
      data-slot="collapsible-content"
      className={cn(
        'flow-root h-(--collapsible-panel-height) transition-[height,overflow] transition-discrete ease-standard [transition-delay:0s,var(--basalt-dur-fast)] [transition-duration:var(--basalt-dur-fast),0s] data-closed:overflow-hidden data-closed:[transition-delay:0s] data-ending-style:overflow-hidden data-starting-style:overflow-hidden motion-reduce:transition-none [&[hidden]:not([hidden="until-found"])]:hidden data-ending-style:h-0 data-starting-style:h-0',
        className,
      )}
    />
  )
}
