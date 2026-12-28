---
name: Photo
use when: 'a picture comes from a URL that may be missing or fail: a cover, a poster, a course card, a journal entry'
never when: 'the picture is a person or a company face (use Avatar), or an icon (use the icon itself)'
instead: [Avatar]
subpath: basalt-ui/ui/photo
peers: []
slots: [photo]
---

# Photo

A picture that never shows the browser's broken-image glyph. While it loads, its box is a quiet fill
of the same size; when it is missing or fails, the box shows `fallback`, which is that quiet fill by
default. A picture that fails before the page hydrates is caught too, and `fallback="none"` leaves the
picture out entirely. A picture of unknown size, in running text, takes `fit="natural"`: it keeps its
own size up to the width of its container, and its fallback sits in the
line: without a `fallback` node that is the `alt` text.

## Props

### `Photo`

```ts
Photo(props: PhotoProps): ReactElement | null
  className?: string  // The box: `aspect-*`, `w-*`, `h-*`
  src: string  // The image URL
  alt: string  // What the picture shows
  srcSet?: string
  sizes?: string
  loading?: "lazy" | "eager"  // Default `lazy`: the browser fetches the image when it nears the viewport
  fit?: "cover" | "natural"  // `cover` (default) fills the box of `className` and crops
  fallback?: ReactNode  // What stands in when there is no picture, or `none` to draw nothing
  onFail?: () => void  // The picture did not load, also when it failed before the page hydrated
```

## Slots

- `photo`
