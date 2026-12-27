import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings of `FilterSet`. Keys carry the area prefix (`filters.`), which the coverage test holds:
 *
 * - `common.filters`: the heading of the `Filters` sheet and the accessible name of the set;
 * - `common.filtersCount(n)`: the phone button, `Filters (n)` with `n` active filters, bare `Filters` at none;
 * - `filters.moreFilters(n)`: the accessible name of the `+N` fold button;
 * - `filters.showMore`: the accessible name of the fold's panel;
 * - `common.resetAll`: the button that returns every active filter to its default;
 * - `common.selectedCount(n)`: a pill whose multi selection holds more than one value;
 * - `filters.on`, `filters.off`: the value a switch filter prints in its pill;
 * - `filters.filter`: the word on the page bar's filter trigger (three filters or more);
 * - `filters.triggerName(word, n)`: the accessible name of that trigger: the word it shows, with the active count in brackets when there is one;
 * - `filters.showing(shown, total)`: the trigger popover's live match line.
 */
export type FiltersMessages = Record<
  'filters.showMore' | 'filters.on' | 'filters.off' | 'filters.filter',
  string
> &
  Record<'filters.showing', (f: Format, shown: number, total: number) => string> &
  Record<'filters.moreFilters', (f: Format, n: number) => string> &
  Record<'filters.triggerName', (f: Format, word: string, n: number) => string>

export const filters = {
  'filters.showMore': 'More filters',
  'filters.on': 'On',
  'filters.off': 'Off',
  'filters.filter': 'Filter',
  'filters.showing': (f, shown, total) => `Showing ${f.number(shown)} of ${f.number(total)}`,
  'filters.moreFilters': (f, n) => `${f.number(n)} more filters`,
  'filters.triggerName': (f, word, n) => (n > 0 ? `${word} (${f.number(n)})` : word),
} satisfies Partial<BasaltMessages>
