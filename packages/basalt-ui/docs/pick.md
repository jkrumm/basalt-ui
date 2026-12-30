---
name: pick
use when: 'a grid selects photos by click, Ctrl or Cmd click and Shift click.'
never when: 'rows of a table are selected (`useDataTable` holds that).'
instead: [useDataTable]
subpath: basalt-ui/photos
peers: []
slots: []
---

# pick

The selection after a click on `id`. Plain selects it alone; `toggle` adds or removes it; `range`
selects from the anchor to it in `order` and keeps the anchor, added to the selection with `toggle`.
Without an anchor in `order`, a range is a plain click.

## Signature

```ts
pick(selection: PhotoSelection, order: readonly string[], id: string, modifiers: { readonly range: boolean; readonly toggle: boolean; }): PhotoSelection
  ids: ReadonlySet<string>
  anchor: string | null
```

`PhotoSelection` import from `basalt-ui/photos`: `import type { PhotoSelection } from 'basalt-ui/photos'`.

## Example

```tsx
setSelection((s) => pick(s, order, id, { range: event.shiftKey, toggle: event.metaKey }))
```
