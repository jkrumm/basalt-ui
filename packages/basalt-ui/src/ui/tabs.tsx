import {
  Tabs as SdkTabs,
  TabsList as SdkTabsList,
  TabsPanel as SdkTabsPanel,
  TabsTab as SdkTabsTab,
} from '@ui-sdk/react/tabs'
import { ActionRunScope } from '../core/action-run'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { createContext, use, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import type { Action } from '../core/action'
import { cn } from '../core/cn'
import { unlessDisabled } from '../core/disabled-click'
import { TargetMenu } from '../core/card-menu'
import { useStandardActions } from '../core/use-standard-actions'
import { elementTarget } from '../core/standard-actions'
import { useFormat } from '../core/format'
import { revealShift } from '../core/reveal-in-strip'
import { createValueKeys, useValueKeys } from '../core/value-keys'
import type { ValueKeys } from '../core/value-keys'
import type { Tone } from '../core/ports'

/**
 * The `Tabs` cva table: the trigger height every part reads. `md` follows the density control
 * height (`--basalt-ctl-h`); `sm` is a fixed 24 px row for tabs inside a card header. A coarse pointer
 * adds a 44 px `::after` hit area around each trigger; the drawn height stays the density's.
 *
 * @example
 * tabsVariants({ size: 'sm' }) // class string for a non-`Tabs` element
 */
export const tabsVariants = cva(
  'flex flex-col gap-3 data-[orientation=vertical]:flex-row [--tabs-h:var(--basalt-ctl-h)] touch-tablet:[--tabs-h:2.75rem]',
  {
    variants: {
      size: {
        md: '',
        sm: '[--tabs-h:1.5rem] touch-tablet:[--tabs-h:2.75rem] text-xs',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/** The look the triggers and the list read from their `Tabs`. */
type Look = 'line' | 'segment' | 'pill'
const LookContext = createContext<Look>('line')
/** The values the triggers and panels of one `Tabs` stand for. */
const KeysContext = createContext<ValueKeys>(createValueKeys())

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const tabsParts = {
  tabs: 'tabs',
  'tabs-list': 'tabs-list',
  'tabs-trigger': 'tabs-tab',
  'tabs-content': 'tabs-panel',
} as const

type LayoutClass = {
  /** Layout only (`w-full`, `mt-2`, `max-w-md`). Height and display belong to `size`. */
  className?: string
}

type RootProps = ComponentProps<typeof SdkTabs>

export type TabsProps<Value = string> = Omit<
  RootProps,
  'className' | 'value' | 'defaultValue' | 'onValueChange' | 'controller'
> &
  VariantProps<typeof tabsVariants> &
  LayoutClass & {
    /**
     * `line` (default) is triggers on a hairline with a brand underline: tabs that sit over their
     * panels. `segment` is a tinted track with one raised option, the look of `Segmented`: a view
     * switch that sits beside controls in a band or a header. `pill` is quiet triggers on no track,
     * the active one tinted inside a hairline: the view row of a list page, where a tab carries a
     * count. `segment` and `pill` are horizontal only.
     */
    variant?: Look
    /** The shown tab, when you control it; `null` shows none. */
    value?: Value | null | undefined
    /** The tab shown first, when uncontrolled; without it the first enabled one. */
    defaultValue?: Value | null | undefined
    /** Called when another tab is picked; `details.cancel()` keeps the old one. */
    onValueChange?:
      | ((value: Value, details: Parameters<NonNullable<RootProps['onValueChange']>>[1]) => void)
      | undefined
  }

/**
 * Tabs on UI SDK: roving focus (ArrowLeft and ArrowRight in DOM order, Home and End), Enter or
 * Space activates (`activation="automatic"` selects on arrow focus), and the panel is linked by
 * `aria-controls`. Works with no provider and renders
 * no indicator script, so it is safe on a static page.
 *
 * @useWhen the panels share one page and the reader switches between them in place
 * @neverWhen the choice changes the page (use InnerNav or a route), or it is a view switch of one figure (use Segmented)
 * @instead InnerNav, Segmented, ViewTabs
 * @example
 * <Tabs defaultValue="overview">
 *   <TabsList>
 *     <TabsTrigger value="overview">Overview</TabsTrigger>
 *     <TabsTrigger value="activity">Activity</TabsTrigger>
 *   </TabsList>
 *   <TabsContent value="overview">...</TabsContent>
 *   <TabsContent value="activity">...</TabsContent>
 * </Tabs>
 */
export function Tabs<Value = string>({
  size,
  variant = 'line',
  activation = 'manual',
  className,
  value,
  defaultValue,
  onValueChange,
  ...props
}: TabsProps<Value>): ReactElement {
  const keys = useValueKeys()
  const keyed = (v: Value | null): string | null => (v === null ? null : keys.key(v))
  // An explicit `defaultValue={null}` shows no tab until one is picked; the library would take the first.
  const empty = value === undefined && defaultValue === null
  const [held, setHeld] = useState<Value | null>(null)
  const shown = empty ? held : value
  return (
    <LookContext value={variant}>
      <KeysContext value={keys}>
        <SdkTabs
          {...props}
          {...(shown !== undefined && { value: keyed(shown) })}
          {...(!empty && defaultValue !== undefined && { defaultValue: keyed(defaultValue) })}
          {...((empty || onValueChange !== undefined) && {
            onValueChange: (next, details) => {
              if (next === null) return
              onValueChange?.(keys.value(next) as Value, details)
              if (empty && !details.canceled) setHeld(() => keys.value(next) as Value)
            },
          })}
          activation={activation}
          data-name="tabs"
          data-variant={variant}
          className={cn(tabsVariants({ size }), className)}
        />
      </KeysContext>
    </LookContext>
  )
}

export type TabsListProps = Omit<ComponentProps<typeof SdkTabsList>, 'className'> & LayoutClass

/**
 * The row of triggers, on a hairline or (`variant="segment"`) in a tinted track. It scrolls sideways
 * when the triggers outgrow the page, so a narrow phone never widens the document.
 *
 * @example
 * <TabsList aria-label="Report sections"><TabsTrigger value="a">A</TabsTrigger></TabsList>
 */
export function TabsList({ className, onFocus, ...props }: TabsListProps): ReactElement {
  const look = use(LookContext)
  return (
    <SdkTabsList
      {...props}
      data-name="tabs-list"
      // The arrow keys leave the scroll to the browser, which reads no scroll padding, so a tab could
      // end under an edge control. Keys only: a scroll on a press would move the tab from the pointer.
      onFocus={(event) => {
        onFocus?.(event)
        const tab = event.target
        if (!tab.matches('[role="tab"]:focus-visible')) return
        const shift = revealShift(event.currentTarget, tab as HTMLElement)
        if (shift !== 0) event.currentTarget.scrollBy?.({ left: shift, behavior: 'instant' })
      }}
      className={cn(
        'flex shrink-0 items-center overflow-x-auto',
        look === 'segment' && 'gap-0.5 rounded-ctrl bg-accent p-0.5 [scrollbar-width:none]',
        look === 'pill' && 'gap-1 [scrollbar-width:none]',
        look === 'line' &&
          'gap-1 shadow-[inset_0_-1px_0_var(--basalt-hairline)] data-[orientation=vertical]:flex-col data-[orientation=vertical]:items-stretch data-[orientation=vertical]:overflow-x-visible data-[orientation=vertical]:border-r data-[orientation=vertical]:shadow-none',
        className,
      )}
    />
  )
}

const DOT: Record<Tone, string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
  accent: 'bg-brand',
  neutral: 'bg-muted-foreground',
}

export type TabsTriggerProps = Omit<
  ComponentProps<typeof SdkTabsTab>,
  'className' | 'value' | 'children'
> &
  LayoutClass & {
    /** What `Tabs` reports and shows for this tab. */
    value: unknown
    children?: ReactNode
    /** A count after the label, in muted tabular figures: how many records the panel holds. */
    count?: number
    /** A count above it reads `99+` (for 99); a screen reader still gets the full number. */
    max?: number
    /** Draws the count in the bad tone: the tab that needs the reader (overdue, failed). */
    attention?: boolean
    /** A dot in this tone before the label. */
    tone?: Tone
    /**
     * What the tab offers: a right click, a long press and Shift+F10 on it list these, then Open
     * (and, on a link tab, Open in new tab and Copy link). A tab with no `actions` and no
     * `onCloseOthers` keeps the browser's menu.
     */
    actions?: readonly Action[] | undefined
    /** For tabs the reader closes: the menu offers Close others, which calls it. */
    onCloseOthers?: (() => void) | undefined
    /** A line heading that menu, wrapped: the whole name of a tab whose label is cut. */
    menuTitle?: string | undefined
  }

/** The menu of one tab, around it: the tab keeps its own element and handlers. */
function TabMenu({
  actions,
  onCloseOthers,
  menuTitle,
  children,
}: Pick<TabsTriggerProps, 'actions' | 'onCloseOthers' | 'menuTitle'> & {
  children: ReactElement
}): ReactElement {
  const standard = useStandardActions()
  // A tab that names the props and gives them nothing keeps the browser's menu.
  const enabled = (actions !== undefined && actions.length > 0) || onCloseOthers !== undefined
  return (
    <span className="contents" {...(enabled && { 'data-context-trigger': '' })}>
      {children}
      <ActionRunScope>
        <TargetMenu
          enabled={enabled}
          title={menuTitle}
          actions={actions}
          standard={(host) => [
            ...standard({
              ...elementTarget(host.querySelector('[data-name="tabs-trigger"]')),
              closeOthers: onCloseOthers,
            }),
          ]}
        />
      </ActionRunScope>
    </span>
  )
}

/**
 * One tab. The active tab takes the ink color and a brand underline, or the selected fill when the
 * list is vertical (`segment`: a raised face; `pill`: a tint inside a hairline); a
 * disabled tab stays reachable by the arrow keys (it cannot be activated), as the WAI-ARIA tabs pattern asks.
 * A `count` (capped by `max`), an `attention` tone and a `tone` dot draw the badge `PageBar`'s tabs draw, so a tab bar
 * inside a page matches the one in its band.
 * Context menu: with `actions` or `onCloseOthers`, a right click, a long press or Shift+F10 lists the
 * actions, then Open, on a link tab Open in new tab and Copy link, and Close others where
 * `onCloseOthers` is set. Without either prop the browser menu stays.
 *
 * @example
 * <TabsTrigger value="activity" count={12}>Activity</TabsTrigger>
 */
export function TabsTrigger(trigger: TabsTriggerProps): ReactElement {
  const named = 'actions' in trigger || 'onCloseOthers' in trigger
  const { className, count, max, attention, tone, children, actions, onCloseOthers, ...rest } =
    trigger
  const { menuTitle, value, onClick, ...props } = rest
  const keys = use(KeysContext)
  const look = use(LookContext)
  const numbers = useFormat()
  const tab = (
    <SdkTabsTab
      {...props}
      value={keys.key(value)}
      data-name="tabs-trigger"
      // The library runs the app's handler on a disabled tab unless the event is already prevented.
      onClick={unlessDisabled(onClick)}
      className={cn(
        'relative inline-flex shrink-0 items-center gap-1.5 px-3 pointer-coarse:min-w-11 pointer-coarse:justify-center font-medium whitespace-nowrap text-muted-foreground select-none focus-ring focus-visible:-outline-offset-2 transition-colors hover:text-foreground data-selected:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50 after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11 motion-reduce:transition-none',
        look === 'segment' &&
          'h-[calc(var(--tabs-h)-0.25rem)] justify-center rounded-chip text-sm data-selected:bg-segment data-selected:shadow-raised forced-colors:border forced-colors:border-current forced-colors:data-selected:border-2',
        look === 'pill' &&
          'h-(--tabs-h) justify-center rounded-ctrl border border-transparent px-2.5 text-sm hover:bg-accent data-selected:border-border data-selected:bg-accent forced-colors:data-selected:border-current',
        look === 'line' &&
          'h-(--tabs-h) border-b-2 border-transparent data-selected:border-foreground data-[orientation=vertical]:justify-start data-[orientation=vertical]:rounded-ctrl data-[orientation=vertical]:border-b-0 data-[orientation=vertical]:data-selected:bg-selected',
        className,
      )}
    >
      {tone !== undefined && (
        <span
          aria-hidden="true"
          data-badge="dot"
          className={cn('size-1.5 shrink-0 rounded-full', DOT[tone])}
        />
      )}
      {children}
      {count !== undefined && (
        <span
          data-badge="count"
          data-attention={attention === true ? '' : undefined}
          className={cn(
            'text-xs font-normal tabular-nums',
            attention === true ? 'text-bad' : 'text-muted-foreground',
          )}
        >
          {max !== undefined && count > max ? (
            <>
              <span aria-hidden="true">{`${numbers.number(max)}+`}</span>
              <span className="sr-only">{numbers.number(count)}</span>
            </>
          ) : (
            numbers.number(count)
          )}
        </span>
      )}
    </SdkTabsTab>
  )
  // The wrapper follows the props named, not their values: `onCloseOthers={many ? close : undefined}`
  // keeps one element, so a tab never remounts when the last other tab closes.
  if (!named) return tab
  return (
    <TabMenu actions={actions} onCloseOthers={onCloseOthers} menuTitle={menuTitle}>
      {tab}
    </TabMenu>
  )
}

export type TabsContentProps = Omit<ComponentProps<typeof SdkTabsPanel>, 'className' | 'value'> &
  LayoutClass & {
    /** The `value` of the trigger this panel belongs to. */
    value: unknown
  }

/**
 * The panel of one tab. Only the active panel is mounted unless `keepMounted` is set, which keeps
 * the state of a form or a scroll position across tab switches.
 *
 * @example
 * <TabsContent value="activity" keepMounted>...</TabsContent>
 */
export function TabsContent({ className, value, ...props }: TabsContentProps): ReactElement {
  const keys = use(KeysContext)
  return (
    <SdkTabsPanel
      {...props}
      value={keys.key(value)}
      data-name="tabs-content"
      className={cn('min-w-0 flex-1 focus-ring', className)}
    />
  )
}
