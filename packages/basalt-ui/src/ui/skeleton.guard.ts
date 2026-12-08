import type { SkeletonProps, SpinnerProps } from './skeleton'

/**
 * Hand-authored guard for `skeleton` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The module has no cva axes: a height is one line of the
 * surrounding text or the Skeleton's `height` in px or a percentage, so the guard pins that neither part takes a child.
 */

// basalt:guard requires
type Called = { className?: string; id?: string }

export const requires = (
  c: Called,
): Pick<SkeletonProps, 'className' | 'id'> & Pick<SpinnerProps, 'className' | 'id'> => c

export const requiresHeight = (c: Pick<SkeletonProps, 'height'>): Pick<SkeletonProps, 'height'> => c

// basalt:guard closed
// @ts-expect-error a skeleton draws its own box, not children
export const skeletonChild: Pick<SkeletonProps, 'children'> = { children: 'x' }

// @ts-expect-error a skeleton height is a number of px or a percentage, not a CSS length
export const skeletonHeight: Pick<SkeletonProps, 'height'> = { height: '3rem' }

// @ts-expect-error a spinner draws its own ring, not children
export const spinnerChild: Pick<SpinnerProps, 'children'> = { children: 'x' }
