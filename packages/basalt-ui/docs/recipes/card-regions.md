---
name: card-regions
use-when: a card needs the shipped frame regions, or a hand-built frame from the same parts
---

`DataPanel` takes a head with facts and actions, counted `tabs`, a `strip`, the body and a footer. `bodySize` is required.
A hand-built frame is `Card` with `CardBand`, `CardPhase` around the `Inset` that holds the figure, tabs and strip, and `CardFooter`. Lint counts it as one `hand-frame`.
The query and the filter are in `src/queries/deploys.ts`.

```tsx
import { useQuery } from '@tanstack/react-query'
import { CardFigure, CardFooter, CardStrip, CardTabs, DataPanel, frameTabs } from 'basalt-ui/cards'
import { filter } from 'basalt-ui/controls'
import { Card, CardBand, CardPhase, Inset } from 'basalt-ui/ui/card'
import { deployFilters, deploysQuery } from '../queries/deploys'

const tabs = frameTabs(filter(deployFilters.field.state, 'State'))
const strip = [
  { label: 'Failed', value: 1 },
  { label: 'Running', value: 1 },
] as const

// The head with facts and an action, counted tabs, a strip, the body and the footer.
export function DeployPanel() {
  const query = useQuery(deploysQuery)
  // A figure derived from rows exists only once the rows do.
  const count = query.data === undefined ? undefined : `${query.data.length} deploys`
  return (
    <DataPanel
      title="Deploys"
      subtitle={['production', 'last 24 h']}
      actions={[{ id: 'export', label: 'Export', run: () => undefined }]}
      phase={query}
      tabs={tabs}
      strip={strip}
      footer={{ line: ['All lanes'], end: { label: 'Updated', value: '14:20' } }}
      bodySize={{ rows: 4 }}
      body={() => <p>{count}</p>}
    />
  )
}

// The same parts by hand: a band, an inset, the body and the footer.
export function QueuePanel() {
  const query = useQuery(deploysQuery)
  return (
    <Card>
      <CardBand title="Queue" subtitle="3 lanes" />
      <CardPhase phase={query} height={200}>
        <Inset>
          <CardFigure figure={{ label: 'Waiting', value: 12 }} />
          <CardTabs tabs={tabs} />
          <CardStrip stats={strip} />
        </Inset>
      </CardPhase>
      <CardFooter footer={{ line: ['Oldest 14 min'] }} />
    </Card>
  )
}
```
