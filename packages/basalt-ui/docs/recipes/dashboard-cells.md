---
name: dashboard-cells
use-when: a dense table needs a target bar, a status, run or day ticks, a sparkline, a delta, people, tags or a countdown
---

Each cell is a kind or a seam. A `c.cell` needs `value`, `text` and `render`; `sort` is optional.

- A bar with a target tick: `c.meter` with `target`.
- A segmented status: `c.meter` with `segments`, or `parts` for a total.
- Runs as capsules: `c.cell`, whose `render` draws `MiniBars form="capsules"`.
- A day matrix: `c.cell`, whose `render` draws `MiniBars form="ticks"`.
- A trend: `c.spark`.
- A change, people, tags, a countdown: `c.delta`, `c.people`, `c.tags`, `c.countdown`.

```tsx
import { MiniBars } from 'basalt-ui/charts'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import type { Service } from '../queries/services'

const c = col<Service>()
const columns = [
  c.entity('name'),
  c.meter('slo', { max: 100, target: (s) => s.sloTarget }),
  c.meter('checks', { segments: (s) => s.checkStates }),
  c.cell('runs', {
    value: (s) => s.runs,
    text: (runs) => `${runs.filter((r) => r.tone === 'good').length} of ${runs.length} passed`,
    render: (runs, s) => (
      <MiniBars form="capsules" height={20} sentence={`${s.name}: last runs`} points={runs} />
    ),
  }),
  c.cell('days', {
    value: (s) => s.days,
    text: (days) => `${days.filter((d) => d.tone === 'bad').length} bad days`,
    render: (days, s) => (
      <MiniBars form="ticks" height={20} sentence={`${s.name}: last 14 days`} points={days} />
    ),
  }),
  c.spark('trend', {
    sentence: (s) => `${s.name}: from ${s.trend[0]} to ${s.trend.at(-1)}`,
    points: (s) => s.trend,
  }),
  c.delta('spendDelta', { polarity: 'up-bad', unit: '%' }),
  c.people('owners'),
  c.tags('labels'),
  c.countdown('due'),
]

export function ServicesTable({ rows }: { rows: readonly Service[] }) {
  const t = useDataTable({
    id: 'services',
    label: 'Services',
    columns,
    data: rows,
    getRowId: (s) => s.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={t} />
}
```
