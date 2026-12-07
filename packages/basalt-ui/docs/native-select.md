---
name: NativeSelect
use when: 'a row-level choice, or the OS picker beats a popup on a phone'
never when: 'options need their own layout (Select)'
instead: [Select, Combobox]
subpath: basalt-ui/ui/native-select
peers: []
slots: [native-select]
---

# NativeSelect

The platform `<select>` with the design's box and chevron: appearance stripped, height from
`size`, focus ring, the field's text size on every pointer. Use it for a row-level choice or where the OS
picker is the better phone UI. Name it with a wrapping `<label>` or `aria-label`.

## Props

### `NativeSelect`

```ts
NativeSelect({ size, className, options, onValueChange, onChange, children, ...props }: NativeSelectProps): ReactElement
  size?: "sm" | "md" | null
  className?: string  // Layout only (`w-full`, `w-40`, `flex-1`)
  options?: readonly ListOption<string>[]  // The choices; omit it to write `<option>` children
  onValueChange?: (value: string) => void  // Fires with the picked value, so a form field's value writer takes it
```

## `nativeSelectVariants`

Part `native-select`.

- `size`: `md`, `sm` (default `md`)

## Slots

- `native-select`
