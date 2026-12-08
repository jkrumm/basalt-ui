---
name: asideDockQuery
use when: 'a panel presentation of your own asks whether an open panel has room to dock'
never when: 'the panel is a `PageAside` or a `Dock`: the shell asks this itself'
instead: [PageAside, Dock]
subpath: basalt-ui/page
peers: []
slots: []
---

# asideDockQuery

The `min-width` query that holds while the left navigation, the open aside and the 720 px main
keeps fit side by side; its match is `resolveAsideDocking`'s `roomToDock`.

## Signature

```ts
asideDockQuery(input: { navbarWidth: number; asideWidth: number; }): string
  navbarWidth: number
  asideWidth: number
```

## Example

```tsx
const query = asideDockQuery({ navbarWidth: 56, asideWidth: 400 })
const roomToDock = window.matchMedia(query).matches
```
