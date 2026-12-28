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
A `Dialog` leaves the arrow, Home and End keys alone: a key with the popup as `target` gets
them, and a page key on `window` or `document` fires behind the open dialog, as a letter does, so
gate it with `enabled`. A `defineCommands` chord on one of those keys with no `area` fires there
too; give it an `area` or an `enabled`. A menu, and a dialog or popup inside a menu, toolbar or tab list, stops
them first: pass `capture: true` with the popup as `target` there.
While an `AlertDialog` (a `ConfirmDialog`) is open, a key that types a character (`5`, `Shift+K`,
`Space`, the last step of `G E`) and an arrow, Home or End key rest, unless the `target` is
inside that dialog. Enter, Escape and chords with `Mod`, `Ctrl`, `Meta` or `Alt` fire as before.
Opt in with `restUnderLayers: true` to make a page key rest while something is open over the page.
It does not run while any dialog, alert dialog, menu or listbox not containing `target` is open,
even one under a dialog that does. Without `target`, any open one blocks it. Held-key repeats never
run it.
A second shell in one document may bind the same key: `conflictBehavior` defaults to `'allow'` here
(as for the shell's own chords), so no "already registered" warning; pass `'warn'` to get it back.
A key with `meta: { name }` is listed under `?` beside the commands while it is mounted and enabled
(`meta.group` heads it, else General; a key on an element only while focus is inside it).

## Signature

```ts
useHotkey<T extends AppHotkey>(hotkey: T | null | undefined, callback: HotkeyCallback, options?: UseAppHotkeyOptions<T> & { restUnderLayers?: boolean | undefined; }): void
```

## Example

```tsx
useHotkey('D', () => setOpen(true), { target: ref })
```

## Example

```tsx
// Rests behind an open dialog or menu, and does not repeat while the key is held
useHotkey('E', archive, { restUnderLayers: true })
```

## Example

```tsx
// Listed in the keyboard-shortcut list under "Chart"
useHotkey('[', narrow, { meta: { name: 'Narrow the window', group: 'Chart' } })
```

## Example

```tsx
// Arrow keys of a viewer dialog: the popup ref is the target
useHotkey('ArrowRight', next, { target: popupRef, enabled: open })
```
