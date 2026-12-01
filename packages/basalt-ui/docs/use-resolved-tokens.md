---
name: useResolvedTokens
use when: 'a canvas, WebGL or map renderer paints a color the page''s tokens own'
never when: 'CSS or an SVG mark can take the `var()` itself: use `BASALT.*` there'
instead: [CartesianChart]
subpath: basalt-ui
peers: []
slots: []
---

# useResolvedTokens

The page's resolved token colors (`BASALT` roles, chart series, `resolve()`), for the scheme and
accent on `<html>` now. Re-renders on a change; `null` on the server and before hydration.

## Signature

```ts
useResolvedTokens(): ResolvedTokens | null
```

`ResolvedTokens` import from `basalt-ui`: `import type { ResolvedTokens } from 'basalt-ui'`.

## Example

```tsx
const tokens = useResolvedTokens()
if (tokens) ctx.fillStyle = tokens.roles.brand
```
