/**
 * The chord grammar: one pure parser, one canonical form for the duplicate check, the display keys
 * and the spelling the hotkey library takes. Key events are not matched here: the shell's
 * `bindings.ts` hands every chord to `@tanstack/react-hotkeys` and nothing else binds keys. It
 * lives in core because a menu in a table or a card prints an action's chord, and those subpaths
 * never load the hotkey library (an optional peer only the shell needs).
 *
 * A chord is `Mod+Shift+P`: modifiers `Mod` (the platform's command key), `Ctrl`, `Meta`, `Alt` and
 * `Shift` in any order, then one key. Named keys are `Enter`, `Space`, `Escape`, `Tab`, the arrows,
 * `Backspace`, `Delete`, `Home`, `End`, `PageUp`, `PageDown` and `F1`..`F12`. A sequence is chords
 * separated by a space, pressed one after the other: `g n`, `Mod+K Mod+S`.
 */

/** The chords the shell reserves, as written; a literal one is a type error in `defineCommands` and `c.actions`. */
export type ReservedChord = 'Mod+K' | 'Mod+B' | '?' | `Mod+${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`

type RefuseReserved<C> = C extends { chord: infer S extends string }
  ? string extends S
    ? C
    : S extends ReservedChord
      ? Omit<C, 'chord'> & { chord: S & { refused: `${S} is reserved by the shell` } }
      : C
  : C

type LiteralChordOf<C> = C extends { chord: infer S extends string }
  ? string extends S
    ? never
    : S
  : never

/** The other index of `A` whose literal chord equals `I`'s, or `never`. */
type ClashIn<A extends readonly unknown[], I extends keyof A> = {
  [J in Exclude<keyof A, I | keyof unknown[]>]: [LiteralChordOf<A[J]>] extends [never]
    ? never
    : LiteralChordOf<A[J]> extends LiteralChordOf<A[I]>
      ? J
      : never
}[Exclude<keyof A, I | keyof unknown[]>]

type RefuseClash<A extends readonly unknown[], I extends keyof A> = [ClashIn<A, I>] extends [never]
  ? RefuseReserved<A[I]>
  : Omit<A[I], 'chord'> & {
      chord: LiteralChordOf<A[I]> & {
        refused: `${LiteralChordOf<A[I]>} is taken by another action of this list`
      }
    }

/**
 * A list of actions with every written chord the shell reserves, and every chord two actions of the
 * list share, refused by the type: the chord's own literal with the reason beside it. Another
 * spelling (`mod+k`, `Shift+Mod+E` against `Mod+Shift+E`) passes; the shell then binds the first.
 */
export type CheckedChords<A extends readonly unknown[]> = { [I in keyof A]: RefuseClash<A, I> }

export type Chord = {
  readonly mod: boolean
  readonly ctrl: boolean
  readonly meta: boolean
  readonly alt: boolean
  readonly shift: boolean
  /** The key, lower-cased: `k`, `1`, `enter`, `arrowup`. */
  readonly key: string
}

const KEY_ALIASES: Readonly<Record<string, string>> = { esc: 'escape', space: ' ' }

/** Parses a chord string; throws on an empty chord, an unknown shape or a missing key. */
export function parseChord(source: string): Chord {
  const tokens = source.split('+').map((token) => token.trim())
  const flags = { mod: false, ctrl: false, meta: false, alt: false, shift: false }
  let key: string | undefined
  for (const token of tokens) {
    const lower = token.toLowerCase()
    if (lower === '') throw new Error(`[basalt] chord "${source}" has an empty part`)
    if (Object.hasOwn(flags, lower)) {
      flags[lower as keyof typeof flags] = true
      continue
    }
    if (key !== undefined) throw new Error(`[basalt] chord "${source}" names two keys`)
    key = KEY_ALIASES[lower] ?? lower
  }
  if (key === undefined) throw new Error(`[basalt] chord "${source}" names no key`)
  return { ...flags, key }
}

/** Parses a chord or a sequence of chords (`g n`) into its steps; throws like `parseChord`. */
export function parseChordSequence(source: string): Chord[] {
  return source
    .replace(/\s*\+\s*/g, '+')
    .trim()
    .split(/\s+/)
    .map(parseChord)
}

/** The canonical text of a chord: two spellings of one chord compare equal. */
export function chordId(chord: Chord): string {
  const parts = [
    chord.mod && 'mod',
    chord.ctrl && 'ctrl',
    chord.meta && 'meta',
    chord.alt && 'alt',
    chord.shift && 'shift',
    chord.key,
  ]
  return parts.filter((part) => part !== false).join('+')
}

/** The canonical text of a sequence: two spellings of one sequence compare equal. */
export function sequenceId(steps: readonly Chord[]): string {
  return steps.map(chordId).join(' ')
}

/** The platform a chord is drawn for: Apple's symbols, or the text labels of Windows and Linux. */
export type KeyPlatform = 'apple' | 'other'

const APPLE_KEYS: Readonly<Record<string, string>> = {
  ' ': 'Space',
  escape: 'Esc',
  enter: '↩',
  tab: '⇥',
  backspace: '⌫',
  delete: '⌦',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
}

const OTHER_KEYS: Readonly<Record<string, string>> = {
  ' ': 'Space',
  escape: 'Esc',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
}

/**
 * The keys of a chord for display, one entry per `Kbd`, in the platform's order: `⌃ ⌥ ⇧ ⌘` and
 * symbols on Apple (`Mod` and `Meta` are `⌘`), `Ctrl Alt Shift Win` as words elsewhere (`Mod` is
 * `Ctrl`, `Meta` is `Win`).
 */
export function chordKeys(chord: Chord, platform: KeyPlatform): string[] {
  const apple = platform === 'apple'
  const ctrl = chord.ctrl || (chord.mod && !apple)
  const command = chord.meta || (chord.mod && apple)
  const keys: string[] = []
  if (ctrl) keys.push(apple ? '⌃' : 'Ctrl')
  if (chord.alt) keys.push(apple ? '⌥' : 'Alt')
  if (chord.shift) keys.push(apple ? '⇧' : 'Shift')
  if (command) keys.push(apple ? '⌘' : 'Win')
  const named = (apple ? APPLE_KEYS : OTHER_KEYS)[chord.key]
  keys.push(named ?? chord.key.charAt(0).toUpperCase() + chord.key.slice(1))
  return keys
}

/** Whether this is an Apple platform; the server says no, so a server render never guesses. */
export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform = (navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform
  return /mac|iphone|ipad/i.test(platform ?? navigator.userAgent)
}

const HOTKEY_NAMES: Readonly<Record<string, string>> = {
  ' ': 'Space',
  escape: 'Escape',
  enter: 'Enter',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
}

/** The chord as the hotkey library spells it: `Mod+Shift+P`, `Escape`, `F5`, `?`. */
export function chordHotkey(chord: Chord): string {
  const named = HOTKEY_NAMES[chord.key]
  const key =
    named ??
    (/^f\d{1,2}$/.test(chord.key) || chord.key.length === 1 ? chord.key.toUpperCase() : chord.key)
  const parts = [
    chord.mod && 'Mod',
    chord.ctrl && 'Control',
    chord.meta && 'Meta',
    chord.alt && 'Alt',
    chord.shift && 'Shift',
    key,
  ]
  return parts.filter((part) => part !== false).join('+')
}

/**
 * Whether a chord leaves a focused control its own keys: a chord with no `Mod`, `Ctrl`, `Meta` or
 * `Alt` is a key the control may want (typing, Enter on a button), so the hotkey library's
 * `ignoreInputs` skips it there. A chord with one fires everywhere.
 */
export function yieldsToControls(chord: Chord): boolean {
  return !(chord.mod || chord.ctrl || chord.meta || chord.alt)
}
