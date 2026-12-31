import { describe, expect, test } from 'bun:test'

const KEY_NAMES = {
  ctrl: 'Ctrl',
  alt: 'Alt',
  shift: 'Shift',
  win: 'Win',
  space: 'Space',
  esc: 'Esc',
}
import {
  chordAria,
  chordHotkey,
  chordId,
  chordKeys,
  parseChord,
  parseChordSequence,
  sequenceId,
  yieldsToControls,
} from './chord'

describe('parseChord', () => {
  test('two spellings of one chord share a canonical id', () => {
    expect(chordId(parseChord('Shift+Mod+P'))).toBe(chordId(parseChord('mod+shift+p')))
    expect(chordId(parseChord('Esc'))).toBe(chordId(parseChord('Escape')))
  })

  test('the plus key is written as itself at the end, or Plus', () => {
    for (const source of ['Mod++', 'Mod + +', 'Mod+Plus']) {
      expect(chordId(parseChord(source))).toBe('mod++')
    }
    expect(parseChord('+').key).toBe('+')
    expect(chordHotkey(parseChord('Mod++'))).toBe('Mod++')
    expect(chordAria(parseChord('Mod++'))).toBe('Meta+Plus Control+Plus')
    expect(parseChordSequence('g +').map(chordId)).toEqual(['g', '+'])
    expect(() => parseChord('Mod+')).toThrow('empty part')
  })

  test('rejects an empty part, two keys and no key', () => {
    expect(() => parseChord('Mod++K')).toThrow('empty part')
    expect(() => parseChord('Mod+K+J')).toThrow('two keys')
    expect(() => parseChord('Mod+Shift')).toThrow('no key')
  })

  test('a sequence is chords split on a space; spaces around a plus stay inside a chord', () => {
    expect(parseChordSequence('g n').map(chordId)).toEqual(['g', 'n'])
    expect(parseChordSequence('Mod + K  Mod+S').map(chordId)).toEqual(['mod+k', 'mod+s'])
    expect(parseChordSequence('Mod+K').map(chordId)).toEqual(['mod+k'])
    expect(sequenceId(parseChordSequence('G  N'))).toBe('g n')
    expect(() => parseChordSequence('')).toThrow('empty part')
  })

  test('chordKeys draws Apple symbols in the Control, Option, Shift, Command order', () => {
    expect(chordKeys(parseChord('Mod+Shift+p'), 'apple', KEY_NAMES)).toEqual(['⇧', '⌘', 'P'])
    expect(chordKeys(parseChord('Shift+Alt+Ctrl+Mod+k'), 'apple', KEY_NAMES)).toEqual([
      '⌃',
      '⌥',
      '⇧',
      '⌘',
      'K',
    ])
    expect(chordKeys(parseChord('Mod+Enter'), 'apple', KEY_NAMES)).toEqual(['⌘', '↩'])
  })

  test('chordKeys draws words elsewhere: Mod is Ctrl, Meta is Win', () => {
    expect(chordKeys(parseChord('Mod+Shift+p'), 'other', KEY_NAMES)).toEqual(['Ctrl', 'Shift', 'P'])
    expect(chordKeys(parseChord('Mod+Ctrl+x'), 'other', KEY_NAMES)).toEqual(['Ctrl', 'X'])
    expect(chordKeys(parseChord('Meta+Alt+Escape'), 'other', KEY_NAMES)).toEqual([
      'Alt',
      'Win',
      'Esc',
    ])
  })
})

describe('chordAria', () => {
  test('spells a chord as aria-keyshortcuts does, Mod as both platform keys', () => {
    expect(chordAria(parseChord('shift+mod+u'))).toBe('Meta+Shift+U Control+Shift+U')
    expect(chordAria(parseChord('alt+enter'))).toBe('Alt+Enter')
    expect(chordAria(parseChord('ctrl+k'))).toBe('Control+K')
  })
})

describe('chordHotkey', () => {
  test('spells a chord the way the hotkey library takes it', () => {
    expect(chordHotkey(parseChord('shift+mod+p'))).toBe('Mod+Shift+P')
    expect(chordHotkey(parseChord('Esc'))).toBe('Escape')
    expect(chordHotkey(parseChord('space'))).toBe('Space')
    expect(chordHotkey(parseChord('ctrl+arrowup'))).toBe('Control+ArrowUp')
    expect(chordHotkey(parseChord('f5'))).toBe('F5')
    expect(chordHotkey(parseChord('?'))).toBe('?')
    expect(chordHotkey(parseChord('Mod+.'))).toBe('Mod+.')
  })
})

describe('yieldsToControls', () => {
  test('a bare key or a Shift chord leaves a focused control its keys', () => {
    expect(yieldsToControls(parseChord('j'))).toBe(true)
    expect(yieldsToControls(parseChord('Enter'))).toBe(true)
    expect(yieldsToControls(parseChord('Shift+J'))).toBe(true)
  })

  test('a chord with Mod, Ctrl, Meta or Alt fires everywhere', () => {
    for (const chord of ['Mod+K', 'Ctrl+K', 'Meta+K', 'Alt+K']) {
      expect(yieldsToControls(parseChord(chord))).toBe(false)
    }
  })
})
