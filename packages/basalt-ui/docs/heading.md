---
name: Heading
use when: 'the heading holds a link, sits in a panel or peek with no frame of its own, or shares its row with nodes a frame''s head does not take'
never when: 'a frame titles the part: a section (`Section`), a card (`CardBand`), the page (`PageBar`), a screen with its own bar (`BarTitle`)'
instead: [Section, Card, PageBar, BarTitle]
subpath: basalt-ui/page
peers: []
slots: [heading]
---

# Heading

A heading for the one place a frame does not title: a record's title in a peek, a case's
headline, a card title that is its own stretched link, a popover's title, a heading row that ends
in your own nodes. It wraps and is never cut.

## Signature

```ts
Heading({ level, size, id, className, children, }: HeadingProps): ReactElement
  level: 2 | 3 | 1 | 4  // The heading element, `h1` to `h4`: its place in the outline, not its size
  size?: "title" | "headline"  // `headline` is the title of one record or one question, a step above `title`, the size of a section or card title; default 'title'
  id?: string  // What a popover, a region or a list names with `aria-labelledby`
  className?: string  // Layout only (`flex-1`, `mt-2`)
  children: ReactNode  // The words, or the link that holds them
```

`HeadingProps` import from `basalt-ui/page`: `import type { HeadingProps } from 'basalt-ui/page'`.

## Example

```tsx
<Heading level={1} size="headline">{issue.title}</Heading>
<Heading level={3}>
  <a href={href} className="after:absolute after:inset-0">{item.title}</a>
</Heading>
```
