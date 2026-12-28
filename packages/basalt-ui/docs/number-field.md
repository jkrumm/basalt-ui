---
name: NumberField
use when: 'a number the user types or steps (a quantity, a price) with a min, a max and locale formatting'
never when: 'the value is a range on a scale (use Slider), or free text that happens to contain digits (use Input)'
instead: [Slider, Input]
subpath: basalt-ui/ui/number-field
peers: []
slots: [number-input]
---

# NumberField

A number input on UI SDK with decrement and increment buttons; arrow keys step it, Shift steps
by `largeStep`. The text is formatted and parsed in `locale` (`1.234,5` in `de-DE`). A typed value
stays as typed unless `snapOnStep`. Works with no provider and joins a `Field` when wrapped in one.

## Props

### `NumberField`

```ts
NumberField({ size, locale: ownLocale, className, value, defaultValue, onValueChange, onValueCommitted, allowWheelScrub, inputRef, snapOnStep, format, name, disabled, id, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy, placeholder, ...props }: NumberFieldProps): ReactElement
  size?: "sm" | "md" | null
  locale?: string  // BCP 47 tag for the digits and separators
  snapOnStep?: boolean  // Rounds a typed value to the `step` grid when it is committed
  onValueCommitted?: ((value: number | null, details: CommitDetails<NumberInputValueChangeReason>) => void)  // Fires once an interaction that changed the value ends: for saving
  allowWheelScrub?: boolean  // Lets the mouse wheel step the value while the input has focus
  inputRef?: Ref<HTMLInputElement>  // The text input
  aria-label?: string
  aria-labelledby?: string
  aria-describedby?: string
  placeholder?: string
  className?: string  // Layout only (`w-40`, `max-w-xs`)
```

## `numberFieldVariants`

Part `number-field`.

- `size`: `md`, `sm` (default `md`)

## Slots

- `number-input`, `data-name="number-field"`
