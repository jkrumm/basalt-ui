---
name: oneToOneScale
use when: 'a stage offers 100 % and bounds its zoom by the original''s resolution.'
never when: 'the zoom is bounded by a fixed factor.'
instead: [createStageView]
subpath: basalt-ui/photos
peers: []
slots: []
---

# oneToOneScale

The scale over fit at which one pixel of the original is one device pixel, at least 1.

## Signature

```ts
oneToOneScale(originalLongEdge: number, fittedLongEdge: number, dpr: number): number
```

## Example

```tsx
const oneToOne = oneToOneScale(6000, Math.max(frame.width, frame.height), devicePixelRatio)
```
