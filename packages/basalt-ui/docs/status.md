---
name: Status
use when: 'one entity has a verdict word with a dot (Healthy, Degraded) in a row or a header'
never when: 'the word carries a count or a change (use CountBadge or DeltaBadge), or no word fits (a dot alone never ships)'
instead: [Badge, Delta]
subpath: basalt-ui/ui/status
peers: []
slots: [status, swatch, swatch-button]
---

# Status

A dot and a word for a verdict: `Healthy`, `Degraded`. The dot is a pseudo-element and not read
out; the word is the state. A word wider than its box wraps onto the next line; the dot stays on the first line.
`truncate` keeps the word on one line and ends it in an ellipsis instead. `size="sm"` sets the word at
the size of a card's facts: use it in a card head beside a large figure, where the default is one size too many.

## Props

### `Status`

```ts
Status({ tone, size, truncate, className, children, ...props }: StatusProps): ReactElement
  className?: string  // Layout only (`ml-auto`, `shrink-0`)
  size?: "sm" | "md" | null
  tone?: "neutral" | "accent" | "good" | "warn" | "bad" | "info" | null
  children: string  // The word
  truncate?: boolean  // Keeps the word on one line and cuts it with an ellipsis; the full word stays in the text for a screen reader
```

### `Swatch`

A chip of one series color for a legend or a list key. Decorative: the series name sits beside
it as text.

```ts
Swatch({ color, className, ...props }: SwatchProps): ReactElement
  className?: string  // Layout only (`ml-auto`, `shrink-0`)
  color: SwatchColor  // The series color
```

### `SwatchButton`

A round dot of one series color that is a button: the trigger of a panel or a menu from inside a
line of text. Hand it to the trigger as `render`, so it needs no wrapper and no class of its own.
The dot has no words, so its accessible name is required by type and should say what it opens.

```ts
SwatchButton({ color, className, ...props }: SwatchButtonProps): ReactElement
  // either aria-label or aria-labelledby
  className?: string  // Layout only (`ml-1`, `mr-2`)
  color: SwatchColor  // The color the dot shows
  aria-label: string
  aria-labelledby: string
```

## `statusVariants`

Part `status`.

- `tone`: `neutral`, `accent`, `good`, `warn`, `bad`, `info` (default `neutral`)
- `size`: `md`, `sm` (default `md`)

## `swatchVariants`

Part `swatch`.

No variant axes.

## `swatchButtonVariants`

Part `swatch-button`.

No variant axes.

## Slots

- `status`
- `swatch`
- `swatch-button`
