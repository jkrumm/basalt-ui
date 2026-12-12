---
name: SiteSplit
use when: 'a landing page makes one claim that needs a large picture to be believed'
never when: 'the claim is one of many small ones (use `SiteBento`), or it opens the page'
instead: [SiteBento, SiteHero]
subpath: basalt-ui/static
peers: [react]
slots: [site-split]
---

# SiteSplit

One claim beside one large picture: title, text, points and an optional action in the narrower
column, the media in the wider one. The block is its own container: two columns from 64rem,
stacked below with the text first. Alternate `side` down a page so the pictures zigzag.

## Signature

```ts
SiteSplit({ title, text, points, action, media, side, align, bleed, className, }: SiteSplitProps): ReactElement
  title: ReactNode  // The section's `h2`: the claim
  text: ReactNode  // The paragraph under the title
  points?: readonly ReactNode[]  // Short lines under the text, each behind a check mark
  action?: SiteAction  // One link under the points; `primary` fills it
  media?: ReactNode  // The picture of the claim: an image, a static part or an island
  side?: "start" | "end"  // The side of the media from 64rem; below that the media follows the text
  align?: "start" | "center"  // How the text column sits beside the media from 64rem: `center` (default) or `start`, its top level with the picture's
  bleed?: boolean  // The media runs off the section's edge on its side, from 64rem
  className?: string
```

`SiteAction` import from `basalt-ui/static`: `import type { SiteAction } from 'basalt-ui/static'`.

## Example

```tsx
<SiteSplit
  title="Votes stay hidden until everyone is in"
  text="Nobody anchors the room."
  points={['No account', 'No install']}
  action={{ href: '/room', label: 'Start a room' }}
  media={<img src="/votes.png" alt="Five hidden votes" />}
  bleed
/>
```
