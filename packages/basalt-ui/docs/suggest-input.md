---
name: SuggestInput
use when: 'a search or launcher field suggests rows the app filters itself and free text is a valid answer'
never when: 'the field sits in a scrolling or clipping box, or the list needs groups, a loader, windowing or flipping (use Autocomplete)'
instead: [Combobox, Input]
subpath: basalt-ui/ui/suggest-input
peers: []
slots: [suggest-input]
---

# SuggestInput

A search field with suggestions, small enough for a first load: an input and a list under it, with
no popup engine. The list is as wide as the field and always opens downwards, inside the field's
own stacking and scrolling context.

## Props

### `SuggestInput`

```ts
SuggestInput<S extends Suggestion = Suggestion>({ value, onValueChange, suggestions, onPick, onSubmit, autoHighlight, className, onKeyDown, onFocus, onBlur, ...props }: SuggestInputProps<S>): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-xs`, `flex-1`)
  size?: "heading" | "sm" | "md" | null
  start?: IconComponent  // A non-interactive leading icon, drawn inside the field
  mono?: boolean  // Draw the value in the mono face: ids, hashes, paths, code
  aria-label: string
  value: string  // The typed text
  onValueChange: (text: string) => void
  suggestions: readonly S[]  // The rows for the typed text, already filtered and ordered by the caller
  onPick?: (suggestion: S) => void  // A row was chosen by click or Enter
  onSubmit?: (text: string) => void  // Enter with no row highlighted: the typed text itself
  autoHighlight?: boolean  // Highlight the first row, so Enter takes it
```

## `suggestInputVariants`

Part `suggest-input`.

No variant axes.

## Slots

- `suggest-input`
