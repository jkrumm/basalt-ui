---
name: useHotkey
use when: 'a key does something no command lists: moving within a view, opening a local panel'
never when: 'the key runs an action a reader should find in the palette (use `defineCommands`)'
instead: [defineCommands]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# useHotkey

A key of the app's own that is no command: `useHotkey(key, handler, options)`, the engine's hook.
An app with the shell imports it from `basalt-ui/shell`, never from the engine
(`basalt/import-boundary` at `app`), so the app and the palette share one key manager and an open
palette suspends the app's keys. A key that runs an action is a `defineCommands` entry instead.
Inside a `Dialog` or another popup, pass `capture: true` with the popup as `target`: the popup
stops the arrow, Home, End and Page keys before a default listener sees them.
While an `AlertDialog` (a `ConfirmDialog`) is open, a key that types a character (`5`, `Shift+K`,
`Space`, the last step of `G E`) rests, unless its `target` is inside that dialog. Enter, Escape, the
arrows and chords with `Mod`, `Ctrl`, `Meta` or `Alt` fire as before.
A second shell in one document may bind the same key: `conflictBehavior` defaults to `'allow'` here
(as for the shell's own chords), so no "already registered" warning; pass `'warn'` to get it back.
A key with `meta: { name }` is listed under `?` beside the commands while it is mounted and enabled
(`meta.group` heads it, else General; a key on an element only while focus is inside it).

## Signature

```ts
useHotkey<T extends AppHotkey>(hotkey: T | null | undefined, callback: HotkeyCallback, options?: UseAppHotkeyOptions<T>): void
```

## Example

```tsx
useHotkey('D', () => setOpen(true), { target: ref })
```

## Example

```tsx
// Listed in the keyboard-shortcut list under "Chart"
useHotkey('[', narrow, { meta: { name: 'Narrow the window', group: 'Chart' } })
```

## Example

```tsx
// Arrow keys in a dialog: the popup ref is the target, `capture` runs before the popup's handler
useHotkey('ArrowRight', next, { target: popupRef, capture: true, enabled: open })
```
