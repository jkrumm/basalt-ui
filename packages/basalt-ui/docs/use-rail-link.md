---
name: useRailLink
use when: 'a `PanelRail` that remembers its panel on the device also opens from a link'
never when: 'the open panel lives in the address itself: pass the URL `field` as `state`'
instead: [PanelRail]
subpath: basalt-ui/page
peers: []
slots: []
---

# useRailLink

A rail's handle with a route's `?panel=` over it: the link opens its panel for this visit and
stores nothing, until the reader picks one or the link changes; a link that names no panel is
none.

## Signature

```ts
useRailLink(state: PanelRailState, link: string | null | undefined, panels: readonly RailPanel[]): PanelRailState
  useValue: () => readonly [string, (next: string) => void]
```

`PanelRailState`, `RailPanel` import from `basalt-ui/page`: `import type { PanelRailState, RailPanel } from 'basalt-ui/page'`.

## Example

```tsx
const state = useRailLink(prefs.field.panel, search.panel, panels)
return <PanelRail aria-label="Panels" panels={panels} state={state}>{table}</PanelRail>
```
