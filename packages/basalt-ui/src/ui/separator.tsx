import { Separator as UiSeparator } from '@ui-sdk/react/separator'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'

/**
 * The `Separator` cva table: the hairline token, one device pixel on the surface it divides.
 * `horizontal` runs the full width of its container; `vertical` stretches to the height of its flex
 * row.
 *
 * @example
 * separatorVariants({ orientation: 'vertical' })
 */
export const separatorVariants = cva('shrink-0 bg-border', {
  variants: {
    orientation: {
      horizontal: 'h-px w-full',
      vertical: 'w-px self-stretch',
    },
  },
  defaultVariants: { orientation: 'horizontal' },
})

/** Every part this module renders, by its name to the `data-slot` UI SDK gives it. Read by the generator for `SLOTS` and `UI_SDK_PARTS`. */
export const separatorParts = { separator: 'separator' } as const

export type SeparatorProps = Omit<
  ComponentProps<typeof UiSeparator>,
  'className' | 'children' | 'orientation'
> &
  VariantProps<typeof separatorVariants> & {
    /** Layout only (`my-4`, `mx-2`). The hairline belongs to the part. */
    className?: string
  }

/**
 * A hairline between groups, on UI SDK so it carries `role="separator"` and its orientation.
 *
 * @useWhen a hairline divides two groups that are not already apart by a gap or a surface
 * @neverWhen a gap or a Section heading already separates them (a rule on top of it is noise)
 * @instead Section
 * @example
 * <Separator />
 * <Separator orientation="vertical" />
 */
export function Separator({ orientation, className, ...props }: SeparatorProps): ReactElement {
  return (
    <UiSeparator
      {...props}
      data-name="separator"
      orientation={orientation ?? 'horizontal'}
      className={cn(separatorVariants({ orientation }), className)}
    />
  )
}
