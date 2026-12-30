---
name: useRailView
use when: 'one screen needs another rail state than the reader''s own, such as a full-width editor'
never when: 'the reader should keep the choice on every screen (the shell''s own toggle already does)'
instead: [AppShell]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# useRailView

Gives a view its own rail state: while the component is mounted, the rail is `initial` until the
reader toggles it, and the toggle and Mod+B write this view's state, stored under
`basalt:<storageKey>-view-<id>`. Unmounting returns the reader's own state, which the view never
writes. No effect on a compact screen, with `railOpens="over"` or outside `AppShell`.

## Signature

```ts
useRailView({ id, initial }: RailView): void
  id: string  // Names the stored state: the same id is the same view
  initial: "expanded" | "collapsed"  // The rail's state in this view until the reader toggles it
```

## Example

```tsx
useRailView({ id: 'editor', initial: 'collapsed' })
```
