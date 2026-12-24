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
picture out entirely.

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
  fallback?: ReactNode  // What fills the box when there is no picture: a quiet box by default, a node of the caller, or `none` to draw nothing
```

## Slots

- `photo`
