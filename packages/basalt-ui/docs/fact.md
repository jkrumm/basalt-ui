---
name: Fact
use when: 'a card footer states a fact beside its figure: a source, a time, an id'
never when: 'the text is the card''s headline figure or a sentence (use `value` or `sub`)'
instead: [Facts, CardFooter]
subpath: basalt-ui/cards
peers: []
slots: []
---

# Fact

One labelled fact in a footer. `value` is data, never a node, so every card formats alike.

## Signature

```ts
type Fact = {
  label: string
  /** `null` is a value that is not there: a muted dash, never zero. Give a `reason` when the reader will ask why. */
  value: string | number | null
  /** The value is a time or an id: drawn in the mono face with tabular numerals. */
  mono?: boolean | undefined
  /** Why a `null` value is missing, one short phrase (`Not reported by this host`): the dash gets a glyph that opens it. Ignored while the frame loads, failed or is empty. */
  reason?: string | undefined
  /** What the label means, one or two sentences: a glyph after the label opens it. */
  info?: string | undefined
}
```

## Example

```tsx
{ label: 'Updated', value: '14:02', mono: true }
```
