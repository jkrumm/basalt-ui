---
name: SiteDayBars
use when: 'a content page shows months of daily figures: commits, visits, tokens'
never when: 'the figures are live data of an app, or a reader needs axes and a tooltip (use `Bars`)'
instead: [Bars]
subpath: basalt-ui/static
peers: [react]
slots: [site-day-bars]
---

# SiteDayBars

One bar per day, stacked, drawn at build time as one SVG path per series. It fills any width
without a script. Inside a `SiteDayBarsGroup` it follows the pointer and reads the day.

## Signature

```ts
SiteDayBars({ title, dates, series, format, resting, locale, draw, className, }: SiteDayBarsProps): ReactElement
  title: string  // What one bar counts
  dates: readonly string[]  // One day per bar, oldest first, `2026-03-01`
  series: readonly SiteDayBarsSeries[]  // Stacked, the first at the bottom
  format: (value: number) => string  // A value as the scale and the readout write it
  resting: string  // The readout while no day is pointed at: a total, a period
  locale: string  // The reader's locale, for days and months
  draw?: boolean  // The bars are drawn from left to right once as the page loads; reduced motion shows them at once
  className?: string
```

`SiteDayBarsProps`, `SiteDayBarsSeries` import from `basalt-ui/static`: `import type { SiteDayBarsProps, SiteDayBarsSeries } from 'basalt-ui/static'`.

## Example

```tsx
<SiteDayBars
  title="Contributions per day"
  locale="en-GB"
  dates={['2026-03-01', '2026-03-02']}
  series={[{ label: 'Contributions', values: [4, 11] }]}
  format={String}
  resting="15 since March"
/>
```
