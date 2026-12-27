---
name: defineControlKind
use when: 'a control no built-in form draws recurs in filter slots, a page bar or a card head (a swatch, a rating), or one sits in a filter list beside other specs'
never when: 'a built-in form draws it (`as: ''segmented''`, `''search''`, `''date-stepper''`)'
instead: [filter, filters]
subpath: basalt-ui/controls
peers: []
slots: []
---

# defineControlKind

Declares a control kind once: `render` draws the input from the home's binding and context (label,
size, width, options, clear). Pass the result as `as` in a spec of a handle of value `T`.

## Signature

```ts
defineControlKind<T>(kind: { id: string; render(binding: ControlBinding<T>, context: ControlKindContext<T>): ReactNode; valueText?(value: T, context: Pick<ControlKindContext<T>, "label" | "options">): string; }): ControlKind<T>
  id: string  // A stable name for the kind: the `data-kind` it draws with
  render: (binding: ControlBinding<T>, context: ControlKindContext<T>) => ReactNode
  valueText?: (value: T, context: Pick<ControlKindContext<T>, "label" | "options">) => string  // The text a pill prints beside the label (`Member: Ada`), and the override cue names: give one when the value is not one of the spec's `options`
```

`ControlBinding`, `ControlKind`, `ControlKindContext` import from `basalt-ui/controls`: `import type { ControlBinding, ControlKind, ControlKindContext } from 'basalt-ui/controls'`.

## Example

```tsx
export const swatch = defineControlKind<string>({ id: 'swatch', render: (bind, { label, options }) => <SwatchPicker {...bind} aria-label={label} options={options} /> })
filters([filter(store.widget.chart.color, 'Color', { as: swatch })])
```
