---
name: widthStore
use when: 'a panel of your own is resizable and keeps the width the reader chose'
never when: 'the panel is a `PageAside`, a `Dock` or a `Peek`: each keeps its own width'
instead: [PageAside, Dock, Peek]
subpath: basalt-ui/page
peers: []
slots: []
---

# widthStore

The width a panel kind was dragged to, remembered on the device; `null` is its default.
The shipped panels hold `peek:<record kind>`, `dock`, `rail` (`PanelRail`) and
`aside:<declared width>` (an inspector declared at 360 and an editor at 640 are two kinds).

## Signature

```ts
widthStore(kind: string): Persisted<number | null>
  returns Persisted:
    useValue(): readonly [number | null, (n: number | ((p: number | null) => number | null) | null) => void]
    get(): number | null
    set(n: number | ((p: number | null) => number | null) | null): void
    subscribe(cb: () => void): () => void
    isSet(): boolean
    reset(): void
    origin(): "local" | "storage"
```

`Persisted` import from `basalt-ui`: `import type { Persisted } from 'basalt-ui'`.

## Example

```tsx
const [width, setWidth] = widthStore('layers').useValue()
```
