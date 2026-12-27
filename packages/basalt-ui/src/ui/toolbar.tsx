import {
  Toolbar as SdkToolbar,
  ToolbarButton as SdkToolbarButton,
  ToolbarGroup as SdkToolbarGroup,
  ToolbarSeparator as SdkToolbarSeparator,
} from '@ui-sdk/react/toolbar'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'
import { buttonScopeClass, useControlScope, holdPressWhileDisabled } from '../core/control-scope'
import { buttonVariants } from './button'
import type { Undefinable } from './button'

/**
 * The `Toolbar` cva table: one row of controls at control height that wraps instead of overflowing,
 * or a column when `orientation="vertical"`. Heights come from the density tokens, the same ones
 * `ui/button` reads, so a `Select` trigger, a `Segmented` and a `ToolbarButton` share a baseline.
 *
 * @example
 * toolbarVariants() // class string for a non-`Toolbar` element
 * toolbarVariants({ orientation: 'vertical' })
 */
export const toolbarVariants = cva('flex min-h-ctl gap-2', {
  variants: {
    orientation: {
      horizontal: 'flex-row flex-wrap items-center',
      vertical: 'flex-col items-stretch',
    },
  },
  defaultVariants: { orientation: 'horizontal' },
})

/**
 * The `ToolbarGroup` cva table: controls that belong together, exactly one `ui/button` high (the
 * coarse-pointer floor included) so a group never makes the row taller than a lone button.
 *
 * @example
 * toolbarGroupVariants()
 */
export const toolbarGroupVariants = cva('inline-flex h-ctl items-center gap-1')

/**
 * The `ToolbarSeparator` cva table: a vertical hairline between groups, shorter than the row.
 *
 * @example
 * toolbarSeparatorVariants()
 */
export const toolbarSeparatorVariants = cva(
  'mx-1 h-5 w-px shrink-0 self-center bg-border aria-[orientation=horizontal]:my-1 aria-[orientation=horizontal]:mx-0 aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-5',
)

/** Each part's `data-name` to the `data-slot` UI SDK gives it. Read by the generator for `SLOTS`. */
export const toolbarParts = {
  toolbar: 'toolbar',
  'toolbar-group': 'toolbar-group',
  'toolbar-button': 'toolbar-button',
  'toolbar-separator': 'toolbar-separator',
} as const

/** The accessible name a toolbar must carry: a label, or the id of one. */
export type ToolbarName = { 'aria-label': string } | { 'aria-labelledby': string }

export type ToolbarProps = Undefinable<
  Omit<ComponentProps<typeof SdkToolbar>, 'className' | 'loop' | 'controller' | 'debug'>
> &
  ToolbarName & {
    /** Whether the arrow keys wrap from the last control to the first; true by default. */
    loopFocus?: boolean

    /** Layout only (`w-full`, `justify-between`). Height belongs to the part. */
    className?: string
  }

/**
 * A row of controls with roving focus: Tab enters the row once, the arrow keys move between its
 * controls (a button, a `Segmented`, a `Select` trigger through `ToolbarButton render`). Works
 * with no provider. `orientation="vertical"` lays the controls out as a column and moves the focus
 * with ArrowUp and ArrowDown; the layout needs no `className`.
 *
 * @useWhen a row of related controls should be one tab stop with arrow-key movement (a viewer, an editor)
 * @neverWhen the controls are navigation (use InnerNav) or a single choice (use Segmented)
 * @instead InnerNav, Segmented
 * @example
 * <Toolbar aria-label="View">
 *   <ToolbarGroup aria-label="Zoom"><ToolbarButton shape="icon" aria-label="Zoom in">+</ToolbarButton></ToolbarGroup>
 *   <ToolbarSeparator />
 *   <ToolbarButton>Export</ToolbarButton>
 * </Toolbar>
 */
export function Toolbar({
  className,
  orientation,
  loopFocus,
  ...props
}: ToolbarProps): ReactElement {
  return (
    <SdkToolbar
      {...(props as ComponentProps<typeof SdkToolbar>)}
      {...(orientation !== undefined && { orientation })}
      {...(loopFocus !== undefined && { loop: loopFocus })}
      data-name="toolbar"
      className={cn(toolbarVariants({ orientation }), className)}
    />
  )
}

export type ToolbarGroupProps = Undefinable<
  Omit<ComponentProps<typeof SdkToolbarGroup>, 'className'>
> & {
  /** Layout only (`ml-auto`). Height belongs to the part. */
  className?: string
}

/**
 * Controls that belong together, `role="group"` at the height of a `Button`. Name it with
 * `aria-label` when the group has meaning of its own.
 *
 * @example
 * <ToolbarGroup aria-label="Align"><ToolbarButton>Left</ToolbarButton><ToolbarButton>Right</ToolbarButton></ToolbarGroup>
 */
export function ToolbarGroup({ className, ...props }: ToolbarGroupProps): ReactElement {
  return (
    <SdkToolbarGroup
      {...(props as ComponentProps<typeof SdkToolbarGroup>)}
      data-name="toolbar-group"
      className={cn(toolbarGroupVariants(), className)}
    />
  )
}

type ButtonAxes = VariantProps<typeof buttonVariants>

export type ToolbarButtonProps = Undefinable<
  Omit<ComponentProps<typeof SdkToolbarButton>, 'className'>
> &
  Omit<ButtonAxes, 'shape' | 'size'> & {
    /** Control height; the remote sizes `key` and `pad` are `Button`'s alone. */
    size?: 'md' | 'sm' | null | undefined
  } & {
    /** Layout only (`ml-auto`). Height and display belong to `size` and `shape`. */
    className?: string
  } & (
    | { shape?: 'default' }
    // An icon-only button has no text to name it, so the name is required by type.
    | { shape: 'icon'; 'aria-label': string }
  )

/**
 * A button that takes part in the toolbar's roving focus, looking like a `Button` (ghost by
 * default). With `render` it makes another control a roving item and leaves that control its own
 * look: `render={<SelectTrigger aria-label="Zoom" />}`.
 *
 * @example
 * <ToolbarButton onClick={save}>Save</ToolbarButton>
 * <ToolbarButton render={<SelectTrigger aria-label="Zoom">{...}</SelectTrigger>} />
 */
export function ToolbarButton({
  variant,
  size,
  shape,
  className,
  render,
  ...props
}: ToolbarButtonProps): ReactElement {
  const scope = useControlScope()
  const axes = { variant: variant ?? scope?.variant ?? 'ghost', size: size ?? scope?.size, shape }
  return (
    <SdkToolbarButton
      {...(holdPressWhileDisabled(props) as ComponentProps<typeof SdkToolbarButton>)}
      {...(render !== undefined && { render })}
      data-name="toolbar-button"
      {...(render === undefined
        ? { className: cn(buttonVariants(axes), buttonScopeClass(scope), className) }
        : className !== undefined && { className })}
    />
  )
}

export type ToolbarSeparatorProps = Undefinable<
  Omit<ComponentProps<typeof SdkToolbarSeparator>, 'className'>
> & {
  /** Layout only (`mx-2`). */
  className?: string
}

/**
 * A hairline between groups. Its orientation follows the toolbar's, so it needs no prop.
 *
 * @example
 * <ToolbarSeparator />
 */
export function ToolbarSeparator({ className, ...props }: ToolbarSeparatorProps): ReactElement {
  return (
    <SdkToolbarSeparator
      {...(props as ComponentProps<typeof SdkToolbarSeparator>)}
      data-name="toolbar-separator"
      className={cn(toolbarSeparatorVariants(), className)}
    />
  )
}
