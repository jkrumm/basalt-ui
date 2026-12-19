---
name: usePhone
use when: 'an app must tell a phone from a tablet (open a view read-only, mount a touch editor)'
never when: 'page content lays out by width (use a container tier, `CardGrid`), only the look changes (use CSS) or shell chrome mounts by width (use `useSizeClass`)'
instead: [useSizeClass]
subpath: basalt-ui/page
peers: []
slots: []
---

# usePhone

Whether the viewport is a phone, under 600 px wide: `true` at 390 px, `false` at a portrait
iPad's 768 to 820 px, which `useSizeClass()` still reads `'compact'`. The server and the
hydration pass read `true` (the mobile-first answer, as `useSizeClass` reads `'compact'`), so the
markup always matches and the real answer lands one commit later; a client-rendered app reads it
on its first render. It is a width read only: the overlay sheet rule (`ui/overlay-presenter`) also
asks for a coarse pointer under 840 px, so a touch iPad can present a sheet while this reads
`false`. For a behavior the screen's size decides (a read-only view, a touch editor),
never for page layout (use a container tier) and never to move shell chrome (that follows
`useSizeClass`).

## Signature

```ts
usePhone(): boolean
```

## Example

```tsx
const phone = usePhone()
return <Canvas readOnly={phone} />
```
