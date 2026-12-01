---
name: controlProperty
use when: 'a record''s property is edited by the app''s own control (a swatch, a rating) that a filter slot also draws'
never when: 'a text, number, select, date or person row fits: use that `kind`'
instead: [PropertyList]
subpath: basalt-ui/page
peers: []
slots: []
---

# controlProperty

A property row edited by a kind the app declared (`defineControlKind`): the kind draws from the
row's binding and a pick commits through `onCommit`. A kind of another value type does not compile.

## Signature

```ts
controlProperty<T>(row: { id: string; label: string; control: ControlKind<T>; value: T; display: ReactNode; onCommit(next: T): Saved; }): ControlProperty
  id: string
  label: string
  control: ControlKind<T>
  value: T
  display: ReactNode  // The value as the row prints it at rest
  onCommit: (next: T) => Saved
```

`ControlKind` import from `basalt-ui/controls`: `import type { ControlKind } from 'basalt-ui/controls'`.

`ControlProperty` import from `basalt-ui/page`: `import type { ControlProperty } from 'basalt-ui/page'`.

## Example

```tsx
controlProperty({ id: 'color', label: 'Color', control: swatch, value: part.color, display: part.color, onCommit: save })
```
