---
name: SiteDayBarsGroup
use when: 'two or more day charts cover the same days and a reader compares them, or one chart must read its days'
never when: 'the charts cover unrelated dates'
instead: [SiteDayBars]
subpath: basalt-ui/static
peers: [react]
slots: [site-day-bars-group]
---

# SiteDayBarsGroup

`SiteDayBars` that share one cursor: point at a day in one chart and every chart reads that day.
The integration's head script does it; without it the charts keep their resting readouts.

## Signature

```ts
SiteDayBarsGroup({ children, className }: SiteDayBarsGroupProps): ReactElement
  children: ReactNode  // The `SiteDayBars` that share a cursor, in your own layout
  className?: string
```

`SiteDayBarsGroupProps` import from `basalt-ui/static`: `import type { SiteDayBarsGroupProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteDayBarsGroup className="grid gap-8 @regular:grid-cols-2">
  <SiteDayBars {...commits} />
  <SiteDayBars {...tokens} />
</SiteDayBarsGroup>
```
