---
name: Lightbox
use when: 'a picture, a step photo or a gallery opens full size and pages by key, button, swipe or thumbnail'
never when: 'the content is not pictures (use `Dialog`) or the pictures sit in the page and need no full-screen (use a `CardGrid`)'
instead: [Dialog, CardGrid]
subpath: basalt-ui/ui/lightbox
peers: []
slots: [dialog-content]
---

# Lightbox

A full-screen picture viewer: one picture at a time with its caption, a "3 of 12" counter,
previous and next buttons, a strip of thumbnails, and Escape or the corner close to leave. It
pages by the arrow keys (Home and End jump to the ends), by a sideways swipe and by a drag along
the strip (one picture per thumbnail travelled), in reading direction, and it stops at the first
and last picture. The caller holds `open` and `index`, so a grid of thumbnails opens it on the
one that was tapped. Built on `Dialog`: focus is trapped,
the page behind is inert, and the neighbours of the shown picture are fetched ahead. The strip
draws only the thumbnails around its middle, so a gallery of thousands opens like a small one.

## Props

### `Lightbox`

```ts
Lightbox({ items, index, onIndexChange, open, onOpenChange, label, labelHidden, variant, arrows, arrowsAtEnds, thumbShape, thumbSize, thumbnails, actions, children, onKeyDown: onCallerKeyDown, renderImage, chrome, onChromeChange, tapTogglesChrome, swipeDownToClose, }: LightboxProps): ReactElement | null
  items: readonly LightboxItem[]  // The pictures, in order
  index: number  // The picture shown
  onIndexChange: (index: number) => void
  open: boolean
  onOpenChange: (open: boolean, details: LightboxOpenChangeDetails) => void  // Asked on every close
  label: string  // The viewer's accessible name and its visible title: "Step photos"
  labelHidden?: boolean  // Keeps `label` as the accessible name only, with no visible title; the counter takes its place
  variant?: "default" | "stage"  // `stage` is a black stage with white ink and controls in both color schemes
  arrows?: "always" | "fine" | "never"  // Which pointers get the previous and next buttons: all, only a fine one, or none
  arrowsAtEnds?: "disabled" | "hidden"  // At the first and last picture the arrow with nowhere to go is disabled, or hidden in its place
  thumbShape?: "square" | "ratio"  // Thumbnails cropped to squares, or as wide as each item's `ratio`
  thumbSize?: "auto" | "sm" | "md"  // Thumbnail height: `auto` is 56 px (64 px on a coarse pointer), `md` 56 px, `sm` 40 px
  thumbnails?: boolean  // The strip of thumbnails under the picture
  actions?: ReactNode  // Buttons for the picture shown (a like, a download menu, a strip toggle), between the counter and the close
  children?: ReactNode  // Drawn inside the viewer after the strip, for a panel the viewer does not own (a shortcut help)
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void  // Called first on every key inside the viewer
  renderImage?: (props: LightboxImageProps, role: "stage" | "thumb") => ReactNode  // Draws every picture itself, the stage and each thumbnail, so an app can use its own `<img>` (one that refetches a signed URL when a load fails)
  chrome?: boolean  // Whether the header, buttons, strip and caption show
  onChromeChange?: (chrome: boolean) => void
  tapTogglesChrome?: boolean  // A touch tap on the picture hides and shows the chrome, after the wait for a double tap
  swipeDownToClose?: boolean  // A downward touch drag on the picture closes the viewer
```

## `lightboxVariants`

Part `lightbox`.

- `variant`: `default`, `stage` (default `default`)

## Slots

- `dialog-content`, `data-name="lightbox"`
