import type { ReactNode } from 'react'
import type { DialogAction } from './dialog'
import type { SheetContentProps, SheetProps } from './sheet'

/**
 * Hand-authored guard for `sheet` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. The one axis is `present`, set on `Sheet`; a panel's `title` is
 * required by type, and its header takes a `tag` and `actions` and its body a `footer` band.
 */

// basalt:guard requires
type CalledSheet = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  present?: 'bottom' | 'right' | 'auto'
}
type CalledContent = {
  title: string
  tag?: string
  actions?: readonly DialogAction[]
  footer?: ReactNode
}

export const requiresSheet = (
  c: CalledSheet,
): Pick<SheetProps, 'open' | 'defaultOpen' | 'onOpenChange' | 'present'> => c
export const requiresContent = (
  c: CalledContent,
): Pick<SheetContentProps, 'title' | 'tag' | 'actions' | 'footer'> => c

// basalt:guard closed
// @ts-expect-error a sheet panel without a title fails to type-check
export const untitled: SheetContentProps = {}
// @ts-expect-error an edge outside the union is a type error
export const closedPresent: Pick<SheetProps, 'present'> = { present: 'left' }
// @ts-expect-error the header's actions are data, never a node
export const nodeActions: Pick<SheetContentProps, 'actions'> = { actions: 'Delete' }
// @ts-expect-error an action without a label is no action
export const unnamedAction: Pick<SheetContentProps, 'actions'> = { actions: [{ onClick() {} }] }
