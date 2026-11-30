---
name: CardTabs
use when: 'a hand-built frame''s body is one list split by a status the reader switches between'
never when: 'the frame is a DataPanel or a ChartCard (pass `tabs`) or the tabs switch the page (`ViewTabs`)'
subpath: basalt-ui/cards
peers: ['@base-ui/react', react-day-picker]
slots: []
---

# CardTabs

Counted tabs at the top of a hand-built frame's inset, bound to an enum handle through `frameTabs`.

## Signature

```ts
CardTabs({ tabs, phase }: { tabs: FrameTabs; phase?: RegionPhase; }): ReactElement
  tabs: FrameTabs
  phase?: RegionPhase
```

`FrameTabs` import from `basalt-ui/cards`: `import type { FrameTabs } from 'basalt-ui/cards'`.

## Example

```tsx
<Inset><CardTabs tabs={frameTabs(spec(store.field.status, 'Status', { facets }))} />…</Inset>
```
