/**
 * `defineCommands`: the one declaration behind the chord matcher, the palette and the native menu.
 * It is pure data plus a check: it registers nothing and binds no key. `CommandPalette` reads the
 * set and binds its chords through `bindings.ts`; `toMenuTemplate` reads the same set for the host menu.
 */
import type { Action } from '../../core/action'
import type { LazyLabel } from '../../core/label'
import { canStepRecord, stepRecord } from '../../core/record-steps'
import { chordId, parseChord, parseChordSequence, sequenceId } from '../../core/chord'
import type { Chord, ReservedChord } from '../../core/chord'
import { shell } from '../../core/messages/shell'
import { common } from '../../core/messages/common'
import { dialogs } from '../../core/messages/dialogs'

/**
 * What a command is: an `Action` on no record, keyed by its id in the map, plus where the palette
 * lists it. Everything but `label` and `run` is optional. `chord` is `Mod+Shift+P` (`Mod` is the
 * platform's command key) or a sequence of chords separated by a space, pressed one after the other
 * (`g n`, each step within a second). Reserved: `Mod+K`, `Mod+B`, `?`, `Mod+1`..`Mod+9`, and for a
 * global command `j` and `k`; no sequence may begin with one of them. With `confirm` the chord, a
 * native menu pick and the palette row ask first, and `run` is called only on the answer.
 */
export type Command = Omit<Extract<Action, { run: unknown }>, 'id' | 'href' | 'loading'> & {
  /**
   * The focus scope: the command fires only while focus is inside a `<Page area="…">` of this name,
   * and the palette lists it only there. Without it the command is global.
   */
  area?: string
  /**
   * Where focus may be for the chord. `'focus'` (default): inside the `area`. `'page'`, which needs
   * an `area`: anywhere while a `Page` of that area is on screen, except in a text field, on a control
   * that uses the key itself, or under an open dialog, menu or listbox. A command of the focused area
   * on the same chord wins.
   */
  reach?: 'focus' | 'page'
  /** `true`: a held key runs it again at the system's rate. A sequence never repeats. Default `false`. */
  repeat?: boolean
  /** The palette section it sits under. A function of the locale is read with the provider's. */
  group?: LazyLabel
  /** A short noun for the palette row's last column ('Command', 'Action'), read like the label. */
  kind?: LazyLabel
  /** Words the palette also matches besides the label, each read like the label. */
  keywords?: readonly LazyLabel[]
  /** `false` keeps the command out of the palette; the chord still works. Default `true`. */
  listed?: boolean
}

export type CommandMap = Record<string, Command>

/** One command of a set, resolved: its id and the steps of its chord (empty without one). */
export type CommandEntry = Command & {
  readonly id: string
  readonly steps: readonly Chord[]
  /** True for the commands the shell itself adds (`shell.*`, `record.*`). */
  readonly builtin: boolean
}

/** What `CommandPalette` binds into the shell's own commands when it mounts. */
export type ShellActions = {
  toggleRail(): void
  togglePalette(): void
  toggleShortcuts(): void
}

export type CommandSet<T extends CommandMap = CommandMap> = {
  /** The declared commands, as written. */
  readonly commands: Readonly<T>
  /** Built-ins first, then the declared commands in declaration order. */
  readonly entries: readonly CommandEntry[]
  /** Binds built-ins to the mounted shell. Called by `CommandPalette` and its shortcut list; returns the unbind. */
  bind(actions: Partial<ShellActions>): () => void
}

/** The built-in ids. `shell.toggle-rail` replaces 2.x `toggleSidebar`. */
export const SHELL_TOGGLE_RAIL = 'shell.toggle-rail'
export const SHELL_PALETTE = 'shell.palette'
export const SHELL_SHORTCUTS = 'shell.shortcuts'

export const RECORD_PREVIOUS = 'record.previous'
export const RECORD_NEXT = 'record.next'

/** The shell key of a built-in command's label, by its id: a render translates it, an app's own label passes through. */
const BUILTIN_TEXT: Readonly<Record<string, ShellTextKey>> = {
  [SHELL_TOGGLE_RAIL]: 'shell.toggleSidebar',
  [SHELL_PALETTE]: 'shell.commandPalette',
  [SHELL_SHORTCUTS]: 'shell.keyboardShortcuts',
  [RECORD_PREVIOUS]: 'common.previousRecord',
  [RECORD_NEXT]: 'common.nextRecord',
}

/** The shell key of a built-in group's name (`Shell`, `Record`, `Navigate`, `General`); an app's group passes through. */
const BUILTIN_GROUP: Readonly<Record<string, ShellTextKey>> = {
  Shell: 'shell.groupShell',
  Record: 'shell.groupRecord',
  Navigate: 'shell.groupNavigate',
  General: 'shell.groupGeneral',
}

/**
 * The labels of `undoCommands`. Not in `BUILTIN_TEXT`, which goes by id alone: an app's own
 * `edit.undo` keeps its label, and only ours is translated where it is drawn.
 */
export const UNDO_LABELS: Readonly<Record<'edit.undo' | 'edit.redo', string>> = {
  'edit.undo': dialogs['toast.undo'],
  'edit.redo': shell['shell.redo'],
}
const UNDO_TEXT: Readonly<Record<string, ShellTextKey>> = {
  'edit.undo': 'toast.undo',
  'edit.redo': 'shell.redo',
}

export type ShellTextKey =
  | 'toast.undo'
  | 'shell.redo'
  | 'shell.toggleSidebar'
  | 'shell.commandPalette'
  | 'shell.keyboardShortcuts'
  | 'common.previousRecord'
  | 'common.nextRecord'
  | 'shell.groupShell'
  | 'shell.groupRecord'
  | 'shell.groupNavigate'
  | 'shell.groupGeneral'

/** The shortcut list's name, its dialog title. */
export function shortcutsName(text: (key: ShellTextKey) => string): string {
  return text('shell.keyboardShortcuts')
}

/** A built-in command's label in the reader's language, or the entry's own label. */
export function commandLabel(
  text: (key: ShellTextKey) => string,
  entry: { id: string; label: string },
): string {
  const ours = (UNDO_LABELS as Readonly<Record<string, string>>)[entry.id] === entry.label
  const key = BUILTIN_TEXT[entry.id] ?? (ours ? UNDO_TEXT[entry.id] : undefined)
  return key === undefined ? entry.label : text(key)
}

/** A group's name in the reader's language, or the group's own name. */
export function groupName(text: (key: ShellTextKey) => string, name: string): string {
  const key = BUILTIN_GROUP[name]
  return key === undefined ? name : text(key)
}

/** The nav chords: `Mod+1`..`Mod+9` go to the Nth top-level `defineNav` item. */
export const NAV_CHORD_COUNT = 9

const BUILTINS: ReadonlyArray<{
  id: string
  label: string
  chord: string
  listed: boolean
  action: keyof ShellActions
}> = [
  {
    id: SHELL_TOGGLE_RAIL,
    label: shell['shell.toggleSidebar'],
    chord: 'Mod+B',
    listed: true,
    action: 'toggleRail',
  },
  {
    id: SHELL_PALETTE,
    label: shell['shell.commandPalette'],
    chord: 'Mod+K',
    listed: false,
    action: 'togglePalette',
  },
  {
    id: SHELL_SHORTCUTS,
    label: shell['shell.keyboardShortcuts'],
    chord: '?',
    listed: true,
    action: 'toggleShortcuts',
  },
]

/**
 * The steps of a routed record page (`PageBar records`): global, live only while such a page is on
 * screen with a record on that side. An app's global command may not take their chords; one in an
 * area may, and beats them there.
 */
const RECORD_STEPS: ReadonlyArray<{
  id: string
  label: string
  chord: string
  direction: 'previous' | 'next'
}> = [
  {
    id: RECORD_PREVIOUS,
    label: common['common.previousRecord'],
    chord: 'k',
    direction: 'previous',
  },
  { id: RECORD_NEXT, label: common['common.nextRecord'], chord: 'j', direction: 'next' },
]

/** A single-character chord (`?`, `j`, `k`): the one kind `singleKeys: false` leaves unbound. */
const singleKey = (chord: string): boolean => chord.length === 1

/** Whether `a` is `b` or its first steps; two commands in one scope may not be. */
function overlaps(a: readonly Chord[], b: readonly Chord[]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  return short.every((step, i) => chordId(step) === chordId(long[i] as Chord))
}

type ChordOf<C> = C extends { chord: infer S extends string } ? S : never
type AreaOf<C> = C extends { area: infer A extends string } ? A : undefined
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Literal<S> = [S] extends [never] ? false : string extends S ? false : true

/** The other key of `T` whose literal chord and area equal `K`'s, or `never`. */
type ClashOf<T, K extends keyof T> = {
  [J in Exclude<keyof T, K>]: Literal<ChordOf<T[J]>> extends true
    ? Same<ChordOf<T[J]>, ChordOf<T[K]>> extends true
      ? Same<AreaOf<T[J]>, AreaOf<T[K]>> extends true
        ? J
        : never
      : never
    : never
}[Exclude<keyof T, K>]

/** The chord's own type with the reason beside it, so the error names why (`"Mod+K" & { refused: "…" }`). */
type Refused<C, Why extends string> = Omit<C, 'chord'> & { chord: ChordOf<C> & { refused: Why } }

/**
 * The checks `defineCommands` can make on written chords: a reserved chord (`j`/`k` only for a
 * global command), and two commands of one scope on one chord, each refused by its key with the
 * reason as the expected type. Another spelling of the same chord (`mod+k`, `Shift+Mod+P`)
 * passes the types and throws at define time.
 */
export type CheckedCommands<T> = {
  [K in keyof T]: T[K] extends { reach: 'page' }
    ? AreaOf<T[K]> extends undefined
      ? Omit<T[K], 'reach'> & { reach: 'page' & { refused: "reach 'page' needs an area" } }
      : CheckedChord<T, K>
    : CheckedChord<T, K>
}

/** One command's chord, checked as `CheckedCommands` says. */
type CheckedChord<T, K extends keyof T> =
  Literal<ChordOf<T[K]>> extends false
    ? T[K]
    : ChordOf<T[K]> extends ReservedChord
      ? Refused<T[K], `${ChordOf<T[K]>} is reserved by the shell`>
      : AreaOf<T[K]> extends undefined
        ? ChordOf<T[K]> extends 'j' | 'k'
          ? Refused<
              T[K],
              `${ChordOf<T[K]>} steps records on a record page; give the command an area`
            >
          : [ClashOf<T, K>] extends [never]
            ? T[K]
            : Refused<T[K], `${ChordOf<T[K]>} is taken by "${ClashOf<T, K> & string}"`>
        : [ClashOf<T, K>] extends [never]
          ? T[K]
          : Refused<T[K], `${ChordOf<T[K]>} is taken by "${ClashOf<T, K> & string}"`>

/** The id of what owns a chord the shell reserves, or `undefined` when it is free to take. */
export function reservedOwner(first: Chord): string | undefined {
  return reservedChords().get(chordId(first))
}

/** Chords the shell owns; a declared command may not take one. */
function reservedChords(): Map<string, string> {
  const reserved = new Map<string, string>()
  for (const builtin of BUILTINS) reserved.set(chordId(parseChord(builtin.chord)), builtin.id)
  for (let n = 1; n <= NAV_CHORD_COUNT; n++) {
    reserved.set(chordId(parseChord(`Mod+${n}`)), `the nav item at position ${n}`) // developer-facing: names the owner in a thrown conflict
  }
  return reserved
}

/**
 * Declares the commands of an app and checks them: two commands that share a chord (in the same
 * area, or both global) or a command that takes a chord the shell reserves throws here, at define
 * time, naming both. The returned set goes to `CommandPalette` and `toMenuTemplate`.
 *
 * Every `defineNav` item lists itself in the palette and `Mod+1`..`Mod+9` go to the first nine
 * top-level items in declaration order; declare no command for either. `shell.toggle-rail` (`Mod+B`)
 * and `shell.shortcuts` (`?`, the shortcut list `CommandPalette` renders) are built in; `{ singleKeys: false }` leaves `?` and the record `j` and `k` unbound; their entries stay listed. A chord can
 * be a sequence (`g n`): two commands in one scope may not share a chord or begin with one another. A chord with no modifier never fires in a text field, and a bare `Enter` or `Space`
 * never fires on a focused button, link or menu item, so the control keeps its own key. A listbox with no
 * type-ahead says so with `data-typeahead="off"`: a letter or digit on its options then reaches the
 * commands. A digit chord matches the key's position (`Shift+1` also where it types `!`).
 *
 * @useWhen an app has shortcuts, a palette or a native menu: declare them once, here
 * @neverWhen the action is a destination (a `defineNav` item lists itself) or belongs to one control (use its own onClick)
 * @instead Button, defineNav
 *
 * @example
 * export const COMMANDS = defineCommands({
 *   'run.start': { label: 'Start run', chord: 'Mod+Enter', area: 'runs', run: start },
 *   'jobs.cancel': { label: 'Cancel job', chord: 'Mod+.', enabled: () => hasJob(), run: cancel },
 *   'help.docs': { label: 'Open docs', group: 'Help', run: () => window.open('/docs') },
 * })
 * // __root.tsx, inside <AppShell>:  <CommandPalette commands={COMMANDS} />
 */
export function defineCommands<const T extends CommandMap>(
  spec: T & CheckedCommands<T>,
  options: { readonly singleKeys?: boolean } = {},
): CommandSet<T> {
  const reserved = reservedChords()
  const singleKeys = options.singleKeys !== false
  /** The chords taken per scope (the area, or `''` for global), as steps. */
  const taken = new Map<string, { id: string; chord: string; steps: readonly Chord[] }[]>()
  const entries: CommandEntry[] = []
  const handlers: Partial<ShellActions> = {}

  for (const builtin of BUILTINS) {
    const chord = singleKeys || !singleKey(builtin.chord) ? builtin.chord : undefined
    entries.push({
      id: builtin.id,
      label: builtin.label,
      ...(chord !== undefined && { chord }),
      steps: chord === undefined ? [] : [parseChord(chord)],
      group: 'Shell',
      listed: builtin.listed,
      builtin: true,
      // The shortcut list binds only once it mounts, so until then `?` is inert and unlisted. The
      // rail and palette keep no gate: a native menu reads them with no shell mounted.
      ...(builtin.id === SHELL_SHORTCUTS && {
        enabled: () => handlers[builtin.action] !== undefined,
      }),
      run: () => handlers[builtin.action]?.(),
    })
  }

  for (const step of RECORD_STEPS) {
    const chord = singleKeys || !singleKey(step.chord) ? step.chord : undefined
    const steps = chord === undefined ? [] : [parseChord(chord)]
    if (chord !== undefined) {
      taken.set('', [...(taken.get('') ?? []), { id: step.id, chord, steps }])
    }
    entries.push({
      id: step.id,
      label: step.label,
      ...(chord !== undefined && { chord }),
      steps,
      group: 'Record',
      builtin: true,
      enabled: () => canStepRecord(step.direction),
      run: () => stepRecord(step.direction),
    })
  }

  for (const [id, command] of Object.entries(spec as CommandMap)) {
    let steps: readonly Chord[] = []
    if (command.reach === 'page' && command.area === undefined) {
      throw new Error(`[basalt] defineCommands: "${id}" has reach 'page' and needs an area`)
    }
    if (command.chord !== undefined) {
      steps = parseChordSequence(command.chord)
      const first = steps[0] as Chord
      const owner = reserved.get(chordId(first))
      if (owner !== undefined) {
        throw new Error(
          `[basalt] defineCommands: "${id}" takes ${command.chord}, which the shell reserves for ${owner}`,
        )
      }
      const scope = command.area ?? ''
      const inScope = taken.get(scope) ?? []
      const other = inScope.find((entry) => overlaps(entry.steps, steps))
      if (other !== undefined) {
        const same = sequenceId(other.steps) === sequenceId(steps)
        throw new Error(
          `[basalt] defineCommands: "${other.id}" and "${id}" ${
            same
              ? `share the chord ${command.chord}`
              : `overlap: "${other.chord}" and "${command.chord}", one starts the other`
          }${command.area === undefined ? '' : ` in area "${command.area}"`}`,
        )
      }
      inScope.push({ id, chord: command.chord, steps })
      taken.set(scope, inScope)
    }
    entries.push({ ...command, id, steps, builtin: false })
  }

  return {
    commands: spec,
    entries,
    bind(actions) {
      const keys = Object.keys(actions) as (keyof ShellActions)[]
      for (const key of keys) Object.assign(handlers, { [key]: actions[key] })
      return () => {
        for (const key of keys) if (handlers[key] === actions[key]) delete handlers[key]
      }
    },
  }
}
