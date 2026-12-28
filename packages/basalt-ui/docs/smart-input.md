---
name: SmartInput
use when: 'one line the app parses as it is typed (a quick add with a list, a priority and a date) and the recognised words should read differently inside the field'
never when: 'the values are separate entries (use TagInput), one value from a known list (use Combobox) or free text with nothing to recognise (use Input)'
instead: [TagInput, Combobox, Input]
subpath: basalt-ui/ui/smart-input
peers: []
slots: [smart-input]
---

# SmartInput

One line of text that tints the words the app recognised and completes after a trigger
character. The app parses the value into `tokens` and the part paints them as tinted spans
behind the text, in a layer that follows the input's scroll; the caret and the selection stay
the browser's own. A trigger character (`#`, `@`, `!`) at the start of a word opens a list
under that word: ArrowUp and ArrowDown move, Tab or Enter pick, Escape closes only the list,
typing filters. Enter submits when no list is open and no IME composition runs; Shift+Enter is
`onSubmitAlt`. Controlled only.

## Props

### `SmartInput`

```ts
SmartInput({ value, onValueChange, tokens, triggers, trailing, onSubmit, onSubmitAlt, placeholder, "aria-label": ariaLabel, className, ref, }: SmartInputProps): ReactElement
  value: string
  onValueChange: (value: string) => void
  tokens?: readonly SmartInputToken[]  // The spans to tint
  triggers?: readonly SmartInputTrigger[]
  trailing?: string  // A muted text at the field's end, such as the parsed date
  onSubmit?: (value: string) => void  // Enter, when no list is open and no IME composition runs
  onSubmitAlt?: (value: string) => void  // Shift+Enter, under the same conditions
  placeholder?: string
  aria-label: string
  className?: string  // Layout only (`w-full`, `max-w-md`)
  ref?: Ref<HTMLInputElement>  // The input element, for the app to focus or read it (`ref.current?.focus()`)
```

## `smartInputVariants`

Part `smart-input`.

No variant axes.

## Slots

- `smart-input`, `data-name="smart-input"`
