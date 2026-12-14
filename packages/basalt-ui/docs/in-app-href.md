---
name: inAppHref
use when: 'a package or app with no router names a route of the host app from data'
never when: 'the code has the route tree (use `navTarget(linkOptions({ ... }))`) or the URL leaves the app (use `externalHref`)'
instead: [navTarget, externalHref]
subpath: basalt-ui
peers: []
slots: []
---

# inAppHref

Brands a root-relative path known only at runtime, for any link prop (`LinkHref`), where no
route tree can check it: a package with no router dependency. The installed `LinkComponent`
opens it in place (`routerDefaults().link`); without one it is a plain anchor. Throws on
anything that is not one leading slash (`//host`, a scheme, a relative path, a backslash).

## Signature

```ts
inAppHref(path: string): InAppUrl
```

`InAppUrl` import from `basalt-ui`: `import type { InAppUrl } from 'basalt-ui'`.

## Example

```tsx
<Tree label="Notes" items={notes} itemHref={(n) => inAppHref(`/notes/${n.path}`)} ... />
```
