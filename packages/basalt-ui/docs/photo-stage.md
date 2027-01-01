---
name: PhotoStage
use when: 'a page shows large photos one after another, or a few to choose between: culling, review, an editor.'
never when: 'a few pictures open over the page and close again (`Lightbox`).'
instead: [Lightbox]
subpath: basalt-ui/photos
peers: []
slots: [photo-stage]
---

# PhotoStage

A photo viewer that sits in the page: one photo, or two to four compared side by side in one zoom.
The neighbours it is given are decoded ahead, so a step shows the next photo in the next frame, and
a sharper picture replaces a smaller one without moving an edge. Wheel, pinch and drag zoom and pan;
a click or `control` goes between fit and 1:1. It takes the focus when it mounts, and its keys
(the arrows, Escape back to fit) act only while the focus is inside. The surround is the CSS variable
`--photo-stage`, by default the card surface. With `openFrom` the picture flies out of a thumbnail,
and `control.close()` flies it back. The stage never closes itself: Escape at fit, or while it zooms
back to fit, passes on to the app, which calls `close()`.

## Signature

```ts
PhotoStage(props: PhotoStageProps): ReactElement | null
  frames: readonly GridPhoto[]  // One photo is a viewer, two to four are compared side by side
  current: string  // The id of the current photo, one of `frames`
  onCurrentChange: (id: string) => void  // A click or an arrow key in compare chose another of `frames`
  near: readonly string[]  // The ids to keep ready, nearest first; the first four are loaded and decoded
  src: (id: string, px: number) => string  // The picture of a photo, at least `px` device pixels on its long edge
  steps?: readonly number[]  // The sizes `src` is asked for, ascending; 1280, 2048 and 2880 by default
  placeholder?: (id: string) => string  // The small picture shown until a larger one is decoded; `src(id, 320)` by default
  original?: (id: string) => PhotoOriginal  // The full file, asked for only when zoomed past the largest step
  control?: Ref<PhotoStageControl>
  overlay?: (id: string) => ReactNode  // Drawn over a visible photo's place at fit; it does not zoom
  onStep?: (delta: 1 | -1) => void  // An arrow key with one photo on the stage: 1 is the next, -1 the previous
  openFrom?: StageFrame  // The box in viewport pixels the current picture flies out of when the stage mounts, the shape of the photo: a thumbnail's picture
  closeTo?: (id: string) => StageFrame | null  // The box `control.close()` flies a photo back to, `null` when it has none on the screen
  keepZoom?: boolean  // With one photo on the stage, a step keeps the zoom and shows the same relative point, and the originals of the first two of `near` are decoded ahead while zoomed
  focus?: (id: string) => { readonly x: number; readonly y: number; } | null  // The point of a photo, in fractions of the picture, that `control.actual()`, `control.toggle()` and a `keepZoom` step bring to the middle, as far as a pan reaches
```

`GridPhoto`, `PhotoOriginal`, `PhotoStageControl`, `PhotoStageProps`, `StageFrame` import from `basalt-ui/photos`: `import type { GridPhoto, PhotoOriginal, PhotoStageControl, PhotoStageProps, StageFrame } from 'basalt-ui/photos'`.

## Example

```tsx
<PhotoStage frames={[photo]} current={photo.id} onCurrentChange={setId} near={near}
  src={(id, px) => `/photos/${id}?px=${px}`} onStep={(delta) => step(delta)} />
```

## Example

```tsx
// The grid stays mounted under the stage, on the same current photo.
<PhotoStage {...stage} control={control} openFrom={box} closeTo={(id) => grid.current?.boxOf(id) ?? null} />
// On Escape:
control.current?.close().then(() => { setOpen(false); grid.current?.focus() })
```
