import { createElement } from 'react'
import type { ReactElement } from 'react'
import { Button } from './button'
import type { DialogAction } from './dialog'

/**
 * The typed actions of a modal panel's header, as `DialogContent` and `SheetContent` draw them: an
 * icon button each, named by its `label`. Internal, and written without JSX like every module here
 * that is no primitive.
 */
export function headerActions(actions: readonly DialogAction[]): ReactElement[] {
  return actions.map(({ label, icon: Icon, onClick, destructive }) =>
    createElement(
      Button,
      {
        key: label,
        variant: destructive === true ? 'danger' : 'ghost',
        size: 'sm',
        shape: 'icon',
        'aria-label': label,
        title: label,
        onClick,
      },
      createElement(Icon, { className: 'size-icon', 'aria-hidden': 'true' }),
    ),
  )
}
