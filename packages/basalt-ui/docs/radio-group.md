---
name: RadioGroup
use when: 'one value of a few (up to about five) that the user should see all at once'
never when: 'more than about five options (use Select), several values at once (use Checkbox), or a view switch (use Segmented)'
instead: [Select, Checkbox, Segmented]
subpath: basalt-ui/ui/radio-group
peers: []
slots: [radio-group, radio]
---

# RadioGroup

A group of radios: one selected value, arrow keys move it in DOM order. Works with no provider
and joins a `Field` when wrapped in one. Name each radio with a wrapping
`<label>`, or give `options` and each row is labelled and described for you. `variant="card"` or
`"tile"` draws the options as selectable cards with a trailing value and a preview, and
`orientation="horizontal"` puts them side by side.

## Props

### `RadioGroup`

```ts
RadioGroup<Value = string>({ className, variant, orientation, options, children, value, defaultValue, onValueChange, name, disabled, ...props }: RadioGroupProps<Value>): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
  value?: Value | null  // The picked radio's `value`; `null` picks none
  defaultValue?: Value | null
  onValueChange?: ((value: Value, details: RadioGroupChangeDetails) => void)
  options?: readonly ChoiceOption<Value>[]  // The choices, each a row with its label and description
  variant?: ChoiceVariant  // `list` (default) is plain rows; `card` and `tile` draw each option as a `ChoiceCard`
  orientation?: ChoiceOrientation  // `horizontal` lays cards and tiles in one row of equal columns, two or three below `@wide`
```

### `Radio`

One option of a `RadioGroup`. Its selected dot is drawn by the part; children are not accepted.

```ts
Radio<Value = string>({ className, value, disabled, "aria-describedby": describedBy, ...props }: RadioProps<Value>): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-sm`, `mt-2`)
  value: Value
```

## `radioGroupVariants`

Part `radio-group`.

- `variant`: `list`, `card`, `tile` (default `list`)
- `orientation`: `vertical`, `horizontal` (default `vertical`)

## `radioVariants`

Part `radio`.

No variant axes.

## Slots

- `radio-group`, `data-name="radio-group"`
- `radio`, `data-name="radio"`
