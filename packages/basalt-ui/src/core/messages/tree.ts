import type { Format } from '../format'
import type { BasaltMessages } from './index'

/** The strings of `Tree` (`ui/tree`): its menu, its header, its live region and its empty lines. */
export type TreeMessages = Record<
  | 'tree.newFile'
  | 'tree.newFolder'
  | 'tree.move'
  | 'tree.copyPath'
  | 'tree.reveal'
  | 'tree.expandBelow'
  | 'tree.collapseBelow'
  | 'tree.unhide'
  | 'tree.customize'
  | 'tree.empty'
  | 'tree.filter'
  | 'tree.collapseAll'
  | 'tree.sortManual'
  | 'tree.sortName'
  | 'tree.sortNameDesc'
  | 'tree.showHidden'
  | 'tree.revealActive'
  | 'tree.moveHint'
  | 'tree.icon'
  | 'tree.reset',
  string
> &
  Record<'tree.noMatch', (f: Format, query: string) => string> &
  Record<'tree.moved', (f: Format, names: string, into: string) => string> &
  Record<'tree.colorName', (f: Format, token: string) => string>

const COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['neutral', 'Gray'],
  ['brand', 'Brand'],
  ['good', 'Green'],
  ['warn', 'Amber'],
  ['bad', 'Red'],
  ['info', 'Blue'],
  ['chart-3', 'Teal'],
  ['chart-4', 'Violet'],
])

export const tree = {
  'tree.newFile': 'New file',
  'tree.newFolder': 'New folder',
  'tree.move': 'Move to…',
  'tree.copyPath': 'Copy path',
  'tree.reveal': 'Reveal in tree',
  'tree.expandBelow': 'Expand all below',
  'tree.collapseBelow': 'Collapse all below',
  'tree.unhide': 'Show',
  'tree.customize': 'Icon and color…',
  'tree.empty': 'Nothing here yet',
  'tree.filter': 'Filter by name',
  'tree.collapseAll': 'Collapse all',
  'tree.sortManual': 'As arranged',
  'tree.sortName': 'Name, A to Z',
  'tree.sortNameDesc': 'Name, Z to A',
  'tree.showHidden': 'Show hidden',
  'tree.revealActive': 'Reveal the open item',
  'tree.moveHint': 'Pick a folder with the arrow keys, Enter to move, Escape to cancel',
  'tree.icon': 'Icon',
  'tree.reset': 'Reset',
  'tree.noMatch': (_f, query) => `Nothing matches “${query}”`,
  'tree.moved': (_f, names, into) => `${names} moved to ${into}`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),
} satisfies Partial<BasaltMessages>
