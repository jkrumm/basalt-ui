---
name: BLOCK_FRAME
use when: 'a page draws a section of its own beside the landing blocks and it must share their width'
never when: 'the section is one of the blocks (`SiteHero`, `SiteBento` and the rest already carry it), or it has a heading (`SiteSection` draws it)'
instead: [SiteHero, SiteSection]
subpath: basalt-ui/static
peers: [react]
slots: []
---

# BLOCK_FRAME

The width and gutter every page block shares with `SiteHeader` and `SiteFooter`: a class list for the
element of your own section, so a custom landing block lines up with the header and the blocks around it.

## Signature

```ts
BLOCK_FRAME: "mx-auto w-full max-w-[80rem] px-4 @regular:px-6"
```

## Example

```tsx
<section className={cn(BLOCK_FRAME, 'py-12')}>...</section>
```
