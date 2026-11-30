import type { Format } from '../format'
import type { BasaltMessages } from './index'

/** The strings of `Tree` (`ui/tree`): its menu, its header, its live region and its empty lines. */
export type TreeMessages = Record<
  | 'tree.newFile'
  | 'tree.newFolder'
  | 'tree.rename'
  | 'tree.duplicate'
  | 'tree.move'
  | 'tree.delete'
  | 'tree.copyPath'
  | 'tree.reveal'
  | 'tree.expandBelow'
  | 'tree.collapseBelow'
  | 'tree.favorite'
  | 'tree.unfavorite'
  | 'tree.hide'
  | 'tree.unhide'
  | 'tree.customize'
  | 'tree.favorites'
  | 'tree.loading'
  | 'tree.empty'
  | 'tree.filter'
  | 'tree.collapseAll'
  | 'tree.sort'
  | 'tree.sortManual'
  | 'tree.sortName'
  | 'tree.sortNameDesc'
  | 'tree.showHidden'
  | 'tree.revealActive'
  | 'tree.moveHint'
  | 'tree.icon'
  | 'tree.color'
  | 'tree.defaultIcon'
  | 'tree.reset'
  | 'tree.done',
  string
> &
  Record<'tree.actions', (f: Format, name: string) => string> &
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
  'tree.rename': 'Rename',
  'tree.duplicate': 'Duplicate',
  'tree.move': 'Move to…',
  'tree.delete': 'Delete',
  'tree.copyPath': 'Copy path',
  'tree.reveal': 'Reveal in tree',
  'tree.expandBelow': 'Expand all below',
  'tree.collapseBelow': 'Collapse all below',
  'tree.favorite': 'Add to favorites',
  'tree.unfavorite': 'Remove from favorites',
  'tree.hide': 'Hide',
  'tree.unhide': 'Show',
  'tree.customize': 'Icon and color…',
  'tree.favorites': 'Favorites',
  'tree.loading': 'Loading…',
  'tree.empty': 'Nothing here yet',
  'tree.filter': 'Filter by name',
  'tree.collapseAll': 'Collapse all',
  'tree.sort': 'Sort',
  'tree.sortManual': 'As arranged',
  'tree.sortName': 'Name, A to Z',
  'tree.sortNameDesc': 'Name, Z to A',
  'tree.showHidden': 'Show hidden',
  'tree.revealActive': 'Reveal the open item',
  'tree.moveHint': 'Pick a folder with the arrow keys, Enter to move, Escape to cancel',
  'tree.icon': 'Icon',
  'tree.color': 'Color',
  'tree.defaultIcon': 'Default',
  'tree.reset': 'Reset',
  'tree.done': 'Done',
  'tree.actions': (_f, name) => `Actions for ${name}`,
  'tree.noMatch': (_f, query) => `Nothing matches “${query}”`,
  'tree.moved': (_f, names, into) => `${names} moved to ${into}`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),
} satisfies Partial<BasaltMessages>
