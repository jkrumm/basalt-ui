---
name: externalHref
use when: 'a link''s URL is data known only at runtime and points outside the app'
never when: 'the destination is a route of this app (use `navTarget(linkOptions({ ... }))`) or a literal URL (pass it as it is)'
subpath: basalt-ui
peers: []
slots: []
---

# externalHref

Brands a runtime URL as one that leaves the app, for any link prop (`LinkHref`). Throws on a
root-relative path (`'/runs'`), which the route tree must check instead.

## Signature

```ts
externalHref(url: string): ExternalUrl
```

`ExternalUrl` import from `basalt-ui`: `import type { ExternalUrl } from 'basalt-ui'`.

## Example

```tsx
<StatCard label="Homepage" value={site.name} href={externalHref(site.url)} />
```
