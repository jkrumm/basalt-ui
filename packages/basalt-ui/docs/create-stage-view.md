---
name: createStageView
use when: 'a viewer zooms and pans one photo, or several side by side in step, from wheel, drag and keys.'
never when: 'the browser''s own pinch zoom of one picture is enough (`Lightbox`).'
instead: [layoutFrames]
subpath: basalt-ui/photos
peers: []
slots: []
---

# createStageView

The controller of one stage's zoom and pan. Every mutation starts from `live()`, so six wheel
events in one task zoom six notches. A stage renders from it with `useSyncExternalStore` or writes
styles from `subscribe`.

## Signature

```ts
createStageView(): StageViewController
  returns StageViewController:
    live(): StageViewState
    subscribe(listener: () => void): () => void
    setContext(context: StageContext): void
    zoomAbout(factor: number, point: StagePoint): void
    panBy(dx: number, dy: number): void
    fit(): void
    actual(): void
    toggle(): void
    resetPan(): void
    centreOn(x: number, y: number): void

  StageContext:
    aspects: readonly number[]  // Width over height of each frame's photo
    cell: StageSize  // The box one frame is clipped to (`layoutFrames().cell`)
    oneToOne: number  // The scale at which one pixel of the original is one device pixel (`oneToOneScale`)

  StagePoint:
    px: number
    py: number
```

`StageContext`, `StagePoint`, `StageSize`, `StageViewController`, `StageViewState` import from `basalt-ui/photos`: `import type { StageContext, StagePoint, StageSize, StageViewController, StageViewState } from 'basalt-ui/photos'`.

## Example

```tsx
const view = createStageView()
view.setContext({ aspects, cell, oneToOne })
view.zoomAbout(wheelFactor(event), { px, py })
```
