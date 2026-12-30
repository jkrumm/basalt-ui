import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The shell's strings: the rail and its favorites, the section bar and the phone drawer, the account
 * and settings rows, the command palette, the shortcut overlay and the built-in commands. Keys carry
 * the `shell.` prefix. Words the shell shares with other areas (Search, Close, Done, More actions) are
 * `common.*`.
 *
 * - `shell.badgeNew`, `shell.badgeCount`: the name of a section-bar slot with a lit badge;
 * - `shell.signBroken`, `shell.signNew`, `shell.signWork` and the other `shell.sign*`: a rail list's
 *   head and row signs as words;
 * - `shell.redo`: the label of the `edit.redo` command of `undoCommands`;
 * - `shell.switchWorkspaceOf(name)`: a workspace switcher's accessible name, `Switch workspace: <name>`;
 * - `shell.removeFavorite(label)`: a favorite's remove button;
 * - `shell.goTo(name)`, `shell.goToIn(name, section)`: a navigation command, two destinations of one
 *   label told apart by their section;
 * - `shell.groupShell`, `shell.groupRecord`, `shell.groupNavigate`, `shell.groupGeneral`: the group
 *   headings of the built-in commands and the shortcut overlay (an app's own groups pass through).
 */
export type ShellMessages = Record<
  | 'shell.resizeSidebar'
  | 'shell.switchWorkspace'
  | 'shell.expand'
  | 'shell.collapse'
  | 'shell.containsActive'
  | 'shell.skip'
  | 'shell.notFound'
  | 'shell.signIn'
  | 'shell.signOut'
  | 'shell.accountMenu'
  | 'shell.settings'
  | 'shell.paletteHint'
  | 'shell.searchCommands'
  | 'shell.preview'
  | 'shell.commandPalette'
  | 'shell.keyboardShortcuts'
  | 'shell.pressToOpen'
  | 'shell.toggleSidebar'
  | 'shell.groupShell'
  | 'shell.groupRecord'
  | 'shell.groupNavigate'
  | 'shell.groupGeneral'
  | 'shell.signBroken'
  | 'shell.signNew'
  | 'shell.signWork'
  | 'shell.signAsks'
  | 'shell.signStuck'
  | 'shell.signWaits'
  | 'shell.signQuiet'
  | 'shell.signEnded'
  | 'shell.redo',
  string
> &
  Record<
    'shell.switchWorkspaceOf' | 'shell.removeFavorite' | 'shell.goTo',
    (f: Format, name: string) => string
  > &
  Record<'shell.goToIn', (f: Format, name: string, section: string) => string> &
  Record<'shell.badgeNew', (f: Format, label: string) => string> &
  Record<'shell.badgeCount', (f: Format, label: string, count: number) => string>

export const shell = {
  'shell.resizeSidebar': 'Resize sidebar',
  'shell.switchWorkspace': 'Switch workspace',
  'shell.switchWorkspaceOf': (_f, name) => `Switch workspace: ${name}`,
  'shell.expand': 'Expand sidebar',
  'shell.collapse': 'Collapse sidebar',
  'shell.containsActive': 'Contains the current page',
  'shell.removeFavorite': (_f, label) => `Remove ${label} from favorites`,
  'shell.skip': 'Skip to content',
  'shell.notFound': 'Not found',
  'shell.signIn': 'Sign in',
  'shell.signOut': 'Sign out',
  'shell.accountMenu': 'account menu',
  'shell.settings': 'Settings',
  'shell.paletteHint': 'Type a command or a page',
  'shell.searchCommands': 'Search commands',
  'shell.preview': 'Result preview',
  'shell.commandPalette': 'Command palette',
  'shell.keyboardShortcuts': 'Keyboard shortcuts',
  'shell.pressToOpen': 'Press ? to open this list.',
  'shell.toggleSidebar': 'Toggle sidebar',
  'shell.groupShell': 'Shell',
  'shell.groupRecord': 'Record',
  'shell.groupNavigate': 'Navigate',
  'shell.groupGeneral': 'General',
  'shell.signBroken': 'broken',
  'shell.signNew': 'new',
  'shell.signWork': 'at work',
  'shell.signAsks': 'asks',
  'shell.signStuck': 'stuck',
  'shell.signWaits': 'waits',
  'shell.signQuiet': 'quiet',
  'shell.signEnded': 'ended',
  'shell.redo': 'Redo',
  'shell.goTo': (_f, name) => `Go to ${name}`,
  'shell.goToIn': (_f, name, section) => `Go to ${name} · ${section}`,
  'shell.badgeNew': (_f, label) => `${label}, new`,
  'shell.badgeCount': (f, label, count) => `${label}, ${f.number(count)}`,
} satisfies Partial<BasaltMessages>
