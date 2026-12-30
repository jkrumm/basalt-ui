---
name: layoutFrames
use when: 'a stage compares several photos at once.'
never when: 'photos scroll in a grid (`layoutRows`).'
instead: [layoutRows]
subpath: basalt-ui/photos
peers: []
slots: []
---

# layoutFrames

Where `count` photos of one shape sit side by side on a stage: the column count that draws them
largest (the fewest columns on a tie), 4 px apart, each fitted and centred in its cell.

## Signature

```ts
layoutFrames(count: number, size: StageSize, aspect: number): StageFrames
```

`StageFrames`, `StageSize` import from `basalt-ui/photos`: `import type { StageFrames, StageSize } from 'basalt-ui/photos'`.

## Example

```tsx
const { cell, frames } = layoutFrames(4, { width: 1600, height: 900 }, 1.5)
```
