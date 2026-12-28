---
name: Switch
use when: 'a setting turns on or off and takes effect at once'
never when: 'the choice is submitted with a form (use Checkbox), or there are more than two states (use RadioGroup or Select)'
instead: [Checkbox, RadioGroup, Select]
subpath: basalt-ui/ui/switch
peers: []
slots: [switch]
---

# Switch

An on/off switch; Space toggles it. Works with no provider and joins a `Field` when wrapped in
one. Name it with a wrapping `<label>` or `aria-label`.

## Props

### `Switch`

```ts
Switch({ className, checked, defaultChecked, onCheckedChange, name, disabled, ...props }: SwitchProps): ReactElement
  className?: string  // Layout only (`mt-1`, `shrink-0`)
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: ((checked: boolean, details: SwitchChangeDetails) => void)
```

## `switchVariants`

Part `switch`.

No variant axes.

## Slots

- `switch`, `data-name="switch"`
