import { Field as UiField } from '@ui-sdk/react/field'
import { createElement } from 'react'
import type { ReactElement, ReactNode } from 'react'

/**
 * Keeps a control that is not the surrounding `Field`'s own (a matrix box, a shortcut pill) from
 * taking its id, label and name: a nameless field of its own, which draws no box.
 */
export function OutsideField({ children }: { children: ReactNode }): ReactElement {
  return createElement(UiField, { className: 'contents' }, children)
}
