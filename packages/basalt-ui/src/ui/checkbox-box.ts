import {
  Checkbox as UiCheckbox,
  CheckboxIndicator as UiCheckboxIndicator,
} from '@ui-sdk/react/checkbox'
import { createElement } from 'react'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'

type UiProps = ComponentProps<typeof UiCheckbox>

const MARK = createElement(
  UiCheckboxIndicator,
  { className: 'flex' },
  createElement(
    'svg',
    {
      viewBox: '0 0 12 12',
      className: 'size-3',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '2',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
    },
    createElement('path', {
      d: 'M2.5 6.5l2.5 2.5 4.5-5.5',
      className: 'group-data-indeterminate:hidden',
    }),
    createElement('path', { d: 'M2.5 6h7', className: 'hidden group-data-indeterminate:block' }),
  ),
)

/**
 * The drawn box of `Checkbox` and of the cells of `CheckboxMatrix`, internal to the two. The caller
 * passes the look (`checkboxVariants()`) in `className`. No module of its own parts.
 */
export function drawCheckbox({
  className,
  ...props
}: Omit<UiProps, 'className' | 'children'> & { className: string }): ReactElement {
  return createElement(UiCheckbox, { ...props, className: cn(className) }, MARK)
}
