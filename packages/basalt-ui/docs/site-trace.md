---
name: SiteTrace
use when: 'a landing page or a guide shows where the time of a finished run went'
never when: 'the run is live, or the data is a chart of an app (use the `Waterfall` chart)'
instead: [Waterfall]
subpath: basalt-ui/static
peers: [react]
slots: [site-trace, site-trace-ruler]
---

# SiteTrace

The waterfall of one agent run: a ruler, then a row per step with its label, a bar placed on the
run's time axis and its duration. Model calls, tool calls, subagents (nested `children`) and
waits take their own color; a failed step takes the bad tone. It is HTML and CSS, draws no
frame and is the box its own text sizes by: narrow, the duration moves under the label.

## Signature

```ts
SiteTrace({ spans, total, unit, label, reveal, className, }: SiteTraceProps): ReactElement
  spans: readonly SiteTraceSpan[]  // The run's top steps, in the order they are drawn
  total: number  // The length of the run: the ruler's end, and what every bar is measured against
  unit: string  // The word after a number: "s"
  label: string  // The name of the group: "Run trace"
  reveal?: boolean  // Staggers the rows in on load, one after the other
  className?: string  // On the part's own box: a width, a grid area, a background
```

`SiteTraceProps`, `SiteTraceSpan` import from `basalt-ui/static`: `import type { SiteTraceProps, SiteTraceSpan } from 'basalt-ui/static'`.

## Example

```tsx
<SiteTrace
  label="Run trace"
  unit="s"
  total={12}
  spans={[
    {
      label: 'Agent',
      kind: 'agent',
      start: 0,
      duration: 12,
      children: [
        { label: 'Plan', kind: 'model', start: 0, duration: 3 },
        { label: 'Run tests', start: 3, duration: 9, state: 'failed', detail: 'exit 1' },
      ],
    },
  ]}
/>
```
