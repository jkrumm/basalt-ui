---
name: defineControlKind
use when: 'a control no built-in form draws recurs in filter slots, a page bar or a card head (a swatch, a rating)'
never when: 'a built-in form draws it (`as: ''segmented''`, `''search''`, `''date-stepper''`), or it is used once (`filterSlot.custom`)'
subpath: basalt-ui/controls
peers: ['@base-ui/react', react-day-picker]
slots: []
---

# defineControlKind

Declares a control kind once: `render` draws the input from the home's binding and context (label,
size, width, options, clear). Pass the result as `as` in a spec of a handle of value `T`.

## Signature

```ts
defineControlKind<T>(kind: { id: string; render(binding: ControlBinding<T>, context: ControlKindContext<T>): ReactNode; }): ControlKind<T>
  id: string  // A stable name for the kind: the `data-kind` it draws with and the id `lint --stats` lists
  render: (binding: ControlBinding<T>, context: ControlKindContext<T>) => ReactNode
```

`ControlBinding`, `ControlKind`, `ControlKindContext` import from `basalt-ui/controls`: `import type { ControlBinding, ControlKind, ControlKindContext } from 'basalt-ui/controls'`.

## Example

```tsx
export const swatch = defineControlKind<string>({ id: 'swatch', render: (bind, { label, options }) => <SwatchPicker {...bind} aria-label={label} options={options} /> })
filterSlot([spec(store.widget.chart.color, 'Color', { as: swatch })])
```
