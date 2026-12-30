---
name: undoCommands
use when: 'the app calls `notify` with `undo` and the reader should reverse it from the keyboard or the palette'
never when: 'a screen keeps undo steps of its own: hold the history there (`notify.holdHistory`)'
instead: [notify, defineCommands]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# undoCommands

`edit.undo` (`Mod+Z`) and `edit.redo` (`Mod+Shift+Z`) for every `notify` with `undo`.

## Signature

```ts
undoCommands: { edit.undo: { label, chord, enabled, run }, edit.redo: { label, chord, enabled, run } }
```

## Example

```tsx
defineCommands({ ...undoCommands, ...myCommands })
```
