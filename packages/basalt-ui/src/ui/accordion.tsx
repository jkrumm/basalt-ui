import {
  Accordion as SdkAccordion,
  AccordionHeader as SdkAccordionHeader,
  AccordionItem as SdkAccordionItem,
  AccordionPanel as SdkAccordionPanel,
  AccordionTrigger as SdkAccordionTrigger,
} from '@ui-sdk/react/accordion'
import { createContext, use, useId } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { unlessDisabled } from '../core/disabled-click'
import { createValueKeys, useValueKeys } from '../core/value-keys'
import type { ValueKeys } from '../core/value-keys'

/** The values the items of one `Accordion` stand for. */
const KeysContext = createContext<ValueKeys>(createValueKeys())

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const accordionParts = {
  accordion: 'accordion',
  'accordion-item': 'accordion-item',
  'accordion-trigger': 'accordion-trigger',
  'accordion-content': 'accordion-panel',
} as const

type LayoutClass = {
  /** Layout only (`w-full`, `max-w-md`, `mt-4`). */
  className?: string
}

type RootProps = ComponentProps<typeof SdkAccordion>

export type AccordionProps<Value = unknown> = Omit<
  RootProps,
  'className' | 'value' | 'defaultValue' | 'onValueChange' | 'controller'
> &
  LayoutClass & {
    /** The open items, when you control them. */
    value?: readonly Value[] | undefined
    /** The items open first, when uncontrolled. */
    defaultValue?: readonly Value[] | undefined
    /** Called with the items to be open; `details.cancel()` keeps the old ones. */
    onValueChange?:
      | ((value: Value[], details: Parameters<NonNullable<RootProps['onValueChange']>>[1]) => void)
      | undefined
  }

/**
 * A stack of disclosure sections on UI SDK: one trigger per item, one item open at a time unless
 * `multiple` is set. Works with no provider.
 *
 * `hiddenUntilFound` hides a closed panel with `hidden="until-found"`, so the browser's find in
 * page searches it and opens it on a match (it wins over `keepMounted`). `keepMounted` keeps a
 * closed panel in the DOM, so a form or a scroll position inside it survives a close.
 *
 * @useWhen several sections belong together and the reader opens the ones they need
 * @neverWhen one region alone (use Collapsible), or the content must stay visible (use Section)
 * @instead Collapsible, Section
 * @example
 * <Accordion hiddenUntilFound defaultValue={['shipping']}>
 *   <AccordionItem value="shipping">
 *     <AccordionTrigger>Shipping</AccordionTrigger>
 *     <AccordionContent>Standard shipping takes 3 to 5 business days.</AccordionContent>
 *   </AccordionItem>
 * </Accordion>
 */
export function Accordion<Value = unknown>({
  className,
  value,
  defaultValue,
  onValueChange,
  ...props
}: AccordionProps<Value>): ReactElement {
  const keys = useValueKeys()
  return (
    <KeysContext value={keys}>
      <SdkAccordion
        {...props}
        {...(value !== undefined && { value: value.map((v) => keys.key(v)) })}
        {...(defaultValue !== undefined && { defaultValue: defaultValue.map((v) => keys.key(v)) })}
        {...(onValueChange !== undefined && {
          onValueChange: (next, details) =>
            onValueChange(
              next.map((key) => keys.value(key) as Value),
              details,
            ),
        })}
        data-name="accordion"
        className={cn('flex w-full flex-col', className)}
      />
    </KeysContext>
  )
}

export type AccordionItemProps = Omit<
  ComponentProps<typeof SdkAccordionItem>,
  'className' | 'value'
> &
  LayoutClass & {
    /** What `Accordion` reports and opens for this item; without it a generated id. */
    value?: unknown
  }

/**
 * One section: a trigger and its panel, closed from the next section by a hairline.
 *
 * @example
 * <AccordionItem value="returns">...</AccordionItem>
 */
export function AccordionItem({ className, value, ...props }: AccordionItemProps): ReactElement {
  const keys = use(KeysContext)
  const id = useId()
  return (
    <SdkAccordionItem
      {...props}
      value={keys.key(value ?? id)}
      data-name="accordion-item"
      className={cn('border-b border-border last:border-b-0', className)}
    />
  )
}

export type AccordionTriggerProps = Omit<
  ComponentProps<typeof SdkAccordionTrigger>,
  'className' | 'children'
> &
  LayoutClass & {
    children?: ReactNode
  }

/**
 * The button that opens an item, inside the item's heading. The chevron turns while the panel is
 * open. A coarse pointer lifts the row to the 44 px floor.
 *
 * @example
 * <AccordionTrigger>Returns</AccordionTrigger>
 */
export function AccordionTrigger({
  className,
  children,
  onClick,
  ...props
}: AccordionTriggerProps): ReactElement {
  return (
    <SdkAccordionHeader className="flex">
      <SdkAccordionTrigger
        {...props}
        data-name="accordion-trigger"
        // The library runs the app's handler on a disabled trigger unless the event is already prevented.
        onClick={unlessDisabled(onClick)}
        className={cn(
          'group relative flex min-h-row flex-1 items-center justify-between gap-3 rounded-ctrl px-2 py-2 text-left text-sm font-medium text-foreground focus-ring transition-colors hover:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11 motion-reduce:transition-none',
          className,
        )}
      >
        {children}
        <svg
          viewBox="0 0 16 16"
          className="size-icon shrink-0 text-muted-foreground transition-transform group-data-open:rotate-180 motion-reduce:transition-none"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 6l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </SdkAccordionTrigger>
    </SdkAccordionHeader>
  )
}

export type AccordionContentProps = Omit<
  ComponentProps<typeof SdkAccordionPanel>,
  'className' | 'children'
> &
  LayoutClass & {
    children?: ReactNode
  }

/**
 * The panel of an item. It animates its height from the measured content and skips the animation
 * under reduced motion. `hiddenUntilFound` and `keepMounted` can be set here per item, or once on
 * `Accordion`.
 *
 * @example
 * <AccordionContent>Items can be returned within 30 days.</AccordionContent>
 */
export function AccordionContent({
  className,
  children,
  ...props
}: AccordionContentProps): ReactElement {
  return (
    <SdkAccordionPanel
      {...props}
      data-name="accordion-content"
      className={cn(
        'flow-root h-(--accordion-panel-height) text-sm text-muted-foreground transition-[height,overflow] transition-discrete ease-standard [transition-delay:0s,var(--basalt-dur-fast)] [transition-duration:var(--basalt-dur-fast),0s] data-closed:overflow-clip data-closed:[transition-delay:0s] data-ending-style:overflow-clip data-starting-style:overflow-clip motion-reduce:transition-none [&[hidden]:not([hidden="until-found"])]:hidden data-ending-style:h-0 data-starting-style:h-0',
        className,
      )}
    >
      <div className="px-2 pb-3">{children}</div>
    </SdkAccordionPanel>
  )
}
