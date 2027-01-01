---
name: Slider
use when: 'a number or a low-high range is picked on a bounded scale and approximate is fine'
never when: 'the exact value matters (use NumberField) or the choices are a few named options (use Segmented or RadioGroup)'
instead: [NumberField, Segmented, RadioGroup]
subpath: basalt-ui/ui/slider
peers: []
slots: [slider]
---

# Slider

A slider with one thumb (`value` is a number) or two (`value` is `[low, high]`). The
value read out to assistive tech is formatted in the page locale (`useFormat`): `1,5` in `de-DE`.
`onValueChange` fires on every step while dragging, `onValueCommitted` once on release; use it
for a write that is expensive. Arrow keys step by `step`, Shift or Page keys by `largeStep`.
In a native form it submits under `name`, a range one entry per thumb.
On a scale with a neutral middle (exposure, contrast, balance), set `origin` to it.

## Props

### `Slider`

```ts
Slider<Value extends SliderValue = number>({ className, value, defaultValue, onValueChange, onValueCommitted, minStepsBetweenValues, format: formatOptions, thumbLabels, origin, showValue, name, disabled, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, ...props }: SliderProps<Value>): ReactElement
  value?: Value
  defaultValue?: Value
  onValueChange?: ((value: Reported<Value>, details: SliderChangeDetails) => void)
  onValueCommitted?: ((value: Reported<Value>, details: SliderCommitDetails) => void)
  minStepsBetweenValues?: number  // The fewest steps two thumbs of a range stay apart
  className?: string  // Layout only (`max-w-xs`, `mt-2`)
  format?: Intl.NumberFormatOptions  // Intl options for the value read out to assistive tech (`{ style: 'percent' }`)
  aria-label?: string
  aria-labelledby?: string
  thumbLabels?: readonly string[]  // One name per thumb of a range (`['Minimum price', 'Maximum price']`)
  origin?: number  // The neutral value of a one-thumb slider (`0` on -100..100): the ink runs from it to the thumb, to either side, and none is drawn at it
  showValue?: boolean  // Prints the current value at the end of the track, formatted with `format`; a range reads `a – b`
```

## `sliderVariants`

Part `slider`.

No variant axes.

## Slots

- `slider`, `data-name="slider"`
