/**
 * `FilterSet`: the filter home's container. Hand it `specs` and it draws one nowrap row of pills,
 * folds what does not fit behind `+N`, and on a phone swaps the row for a `Filters (n)` button that
 * opens a sheet of row forms. It never scrolls and never wraps. See `filter-set-spec.tsx`.
 */
import type { ReactElement, ReactNode } from 'react'
import type { FilterSetProps } from './contract'
import { SpecFilterSet } from './filter-set-spec'

export type { FilterSetProps }

/**
 * Draws a list of `spec(...)`s as pills in one row: each pill names its filter beside its value
 * (`Region: All`), opens as a row form, and the tail that does not fit folds into `+N`. Below the
 * `@regular` container the row becomes one `Filters (n)` button that opens a sheet. `n` counts the filters off their default (with an empty
 * default, a multi that holds every option counts as none). The row ends with `Reset all` while any spec differs from its
 * default, and the sheet has its own; either unsets them all. In the page bar three specs or more
 * are one `Filter` trigger with the active count instead, keeping the view row one line: its
 * popover groups an enum as chips and a multi as checkboxes, and its footer says `Showing N of M`
 * from `match` beside `Reset all`. Inside a `ControlHome` the home's
 * presentation applies: a `row` home draws the row forms stacked.
 *
 * @useWhen a page has two or more filters for the same data and they must fit a phone without scrolling or wrapping
 * @neverWhen the control is a single field of a form (use `FormField`) or one control that overrides a global in a card (use `filterSlot`)
 * @instead ViewTabs, filterSlot
 *
 * @example
 * <FilterSet
 *   specs={[
 *     spec(overview.field.range, 'Range'),
 *     spec(overview.field.region, 'Region', { options: regions }),
 *   ]}
 * />
 */
export function FilterSet(props: FilterSetProps): ReactElement | ReactNode {
  return <SpecFilterSet specs={props.specs} match={props.match} />
}
