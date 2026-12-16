---
name: globalControls
use when: 'global controls fill the shell header and need the `Filters (n)` sheet below md'
never when: 'a page or card control (use filterSlot in its PageBar or card)'
instead: [filterSlot]
subpath: basalt-ui/controls
peers: []
slots: [global-compact, global-pills]
---

# globalControls

The header slot of the global controls: `AppShell globalControls={globalControls(specs)}`. Draws
nothing for no specs. Pass the list built once at module scope, not per render: the compact form
keeps one subscription per spec for the life of the mount. A spec with `when` is left out on the
routes where it returns false, from its pill, its row in the sheet and the `Filters (n)` count.

## Signature

```ts
globalControls(specs: readonly AnySpec[]): ControlsSlot
```

`ControlsSlot` import from `basalt-ui/controls`: `import type { ControlsSlot } from 'basalt-ui/controls'`.

## Example

```tsx
<AppShell nav={NAV} brand={BRAND} globalControls={globalControls([spec(globals.field.env, 'Environment', { as: 'segmented' })])}>
```
