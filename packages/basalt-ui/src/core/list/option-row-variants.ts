/** The row box of every list, on its own so a light part draws it without the row's avatar and words. */
import { cva } from 'class-variance-authority'

/** How tall a row is: `sm` and `md` follow the control sizes, `lg` is the palette's row. */
export type RowSize = 'sm' | 'md' | 'lg'

/**
 * The row box. It is the list library's item itself, so the highlight and the disabled state are its data
 * attributes. A coarse pointer lifts it to the 44 px floor.
 */
export const optionRowVariants = cva(
  'relative flex w-full items-center rounded-chip text-left outline-none select-none data-highlighted:bg-accent active:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 data-unavailable:text-muted-foreground pointer-coarse:min-h-11',
  {
    variants: {
      size: {
        sm: 'min-h-6 gap-1.5 px-1.5 py-0.5 text-xs',
        md: 'min-h-ctl gap-2 px-2 py-1 text-sm',
        // The palette's row: the tint alone is under 3:1, so an ink bar marks the highlighted one.
        lg: 'min-h-row gap-3 px-3 py-1.5 text-sm data-highlighted:before:absolute data-highlighted:before:inset-y-1.5 data-highlighted:before:start-0 data-highlighted:before:w-0.75 data-highlighted:before:rounded-full data-highlighted:before:bg-primary data-highlighted:before:content-[""]',
      },
    },
    defaultVariants: { size: 'md' },
  },
)
