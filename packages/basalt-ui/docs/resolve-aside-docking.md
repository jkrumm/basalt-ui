---
name: resolveAsideDocking
use when: 'a panel presentation of your own must dock by the same rule as `PageAside`'
never when: 'a page needs one inspector beside its content (`PageAside`)'
instead: [PageAside, Dock, Peek]
subpath: basalt-ui/page
peers: []
slots: []
---

# resolveAsideDocking

Whether an open side panel docks beside main or overlays it, and the width to reserve for it: the
rule `PageAside` follows under the shell.

## Signature

```ts
resolveAsideDocking(input: AsideDockingInput): AsideDocking
  claimed: boolean
  folded: boolean
  sizeClass: "compact" | "medium" | "expanded"
  roomToDock: boolean  // The `asideDockQuery` media query's result
  asideWidth: number
  asideRailWidth: number
  dock?: AsideDock  // Default `'auto'`
```

`AsideDock`, `AsideDocking`, `AsideDockingInput` import from `basalt-ui/page`: `import type { AsideDock, AsideDocking, AsideDockingInput } from 'basalt-ui/page'`.

## Example

```tsx
const { docks, overlay, width } = resolveAsideDocking({
  claimed: true,
  folded: false,
  sizeClass: useSizeClass(),
  roomToDock,
  asideWidth: 400,
  asideRailWidth: 48,
})
```
