import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings `./page` prints itself, keys under the `page.` prefix. Words other areas print too (More
 * actions, Close panel, Resize panel, Discard, Back, Previous, Next, Favorite, On this page, Edit) are
 * `common.*`. What remains: the table of contents trigger and the callout kinds (`page.kind*`), the
 * presentation menu and the window controls (`page.present*`, `page.minimise`, `page.restore`), the
 * peek and dock names (`page.pinPanel`, `page.openFullPage`, `page.openAs`), the unsaved-edit question
 * (`page.discard*`, `page.keepEditing`), an `InnerNav` item's attention dot (`page.itemAttention`), and
 * the property list's empty value and two validation errors (`page.propertyEmpty`, `page.propertyInvalid`, `page.propertyRange`).
 */
export type PageMessages = Record<
  | 'page.kindInfo'
  | 'page.kindGood'
  | 'page.kindWarn'
  | 'page.kindBad'
  | 'page.pinPanel'
  | 'page.resizeList'
  | 'page.openFullPage'
  | 'page.closeRecord'
  | 'page.itemAttention'
  | 'page.openAs'
  | 'page.presentPeek'
  | 'page.presentWindow'
  | 'page.presentPage'
  | 'page.presentDrawer'
  | 'page.presentCorner'
  | 'page.discardTitle'
  | 'page.discardDescription'
  | 'page.keepEditing'
  | 'page.presentSheet'
  | 'page.resizeDrawer'
  | 'page.minimise'
  | 'page.restore'
  | 'page.propertyEmpty'
  | 'page.propertyInvalid',
  string
> &
  Record<'page.minRead', (f: Format, minutes: number) => string> &
  Record<'page.propertyRange', (f: Format, min: number, max: number) => string>

export const page = {
  'page.kindInfo': 'Info',
  'page.kindGood': 'Success',
  'page.kindWarn': 'Warning',
  'page.kindBad': 'Error',
  'page.pinPanel': 'Dock panel',
  'page.resizeList': 'Resize the list',
  'page.openFullPage': 'Open full page',
  'page.closeRecord': 'Close record',
  'page.itemAttention': 'Needs attention',
  'page.openAs': 'Open as',
  'page.presentPeek': 'Side panel',
  'page.presentWindow': 'Window',
  'page.presentPage': 'Full page',
  'page.presentDrawer': 'Drawer',
  'page.presentCorner': 'Corner panel',
  'page.discardTitle': 'Discard unsaved changes?',
  'page.discardDescription': 'Your edits to this record are not saved yet.',
  'page.keepEditing': 'Keep editing',
  'page.presentSheet': 'Sheet',
  'page.resizeDrawer': 'Resize drawer',
  'page.minimise': 'Minimise',
  'page.restore': 'Restore',
  'page.propertyEmpty': 'Not set',
  'page.propertyInvalid': 'Error: this value is not valid.',
  'page.propertyRange': (f, min, max) =>
    `Error: enter a number from ${f.number(min)} to ${f.number(max)}.`,
  'page.minRead': (f, minutes) => `${f.number(minutes)} min read`,
} satisfies Partial<BasaltMessages>
