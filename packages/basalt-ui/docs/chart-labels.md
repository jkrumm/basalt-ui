---
name: chartLabels
use when: 'a page draws its own marks and needs direct labels that never overlap, a dated or numeric axis under them, or to know whether a label fits its segment, with the same answer on the server and in the browser.'
never when: 'the chart is a shipped kind (it labels itself), or the label is HTML in normal flow that the browser lays out.'
instead: [Lines, Bars, text]
subpath: basalt-ui/charts
peers: []
slots: []
---

# chartLabels

Label measuring, direct-label placement and a numeric or dated axis for marks a page draws itself
(custom `CartesianChart` marks, a hand-built SVG, an HTML track). `axis({ domain, format })` ticks a
`Date` domain at dates and `row(labels)` places an HTML row's labels (recipes `dated-axis`,
`seam-track`).

## Signature

```ts
chartLabels: { width, fits, place, axis, row }
```

## Example

```tsx
const { placed } = chartLabels.place(
  points.map((p) => ({ key: p.id, text: p.name, x: p.x, y: p.y, priority: p.weight })),
  { width: 480, height: 240 },
)
placed.map((l) => <text key={l.key} x={l.textX} y={l.baselineY} textAnchor={l.textAnchor}>{l.text}</text>)
```

## Example

`apps/playground/src/recipes/seam-examples.tsx`

```tsx
export function DirectLabels({ points }: { points: readonly Point[] }) {
  const { placed } = chartLabels.place(
    points.map((p) => ({ key: p.id, text: p.name, x: p.x, y: p.y, priority: p.weight })),
    { width: 480, height: 240 },
  )
  const focus = useChartFocus(placed, { announce: (l) => l.text })
  return (
    <>
      <svg {...focus.target} viewBox="0 0 480 240" aria-label="Labelled points">
        {placed.map((l, i) => (
          <text
            key={l.key}
            {...focus.item(i)}
            x={l.textX}
            y={l.baselineY}
            textAnchor={l.textAnchor}
          >
            {l.text}
          </text>
        ))}
      </svg>
      {focus.live}
    </>
  )
}
```
