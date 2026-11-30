---
name: useHotkey
use when: 'a key does something no command lists: moving within a view, opening a local panel'
never when: 'the key runs an action a reader should find in the palette (use `defineCommands`)'
subpath: basalt-ui/shell
peers: ['@atlaskit/pragmatic-drag-and-drop', '@base-ui/react', '@tanstack/react-hotkeys', '@tanstack/react-router']
slots: []
---

# useHotkey

A key of the app's own that is no command: `useHotkey(key, handler, options)`, the engine's hook.
An app with the shell imports it from `basalt-ui/shell`, never from the engine
(`basalt/import-boundary` at `app`), so the app and the palette share one key manager and an open
palette suspends the app's keys. A key that runs an action is a `defineCommands` entry instead.

## Signature

```ts
useHotkey<T extends AppHotkey>(hotkey: T | null | undefined, callback: HotkeyCallback, options?: UseAppHotkeyOptions<T>): void
```

## Example

```tsx
useHotkey('D', () => setOpen(true), { target: ref })
```
