/**
 * Undo and Redo over `notify`'s history, opt-in: spread them into `defineCommands`. Not built-ins, so
 * an app's own `edit.undo` or `Mod+Z` keeps working.
 */
import { isTextField } from '../../core/keyboard'
import { notify } from '../../core/notify'
import { UNDO_LABELS } from './define-commands'
import type { CommandMap } from './define-commands'

/** A text field keeps the browser's own undo: a command that does not run leaves the key alone. */
const outsideField = (): boolean => !isTextField(document.activeElement)

/**
 * `edit.undo` (`Mod+Z`) and `edit.redo` (`Mod+Shift+Z`) for every `notify` with `undo`.
 *
 * @useWhen the app calls `notify` with `undo` and the reader should reverse it from the keyboard or the palette
 * @neverWhen a screen keeps undo steps of its own: hold the history there (`notify.holdHistory`)
 * @instead notify, defineCommands
 *
 * @example
 * defineCommands({ ...undoCommands, ...myCommands })
 */
export const undoCommands = {
  'edit.undo': {
    label: UNDO_LABELS['edit.undo'],
    chord: 'Mod+Z',
    enabled: () => notify.canUndo() && outsideField(),
    run: () => void notify.undoLast(),
  },
  'edit.redo': {
    label: UNDO_LABELS['edit.redo'],
    chord: 'Mod+Shift+Z',
    enabled: () => notify.canRedo() && outsideField(),
    run: () => void notify.redo(),
  },
} satisfies CommandMap
