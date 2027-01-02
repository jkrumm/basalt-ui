/**
 * `basalt-ui/shell`: `AppShell`, the application frame. A CSS grid of header, rail, one scrollport,
 * aside and (on a phone) section bar, driven by one `defineNav` declaration. Peers: react,
 * `@tanstack/react-router`, `@base-ui/react`.
 */

export { AppShell } from './app-shell'
export { defineCommands } from './commands/define-commands'
export { CommandPalette } from './commands/command-palette'
export { undoCommands } from './commands/undo-commands'
export type { CommandPaletteProps } from './commands/command-palette'
export { Marked } from '../core/marked'
export type { MarkedProps } from '../core/marked'
export type { Command } from './commands/define-commands'
export type {
  PaletteActions,
  PaletteGroup,
  PaletteResult,
  PaletteRow,
  PaletteSource,
} from './commands/palette-sources'
export type { Action } from '../core/action'
export { useHotkey } from './commands/bindings'
export { runMenuCommand, toMenuTemplate } from './menu-template'
export type { MenuGroup, MenuGroupItem, MenuGroups } from './menu-template'
export type { CommandMap, CommandSet } from './commands/define-commands'
export { useWindowChrome } from './chrome'
export { useRailView } from './parts/grid'
export { StateSign } from './parts/state-sign'
export type { StateSignProps } from './parts/state-sign'
export type {
  Account,
  AccountRow,
  AppShellProps,
  ColumnFooter,
  GlobalAction,
  MobileBar,
  PhoneBarAction,
  SettingsConfig,
  SettingsItem,
  ShellBox,
  ShellBrand,
  ShellChrome,
  ShellFrame,
  ShellMaterial,
  ShellLayout,
  RailBlock,
  RailListGroup,
  RailListAct,
  RailListFacts,
  RailListHead,
  RailListRow,
  RailListRowState,
  RailListSign,
  WindowChrome,
  Workspace,
  WorkspaceSwitcher,
} from './contract'
