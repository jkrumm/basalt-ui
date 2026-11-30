import type { TableProps } from './table'

/**
 * Hand-authored guard for `table` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject.
 */

// basalt:guard requires
type Called = { size?: 'md' | 'sm'; variant?: 'reading' | 'grid' }

export const requires = (c: Called): Pick<TableProps, 'size' | 'variant'> => c

// basalt:guard closed
// @ts-expect-error size is md or sm, not a free string
export const closedSize: Pick<TableProps, 'size'> = { size: 'unknown' }

// @ts-expect-error variant is reading or grid, not a free string
export const closedVariant: Pick<TableProps, 'variant'> = { variant: 'striped' }
