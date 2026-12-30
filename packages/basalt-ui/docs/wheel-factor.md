---
name: wheelFactor
use when: 'a wheel event zooms a stage.'
never when: 'the wheel scrolls.'
instead: [createStageView]
subpath: basalt-ui/photos
peers: []
slots: []
---

# wheelFactor

The zoom factor of one wheel event: a notch of 100 px up is about 1.16. Firefox counts lines
(`deltaMode` 1), 16 px each.

## Signature

```ts
wheelFactor(event: { readonly deltaY: number; readonly deltaMode: number; }): number
  deltaY: number
  deltaMode: number
```

## Example

```tsx
view.zoomAbout(wheelFactor(event), point)
```
