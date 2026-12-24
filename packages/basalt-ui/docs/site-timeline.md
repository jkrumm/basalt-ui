---
name: SiteTimeline
use when: 'a page shows how long something has been going on: a career, a product''s history'
never when: 'the entries are releases a reader reads in order (use `SiteChangelog`) or steps of one run (use `SiteTrace`)'
instead: [SiteChangelog, SiteTrace]
subpath: basalt-ui/static
peers: [react]
slots: [site-timeline]
---

# SiteTimeline

Work, study and releases on one time axis: lanes of spans and dated pins. The pin labels are placed
so that none overlaps another. Below the `regular` size of its own container it is a list with the
same facts. It ships no script.

## Signature

```ts
SiteTimeline({ from, to, lanes, pins, label, locale, className, }: SiteTimelineProps): ReactElement
  from: string  // The axis, a day or a month each: `2015-01`
  to: string
  lanes: readonly (readonly SiteTimelineSpan[])[]  // Each lane is one row of bars; the first is filled, the others outlined
  pins?: readonly SiteTimelinePin[]
  label: string  // The accessible name: what the axis shows
  locale: string  // The reader's locale, for the months of the narrow list
  className?: string
```

`SiteTimelinePin`, `SiteTimelineProps`, `SiteTimelineSpan` import from `basalt-ui/static`: `import type { SiteTimelinePin, SiteTimelineProps, SiteTimelineSpan } from 'basalt-ui/static'`.

## Example

```tsx
<SiteTimeline
  label="Programming since 2015"
  locale="en-GB"
  from="2015-01"
  to="2027-01"
  lanes={[[{ label: 'Acme', note: 'Java', start: '2018-03', open: true }]]}
  pins={[{ label: 'First release', at: '2023-02', href: '/releases' }]}
/>
```
