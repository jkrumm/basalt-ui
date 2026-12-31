/**
 * `toMenuTemplate`: the same command set as plain JSON for a native menu, in two forms. Flat: the host
 * builds its menu from the list and dispatches the chosen item's chord into the webview as a key event.
 * Grouped (`menus`): the webview builds the menu itself and runs a picked item with `runMenuCommand`.
 * Either way the menu never owns a second key map.
 */
import { actionEnabled } from '../core/action'
import { readLabel } from '../core/label'
import { runnable } from './commands/bindings'
import { paletteItemOf } from './commands/rank'
import { RECORD_NEXT, RECORD_PREVIOUS, commandLabel } from './commands/define-commands'
import type { BasaltMessages } from '../core/messages/index'
import { common } from '../core/messages/common'
import { dialogs } from '../core/messages/dialogs'
import { shell } from '../core/messages/shell'
import type { CommandEntry, CommandMap, CommandSet } from './commands/define-commands'

export type MenuTemplateItem =
  | { readonly type: 'separator' }
  | {
      readonly type: 'item'
      readonly id: string
      readonly label: string
      /** The chord as written, `Mod+Shift+P`: what the host dispatches into the webview. */
      readonly chord: string
      /** The same chord for display in the host's own vocabulary, `CmdOrCtrl+Shift+P`. */
      readonly accelerator: string
      /** `enabled()` at the time of the call; call again to refresh. */
      readonly enabled: boolean
    }

export type MenuTemplate = readonly MenuTemplateItem[]

/** An item of a grouped menu: `accelerator` only where the menu may own the key. */
export type MenuGroupItem =
  | { readonly type: 'separator' }
  | {
      readonly type: 'item'
      readonly id: string
      readonly label: string
      readonly accelerator?: string
      /** `enabled()` at the time of the call; call again to refresh. */
      readonly enabled: boolean
    }

export type MenuGroup = { readonly label: string; readonly items: readonly MenuGroupItem[] }

/** Menu title to its item ids in order; `'-'` is a separator. */
export type MenuGroups<T extends CommandMap = CommandMap> = Readonly<
  Record<string, readonly ((keyof T & string) | 'shell.toggle-rail' | '-')[]>
>

export type MenuTemplateOptions<T extends CommandMap = CommandMap> = {
  /**
   * Submenus, which return `[{ label, items }]` in place of the flat list. Here a command without a
   * chord, or with a sequence, is an item with no accelerator. An accelerator needs `Mod`, `Ctrl`,
   * `Alt` or `Meta` (a bare key stays in the page) and is never one of the system Edit items'
   * (`Mod+Z`, `Mod+Shift+Z`, `X`, `C`, `V`, `A`). `order` is not read.
   */
  menus?: MenuGroups<T>
  /** The app's message overrides, for the built-in labels (`shell.toggleSidebar` and the rest); English by default. */
  messages?: Partial<BasaltMessages>
  /**
   * Item ids in menu order, `shell.toggle-rail` included; `'-'` is a separator. Default: every
   * command with a chord, built-ins first, then declared order.
   */
  order?: readonly ((keyof T & string) | 'shell.toggle-rail' | '-')[]
  /** The locale a lazy label is read at (the app's `BasaltProvider` locale). Default `DEFAULT_LOCALE`. */
  locale?: string
}

/** The English built-in labels, the defaults of `options.messages`. */
const englishText: Readonly<Record<string, unknown>> = { ...common, ...shell, ...dialogs }

/** Native-menu accelerator names (`Ctrl`, `Space`), the host's vocabulary rather than reader text. */
const ACCELERATOR_KEYS: Readonly<Record<string, string>> = {
  mod: 'CmdOrCtrl',
  ctrl: 'Ctrl',
  meta: 'Cmd',
  alt: 'Alt',
  shift: 'Shift',
  ' ': 'Space',
  escape: 'Escape',
  enter: 'Enter',
  arrowup: 'Up',
  arrowdown: 'Down',
  arrowleft: 'Left',
  arrowright: 'Right',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
}

function accelerator(chord: string): string {
  return chord
    .split('+')
    .map((part) => {
      const lower = part.trim().toLowerCase()
      if (/^f\d{1,2}$/.test(lower)) return lower.toUpperCase()
      return ACCELERATOR_KEYS[lower] ?? (lower.length === 1 ? lower.toUpperCase() : part.trim())
    })
    .join('+')
}

/**
 * Turns a command set into a native-menu template: plain, JSON-safe data with no function in it.
 * In the flat form only a command with a chord can be in a menu, because the chord is what the host
 * dispatches; an `order` that names an unknown id or one without a chord throws. A native menu cannot
 * name the plus key, so the flat form leaves such a command out, and an `order` naming it throws. With
 * `menus` it returns submenus, and any command can be an item (a plus-key one without accelerator); an
 * unknown id throws.
 *
 * @useWhen the app runs in a native shell (Tauri) whose menu bar should list the commands of the app
 * @neverWhen the app is web only (the palette is the menu)
 * @instead CommandPalette
 *
 * @example
 * const menus = toMenuTemplate(COMMANDS, { menus: { File: ['file.save', '-', 'file.export'] } })
 *
 * @example
 * const template = toMenuTemplate(COMMANDS, { order: ['file.save', '-', 'shell.toggle-rail'] })
 * await invoke('set_menu', { template })
 */
export function toMenuTemplate<T extends CommandMap>(
  commands: CommandSet<T>,
  options?: MenuTemplateOptions<T> & { menus?: never },
): MenuTemplate
export function toMenuTemplate<T extends CommandMap>(
  commands: CommandSet<T>,
  options: MenuTemplateOptions<T> & { menus: MenuGroups<T> },
): readonly MenuGroup[]
export function toMenuTemplate<T extends CommandMap>(
  commands: CommandSet<T>,
  options: MenuTemplateOptions<T> = {},
): MenuTemplate | readonly MenuGroup[] {
  const byId = new Map(commands.entries.map((entry) => [entry.id, entry]))
  const find = (id: string): CommandEntry => {
    const entry = byId.get(id)
    if (entry === undefined) throw new Error(`[basalt] toMenuTemplate: no command "${id}"`)
    return entry
  }
  const label = (entry: CommandEntry): string =>
    commandLabel((key) => String(options.messages?.[key] ?? englishText[key]), {
      id: entry.id,
      label: readLabel(entry.label, options.locale),
    })

  if (options.menus !== undefined) {
    return Object.entries(options.menus).map(([title, ids]) => ({
      label: title,
      items: ids.map((id): MenuGroupItem => {
        if (id === '-') return { type: 'separator' }
        const entry = find(id)
        const chord = menuChord(entry)
        return {
          type: 'item',
          id: entry.id,
          label: label(entry),
          ...(chord !== undefined && { accelerator: accelerator(chord) }),
          enabled: actionEnabled(entry, undefined),
        }
      }),
    }))
  }

  const order =
    options.order ??
    commands.entries
      .filter(
        (entry) =>
          entry.steps.length === 1 &&
          entry.steps[0]?.key !== '+' &&
          entry.id !== 'shell.palette' &&
          entry.id !== 'shell.shortcuts' &&
          // The record steps live only while a record page is on screen: a native menu item would be dead.
          !(entry.builtin && (entry.id === RECORD_PREVIOUS || entry.id === RECORD_NEXT)),
      )
      .map((entry) => entry.id)
  const items: MenuTemplateItem[] = []
  for (const id of order) {
    if (id === '-') {
      items.push({ type: 'separator' })
      continue
    }
    const entry = find(id)
    if (entry.chord === undefined) {
      throw new Error(`[basalt] toMenuTemplate: "${id}" has no chord, so a menu cannot dispatch it`)
    }
    if (entry.steps.length > 1) {
      throw new Error(
        `[basalt] toMenuTemplate: "${id}" is a sequence (${entry.chord}), which a native menu cannot dispatch`,
      )
    }
    if (entry.steps[0]?.key === '+') {
      throw new Error(
        `[basalt] toMenuTemplate: "${id}" uses the plus key, which a native menu cannot name`,
      )
    }
    items.push({
      type: 'item',
      id: entry.id,
      label: label(entry),
      chord: entry.chord,
      accelerator: accelerator(entry.chord),
      enabled: actionEnabled(entry, undefined),
    })
  }
  return items
}

/** The chord a grouped menu may own, or `undefined`: the key then stays in the page. */
function menuChord(entry: CommandEntry): string | undefined {
  const [step, ...rest] = entry.steps
  if (step === undefined || rest.length > 0) return undefined
  if (!(step.mod || step.ctrl || step.meta || step.alt)) return undefined
  // A native menu has no name for the plus key.
  if (step.key === '+') return undefined
  // Undo, Redo, Cut, Copy, Paste and Select All belong to the system Edit items.
  const edit = (step.mod || step.meta) && !step.ctrl && !step.alt
  if (edit && (step.shift ? step.key === 'z' : /^[zxcva]$/.test(step.key))) return undefined
  return entry.chord
}

/**
 * Runs the command of a picked menu item, by the rule a typed chord follows, read at the moment of
 * the pick: `enabled()` holds, focus is inside its `area` (or it has none), and under an open
 * `AlertDialog` only a command of an area holding focus inside that dialog runs. Resolves `false`
 * and does nothing when the pick is refused or the id is unknown, else `true` once `run` settled.
 *
 * @useWhen a native menu built in the webview reports a pick
 * @neverWhen a key or the palette triggers the command: both already apply the rule
 * @instead CommandPalette
 *
 * @example
 * await MenuItem.new({ text: item.label, action: () => void runMenuCommand(COMMANDS, item.id) })
 */
export async function runMenuCommand<T extends CommandMap>(
  commands: CommandSet<T>,
  id: string,
): Promise<boolean> {
  // The keyboard's own items, so `enabled` reads here as it does at a key press.
  const picked = commands.entries.filter((entry) => entry.id === id)
  const [item] = runnable(picked.map((entry) => paletteItemOf(entry)))
  if (item === undefined) return false
  await item.run()
  return true
}
