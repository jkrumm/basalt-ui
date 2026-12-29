import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * Text that means the same thing wherever a part shows it: one key per English text, referenced from
 * any number of parts. A key here is not owned by one component, so a pack translates it once.
 *
 * Two uses that differ in grammatical role keep two keys in their own area (the verb "Filter" button
 * and the "Filter" section name, for one); `messages.coverage.test.ts` holds the rule.
 *
 * - `common.error.*`: the three one-line load failures of a frame, a chart or a table;
 * - `common.unavailable`: the lower-case word a frame prints for a missing figure;
 * - `common.couldNotLoad(noun)`: the title-named load error ("Could not load “Revenue”.", a lower-case noun
 *   unquoted), bare with no noun;
 * - `common.retryOn(noun)`: where the one Retry of frames sharing a source is, "Retry is on “Revenue”.".
 */
export type CommonMessages = Record<
  | 'common.dismiss'
  | 'common.search'
  | 'common.loading'
  | 'common.close'
  | 'common.resizePanel'
  | 'common.done'
  | 'common.copy'
  | 'common.copied'
  | 'common.color'
  | 'common.pickDate'
  | 'common.retry'
  | 'common.clearFilters'
  | 'common.error.default'
  | 'common.error.forbidden'
  | 'common.error.notFound'
  | 'common.unavailable'
  | 'common.today'
  | 'common.zoomIn'
  | 'common.zoomOut'
  | 'common.showAll'
  | 'common.rename'
  | 'common.duplicate'
  | 'common.delete'
  | 'common.addFavorite'
  | 'common.removeFavorite'
  | 'common.hide'
  | 'common.sort'
  | 'common.default'
  | 'common.local'
  | 'common.useGlobal'
  | 'common.view'
  | 'common.yes'
  | 'common.no'
  | 'common.clear'
  | 'common.any'
  | 'common.back'
  | 'common.edit'
  | 'common.previous'
  | 'common.next'
  | 'common.compact'
  | 'common.comfortable'
  | 'common.layout'
  | 'common.filters'
  | 'common.resetAll'
  | 'common.moveLeft'
  | 'common.moveRight'
  | 'common.columns'
  | 'common.editView'
  | 'common.copyLink'
  | 'common.discard'
  | 'common.cancel'
  | 'common.confirm'
  | 'common.saveAsView'
  | 'common.save'
  | 'common.none'
  | 'common.summary'
  | 'common.open'
  | 'common.onThisPage'
  | 'common.moreActions'
  | 'common.sentToChat'
  | 'common.closePanel'
  | 'common.offline'
  | 'common.refreshFailed'
  | 'common.updating'
  | 'common.requestFailed'
  | 'common.favorites'
  | 'common.more'
  | 'common.unsavedChanges'
  | 'common.previousRecord'
  | 'common.nextRecord'
  | 'common.primary'
  | 'common.copyNamed',
  string
> &
  Record<
    | 'common.remove'
    | 'common.actionsFor'
    | 'common.editField'
    | 'common.resetToGlobal'
    | 'common.overridesGlobal'
    | 'common.selectNamed',
    (f: Format, name: string) => string
  > &
  Record<'common.filtersCount' | 'common.selectedCount', (f: Format, n: number) => string> &
  Record<'common.couldNotLoad' | 'common.retryOn', (f: Format, noun: string) => string> &
  Record<'common.moreCount', (f: Format, n: number) => string>

export const common = {
  'common.dismiss': 'Dismiss',
  'common.search': 'Search',
  'common.loading': 'Loading…',
  'common.close': 'Close',
  'common.resizePanel': 'Resize panel',
  'common.done': 'Done',
  'common.copy': 'Copy',
  // `{label}` is what a `CopyButton` copies; a pack orders the two words.
  'common.copyNamed': 'Copy {label}',
  'common.copied': 'Copied',
  'common.color': 'Color',
  'common.pickDate': 'Pick a date',
  'common.retry': 'Retry',
  'common.clearFilters': 'Clear filters',
  'common.error.default': 'Could not load this. The request failed.',
  'common.error.forbidden': 'You do not have access to this.',
  'common.error.notFound': 'This no longer exists.',
  'common.unavailable': 'unavailable',
  'common.today': 'Today',
  'common.zoomIn': 'Zoom in',
  'common.zoomOut': 'Zoom out',
  'common.showAll': 'Show all',
  'common.rename': 'Rename',
  'common.duplicate': 'Duplicate',
  'common.delete': 'Delete',
  'common.addFavorite': 'Add to favorites',
  'common.removeFavorite': 'Remove from favorites',
  'common.hide': 'Hide',
  'common.sort': 'Sort',
  'common.default': 'Default',
  'common.local': 'Local',
  'common.useGlobal': 'Use global',
  'common.view': 'View',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.clear': 'Clear',
  'common.any': 'Any',
  'common.back': 'Back',
  'common.edit': 'Edit',
  'common.previous': 'Previous',
  'common.next': 'Next',
  'common.compact': 'Compact',
  'common.comfortable': 'Comfortable',
  'common.layout': 'Layout',
  'common.filters': 'Filters',
  'common.resetAll': 'Reset all',
  'common.moveLeft': 'Move left',
  'common.moveRight': 'Move right',
  'common.columns': 'Columns',
  'common.editView': 'Edit view',
  'common.copyLink': 'Copy link',
  'common.discard': 'Discard',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.saveAsView': 'Save as view',
  'common.save': 'Save',
  'common.none': 'None',
  'common.summary': 'Summary',
  'common.open': 'Open',
  'common.onThisPage': 'On this page',
  'common.moreActions': 'More actions',
  'common.sentToChat': 'Sent to a chat',
  'common.closePanel': 'Close panel',
  'common.offline': 'You are offline. This loads when the connection is back.',
  'common.refreshFailed': 'Could not refresh. Showing earlier data.',
  'common.updating': 'Updating',
  'common.requestFailed': 'The request failed.',
  'common.remove': (_f, label) => `Remove ${label}`,
  'common.actionsFor': (_f, name) => `Actions for ${name}`,
  'common.editField': (_f, label) => `Edit ${label}`,
  'common.resetToGlobal': (_f, label) => `Reset ${label} to global`,
  'common.overridesGlobal': (_f, value) => `Overrides global: ${value}`,
  'common.selectNamed': (_f, name) => `Select ${name}`,
  'common.filtersCount': (f, n) => (n > 0 ? `Filters (${f.number(n)})` : 'Filters'),
  'common.selectedCount': (f, n) => `${f.number(n)} selected`,
  // A capitalised noun is a title, quoted so its capital does not sit loose mid-sentence. A title
  // that ends in a mark keeps it alone; the outer trim covers the missing noun.
  'common.couldNotLoad': (_f, noun) => {
    const name = String(noun).trim()
    const said = /^\p{Lu}/u.test(name) ? `“${name}”` : name
    return `Could not load ${said}`.trim().replace(/(?<![.?!…]”?)$/, '.')
  },
  'common.retryOn': (_f, noun) => {
    const label = String(noun).trim()
    return label ? `Retry is on “${label}”.` : 'Retry is on another part.'
  },
  'common.moreCount': (f, n) => `${f.number(n)} more`,
  'common.favorites': 'Favorites',
  'common.more': 'More',
  'common.unsavedChanges': 'Unsaved changes',
  'common.previousRecord': 'Previous record',
  'common.nextRecord': 'Next record',
  'common.primary': 'Primary',
} satisfies Partial<BasaltMessages>
