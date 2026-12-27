---
name: Marked
use when: 'a text shown beside a search should mark the searched words, such as a palette preview'
never when: 'the text already carries its own marks from a search index (`SiteSearch` draws those)'
instead: [CommandPalette]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# Marked

A text with the words of a query marked: what `CommandPalette mark` draws in a row, for the same
words in the app's preview. An empty query draws the text alone.

## Signature

```ts
Marked({ text, query }: MarkedProps): ReactElement
  text: string
  query: string  // The words to mark, as typed: split on spaces, matched without case
```

`MarkedProps` import from `basalt-ui/shell`: `import type { MarkedProps } from 'basalt-ui/shell'`.

## Example

```tsx
<CommandPalette commands={COMMANDS} mark preview={(row, query) => <Marked text={passageOf(row.id)} query={query} />} />
```
