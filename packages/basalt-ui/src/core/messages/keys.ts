import type { BasaltMessages } from './index'

/**
 * The names of the keys a chord and a key cap show: `ChordKeys`, `Kbd` and the native-menu help.
 * `chordKeys()` in `core/chord-keys` takes these names; the `KeyboardEvent.key` values it compares
 * against are not text and stay English.
 */
export type KeysMessages = Record<
  'keys.ctrl' | 'keys.alt' | 'keys.shift' | 'keys.win' | 'keys.space' | 'keys.esc' | 'keys.then',
  string
>

export const keys = {
  'keys.ctrl': 'Ctrl',
  'keys.alt': 'Alt',
  'keys.shift': 'Shift',
  'keys.win': 'Win',
  'keys.space': 'Space',
  'keys.esc': 'Esc',
  'keys.then': 'then',
} satisfies Partial<BasaltMessages>
