---
name: SiteBand
use when: 'a landing page needs one section to stand apart: a hero with depth, a bold closing moment'
never when: 'every section would take one (a page has a few bands), or the surface is one card'
instead: [SiteHero, SiteCallToAction]
subpath: basalt-ui/static
peers: [react]
slots: [site-band]
---

# SiteBand

A full-width section with its own surface, pattern and padding (48px on a phone, 96 to 128px on a
wide screen). It sets no width and no gutter: the landing blocks inside carry them, your own
element takes `BLOCK_FRAME`. Static HTML and CSS only, styled by
`basalt-ui/static.css` (what `basaltAstro()` writes), not by an app's `tailwind.css`. Print drops the pattern and draws
`inverted`, `night` and `brand` light. `inverted` flips the tokens, not the page's scheme: a code block, a
`<picture>` source and a `dark:` class inside it still follow the page, and its neutrals and
chart ramps are the shipped ones even where the site retunes them. Keep a `brand` band to a title, a text and actions; `field`
draws nothing on it.

## Signature

```ts
SiteBand({ children, backdrop, tone, id, className, }: SiteBandProps): ReactElement
  children: ReactNode  // The blocks of one section
  backdrop?: "none" | "field" | "grid" | "mesh" | "dots"  // The pattern behind the content
  tone?: "canvas" | "raised" | "inverted" | "night" | "brand"  // The band's surface
  id?: string  // An anchor target for the section
  className?: string
```

## Example

```tsx
<SiteBand backdrop="field">
  <SiteHero title="Plan a sprint in one call" media={<img src="/room.png" alt="A room" />} />
</SiteBand>
```
