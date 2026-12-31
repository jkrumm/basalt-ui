/**
 * The one place a key reaches a command: `@tanstack/react-hotkeys` registers every chord of the set
 * and nothing else in `src/` imports it. A retreat from the library, or a bump that breaks it, is
 * this file. `defineCommands` has already checked the chords at define time; this only fires them.
 * The one hook an app binds its own keys with (`useHotkey`) leaves the engine from here too.
 */
import { getHotkeyManager, useHotkey as engineUseHotkey, useHotkeys } from '@tanstack/react-hotkeys'
import type {
  AppHotkey,
  HotkeyCallback,
  HotkeyCallbackContextFor,
  RegisterableHotkey,
  UseAppHotkeyOptions,
  UseHotkeyDefinition,
  UseHotkeyOptionsFor,
} from '@tanstack/react-hotkeys'
import { useEffect, useMemo } from 'react'
import { chordHotkey, positionHotkeys, sequenceId, yieldsToControls } from '../../core/chord'
import type { Chord } from '../../core/chord'
import { currentArea, pageOnScreen } from './area'
import type { PaletteItem } from './rank'

/**
 * A key of the app's own that is no command: `useHotkey(key, handler, options)`, the engine's hook.
 * An app with the shell imports it from `basalt-ui/shell`, never from the engine
 * (`basalt/import-boundary` at `app`), so the app and the palette share one key manager and an open
 * palette suspends the app's keys. A key that runs an action is a `defineCommands` entry instead.
 * A `Dialog` leaves the arrow, Home and End keys alone: a key with the popup as `target` gets
 * them, and a page key on `window` or `document` fires behind the open dialog, as a letter does, so
 * gate it with `enabled`. A `defineCommands` chord on one of those keys with no `area` fires there
 * too; give it an `area` or an `enabled`. A menu, and a dialog or popup inside a menu, toolbar or tab list, stops
 * them first: pass `capture: true` with the popup as `target` there.
 * While an `AlertDialog` (a `ConfirmDialog`) is open, a key that types a character (`5`, `Shift+K`,
 * `Space`, the last step of `G E`) and an arrow, Home or End key rest, unless the `target` is
 * inside that dialog. Enter, Escape and chords with `Mod`, `Ctrl`, `Meta` or `Alt` fire as before.
 * Opt in with `restUnderLayers: true` to make a page key rest while something is open over the page.
 * It does not run while any dialog, alert dialog, menu or listbox not containing `target` is open,
 * even one under a dialog that does. Without `target`, any open one blocks it. Held-key repeats never
 * run it.
 * A second shell in one document may bind the same key: `conflictBehavior` defaults to `'allow'` here
 * (as for the shell's own chords), so no "already registered" warning; pass `'warn'` to get it back.
 * A key with `meta: { name }` is listed under `?` beside the commands while it is mounted and enabled
 * (`meta.group` heads it, else General; a key on an element only while focus is inside it).
 *
 * @useWhen a key does something no command lists: moving within a view, opening a local panel
 * @neverWhen the key runs an action a reader should find in the palette (use `defineCommands`)
 * @instead defineCommands
 *
 * @example
 * useHotkey('D', () => setOpen(true), { target: ref })
 *
 * @example
 * // Rests behind an open dialog or menu, and does not repeat while the key is held
 * useHotkey('E', archive, { restUnderLayers: true })
 *
 * @example
 * // Listed in the keyboard-shortcut list under "Chart"
 * useHotkey('[', narrow, { meta: { name: 'Narrow the window', group: 'Chart' } })
 *
 * @example
 * // Arrow keys of a viewer dialog: the popup ref is the target
 * useHotkey('ArrowRight', next, { target: popupRef, enabled: open })
 */
export const useHotkey = ((hotkey: unknown, callback: AppCallback, options?: AppOptions): void => {
  const { restUnderLayers, ...engineOptions } = options ?? {}
  // The engine prevents and stops a chord before the callback, so a resting key needs both done here.
  // It still counts a prevention made in the callback as its own, so its other bindings fire as before.
  // A sequence keeps the engine's: it also prevents the steps before the last one.
  const chord = !Array.isArray(hotkey)
  engineUseHotkey(
    hotkey as never,
    ((event: KeyboardEvent, context: unknown): void => {
      if (restUnderLayers && (event.repeat || restsUnderLayer(options?.target))) return
      if (restsUnderQuestion(event, options?.target)) return
      if (chord && (options?.preventDefault ?? true)) event.preventDefault()
      if (chord && (options?.stopPropagation ?? true)) event.stopPropagation()
      callback(event, context)
    }) as never,
    {
      ...engineOptions,
      ...(chord && { preventDefault: false, stopPropagation: false }),
      conflictBehavior: options?.conflictBehavior ?? 'allow',
    } as never,
  )
}) as UseBasaltHotkey

/** The engine's hook, its two call forms widened by basalt's one option. */
type UseBasaltHotkey = {
  <T extends AppHotkey>(
    hotkey: T | null | undefined,
    callback: HotkeyCallback,
    options?: UseAppHotkeyOptions<T> & { restUnderLayers?: boolean | undefined },
  ): void
  <const T extends RegisterableHotkey>(
    hotkey: T | null | undefined,
    callback: HotkeyCallback<HotkeyCallbackContextFor<T>>,
    options?: UseHotkeyOptionsFor<T> & { restUnderLayers?: boolean | undefined },
  ): void
}

type AppCallback = (event: KeyboardEvent, context: unknown) => void

type AppOptions = {
  target?: EventTarget | { readonly current: EventTarget | null } | null | undefined
  preventDefault?: boolean | undefined
  stopPropagation?: boolean | undefined
  conflictBehavior?: 'warn' | 'error' | 'replace' | 'allow' | undefined
  restUnderLayers?: boolean | undefined
}

/** The open `AlertDialog`, which asks for an answer: the keys of the page under it wait. */
function openQuestion(): Element | null {
  return document.querySelector('[role="alertdialog"][data-open]')
}

/** The keys that move a reader: they rest under a question with the ones that type. */
const MOVE_KEY = /^(?:Arrow(?:Up|Down|Left|Right)|Home|End)$/

/** Whether an app key that types or moves waits for an open question it is not bound inside. */
function restsUnderQuestion(event: KeyboardEvent, target: AppOptions['target']): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  if (event.key.length !== 1 && !MOVE_KEY.test(event.key)) return false
  const modal = openQuestion()
  return modal !== null && !holds(modal, target)
}

/** Whether `layer` holds the element a key is bound on; a key with no `target` is held by none. */
function holds(layer: Element, target: AppOptions['target']): boolean {
  const node = target && 'current' in target ? target.current : target
  return node instanceof Node && layer.contains(node)
}

/** The open layers over a page, as `restUnderLayers` reads them. */
const OPEN_LAYER = [
  '[data-open]:is([role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"])',
  // A searchable list: the open popup is presentational and the listbox sits inside it.
  '[popover][data-open]:has([role="listbox"])',
  // basalt's native menus (a card's "...", a context menu, a filter menu); the info hint is a tooltip.
  '[popover="auto"]:popover-open:not([data-info-panel])',
  // A `showModal()` dialog (an expanded chart, the site search); `<dialog open>` is a panel.
  'dialog:modal',
].join(', ')

/** Whether a key with `restUnderLayers` waits: a layer is open that it is not bound inside. */
function restsUnderLayer(target: AppOptions['target']): boolean {
  return [...document.querySelectorAll(OPEN_LAYER)].some((layer) => !holds(layer, target))
}

/** A key of the app's own as the shortcut list takes it. */
export type AppShortcut = Pick<PaletteItem, 'id' | 'label' | 'group' | 'steps'>

type EngineChord =
  ReturnType<typeof getHotkeyManager>['registrations']['state'] extends Map<string, infer R>
    ? R extends { parsedChord: infer C }
      ? C
      : never
    : never

/** The engine's parsed chord as basalt draws one; a physical code (`KeyS`) reads as its letter. */
function toChord(parsed: EngineChord): Chord {
  const key = (parsed.key ?? parsed.code.replace(/^(Key|Digit)/, '')).toLowerCase()
  const { ctrl, meta, alt, shift } = parsed
  return { mod: false, ctrl, meta, alt, shift, key: key === 'space' ? ' ' : key }
}

/**
 * The registrations that carry `meta.name`, read at the moment of the call: the app's own
 * `useHotkey` keys. basalt's command bindings carry none. A disabled one is left out, and one on an
 * element unless focus is inside it. The same key and name registered twice is one row.
 */
export function appShortcuts(): AppShortcut[] {
  const rows = new Map<string, AppShortcut>()
  for (const registration of getHotkeyManager().registrations.state.values()) {
    const { meta, enabled } = registration.options
    if (meta?.name === undefined || enabled === false) continue
    const { target } = registration
    const everywhere =
      target === document ||
      target === window ||
      target === document.body ||
      target === document.documentElement
    if (!everywhere && !(target as Node).contains(document.activeElement)) continue
    const parsed =
      registration.kind === 'chord' ? [registration.parsedChord] : registration.parsedSequence
    const steps = parsed.map(toChord)
    const id = `key:${meta.group ?? ''}:${sequenceId(steps)}:${meta.name}`
    rows.set(id, {
      id,
      label: meta.name,
      steps,
      ...(meta.group !== undefined && { group: meta.group }),
    })
  }
  return [...rows.values()]
}

/** How long a sequence waits for its next step. */
const SEQUENCE_MS = 1000

/** The hotkey scope an open palette owns: while it is active no other registration fires. */
const PALETTE_SCOPE = 'basalt.palette'

/** What a binding needs of a command: its steps, where it fires and what it runs. */
export type Bindable = {
  readonly steps: readonly Chord[]
  readonly area?: string | undefined
  readonly reach?: 'focus' | 'page' | undefined
  readonly repeat?: boolean | undefined
  readonly enabled?: (() => boolean) | undefined
  /** An action on the record the reader is on (a table's row): it beats an area or a global command. */
  readonly bound?: boolean | undefined
  readonly run: () => unknown
}

/** The controls a reader types in: a command that reaches its page leaves them every chord. */
const TEXT_FIELD = [
  'input:not([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [type="image"])',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="textbox"]',
  '[role="searchbox"]',
].join(', ')

function inTextField(): boolean {
  return document.activeElement?.matches(TEXT_FIELD) === true
}

/**
 * Whether a letter or digit was pressed on a listbox that says it has no type-ahead
 * (`data-typeahead="off"`). The engine takes every listbox to have one and skips the key there.
 */
function onSilentList(event: KeyboardEvent): boolean {
  if (!/^\p{L}$/u.test(event.key) && !/^(?:Digit|Numpad)\d$/.test(event.code)) return false
  const list = document.activeElement?.closest('[role="listbox"][data-typeahead="off"]')
  return Boolean(list) && !inTextField()
}

/** One way the engine hears a chord or a sequence, and the events that way answers for. */
type Heard = {
  readonly steps: readonly unknown[]
  readonly answers: (event: KeyboardEvent) => boolean
}

/**
 * The spellings of a chord's steps: as typed, but a digit by its key's position (the digit row or
 * the number pad). An event with no `code` has no position and is read as typed.
 */
function spellings(steps: readonly Chord[]): Heard[] {
  const typed = steps.map(chordHotkey)
  const positions = steps.map(positionHotkeys)
  if (positions.every((at) => at === undefined)) return [{ steps: typed, answers: () => true }]
  const placed = positions.reduce<unknown[][]>(
    (done, at, i) => done.flatMap((head) => (at ?? [typed[i]]).map((step) => [...head, step])),
    [[]],
  )
  return [
    ...placed.map((spelt): Heard => ({
      steps: spelt,
      // With NumLock off the number pad types `End` or an arrow, which is no digit.
      answers: (event) => !/Numpad\d/.test(event.code) || /^\d$/.test(event.key),
    })),
    { steps: typed, answers: (event) => event.code === '' },
  ]
}

/**
 * The commands of a group that may run now. An open `AlertDialog` asks for an answer, so the page under
 * it waits: only a command whose `[data-area]` holds focus inside that dialog runs. Focus on its
 * buttons, or dropped to the body by a press on its backdrop, runs none.
 */
export function runnable<T extends Bindable>(group: readonly T[]): T[] {
  const enabled = (item: T): boolean => item.enabled?.() !== false
  const modal = openQuestion()
  if (modal === null) {
    const scope = currentArea()
    // Focus itself, not `currentArea`'s fallback: a page command on the body is one that reaches.
    const focused = document.activeElement?.closest('[data-area]')?.getAttribute('data-area')
    const reaches = !restsUnderLayer(undefined) && !inTextField()
    return group.filter((item) => {
      if (item.area === undefined) return enabled(item)
      const here =
        item.reach === 'page'
          ? item.area === focused || (reaches && pageOnScreen(item.area))
          : item.area === scope
      return here && enabled(item)
    })
  }
  const area = document.activeElement?.closest('[data-area]')
  if (!area || !modal.contains(area)) return []
  const name = area.getAttribute('data-area')
  return group.filter((item) => item.area === name && enabled(item))
}

/**
 * Binds every item that has a chord. A command fires when `enabled()` holds (read at the key press)
 * and focus is inside its `area` (or it has none); under an open `AlertDialog` only a command whose
 * area holds focus inside that dialog fires. On one chord an action bound to the reader's
 * record beats a command of the focused area, then one that reaches its page, then a global one,
 * whichever was declared first. A chord with no command modifier never fires in a text field or on a
 * control that uses the key itself (a listbox with `data-typeahead="off"` uses no letter or digit).
 * A held key runs only a command with `repeat`.
 */
export function useChordBindings<T extends Bindable>(items: readonly T[]): void {
  const groups = useMemo(() => {
    const byChord = new Map<string, T[]>()
    for (const item of items) {
      if (item.steps.length === 0) continue
      const id = sequenceId(item.steps)
      byChord.set(id, [...(byChord.get(id) ?? []), item])
    }
    return [...byChord.values()]
  }, [items])

  const definitions = groups.flatMap((group): UseHotkeyDefinition[] => {
    const steps = (group[0] as T).steps
    const first = steps[0] as Chord
    const repeats = group.some((item) => item.repeat === true)
    const run = (event: KeyboardEvent): void => {
      const hits = runnable(group)
      const scope = currentArea()
      const hit =
        hits.find((item) => item.bound === true) ??
        hits.find((item) => item.area !== undefined && item.area === scope) ??
        hits.find((item) => item.area !== undefined) ??
        hits[0]
      if (hit === undefined || (event.repeat && hit.repeat !== true)) return
      event.preventDefault()
      void hit.run()
    }
    // A letter or digit also gets a way past a listbox that has no type-ahead.
    const passes = yieldsToControls(first) && /^[\p{L}\p{N}]$/u.test(first.key)
    return spellings(steps).flatMap(({ steps: spelt, answers }) =>
      (passes ? [false, true] : [false]).map((silent): UseHotkeyDefinition => {
        // Two shells in one document register the same chords: both fire, as they always did; only the warning goes.
        const common = {
          ignoreInputs: !silent && yieldsToControls(first),
          ignoreDefaultPrevented: true,
          stopPropagation: false,
          conflictBehavior: 'allow' as const,
        }
        const callback = (event: KeyboardEvent): void => {
          if (answers(event) && (!silent || onSilentList(event))) run(event)
        }
        if (spelt.length === 1) {
          return {
            hotkey: spelt[0],
            callback,
            // The callback prevents the default only for a command that fires here.
            options: { ...common, preventDefault: false, requireReset: !repeats },
          } as UseHotkeyDefinition
        }
        return {
          hotkey: spelt,
          callback,
          // The silent way hears every key, a text field's too, so it may not take a first step's default.
          options: { ...common, timeout: SEQUENCE_MS, ...(silent && { preventDefault: false }) },
        } as UseHotkeyDefinition
      }),
    )
  })

  useHotkeys(definitions)
}

/**
 * The keyboard while the palette is open. An exclusive hotkey scope suspends every other
 * registration: the app's commands and its own `useHotkey` keys alike. Escape closes the palette
 * from a window capture listener, so a dialog the palette was opened over never sees the key and
 * stays open; `toggle` (the palette's own chord) closes it too.
 */
export function usePaletteKeys(options: {
  open: boolean
  close: () => void
  toggle: readonly Chord[]
}): void {
  const { open, close, toggle } = options
  useEffect(() => {
    if (!open) return undefined
    return getHotkeyManager().activateScope(PALETTE_SCOPE, { exclusive: true })
  }, [open])

  const target = typeof window === 'undefined' ? undefined : window
  useHotkeys([
    {
      hotkey: 'Escape',
      callback: (event: KeyboardEvent) => {
        // A row's menu is the layer above: its Escape is its own.
        const { target: at } = event
        if (at instanceof Element && at.closest('[data-slot="menu-content"]') !== null) return
        event.stopImmediatePropagation()
        event.preventDefault()
        close()
      },
      options: {
        scope: PALETTE_SCOPE,
        target,
        capture: true,
        enabled: open,
        ignoreInputs: false,
        preventDefault: false,
        stopPropagation: false,
        conflictBehavior: 'allow' as const,
      },
    } as UseHotkeyDefinition,
    ...toggle.slice(0, 1).map(
      (step): UseHotkeyDefinition =>
        ({
          hotkey: chordHotkey(step),
          callback: (event: KeyboardEvent) => {
            event.preventDefault()
            close()
          },
          options: {
            scope: PALETTE_SCOPE,
            enabled: open,
            ignoreInputs: false,
            requireReset: true,
            conflictBehavior: 'allow' as const,
          },
        }) as UseHotkeyDefinition,
    ),
  ])
}
