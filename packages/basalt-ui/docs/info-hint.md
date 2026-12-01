---
name: InfoHint
use when: 'one word or number in a header, a sentence, a toolbar or a label needs its definition one press away'
never when: 'the word is in a glossary (use the `InfoHint` from `defineGlossary`), or the definition is the card''s own (use `info` on the card)'
instead: [Tooltip, Popover]
subpath: basalt-ui/ui/info-hint
peers: []
slots: [info-hint]
---

# InfoHint

A small info glyph beside a word or number, with its definition in a popover: it opens on hover
after 150 ms, on keyboard focus and on a press (Enter, Space or a tap), and closes on Escape, an
outside press or blur; a hover or focus peek also leaves with the pointer. The glyph is named
`What <label> means`. Every frame head draws this one glyph for its `info`. For a word a glossary
defines, use the `InfoHint` that `defineGlossary` returns: its text is never retyped.

## Props

### `InfoHint`

```ts
InfoHint({ label, children, className }: InfoHintProps): ReactElement
  className?: string  // Layout only (`-my-0.5`)
  label: string  // The popover's title and the glyph's name (`What <label> means`): the word being explained
  children: ReactNode  // The explanation
```

## Slots

- `info-hint`
