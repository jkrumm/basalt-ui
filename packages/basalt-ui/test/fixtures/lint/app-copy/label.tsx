// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `label` once unless `// @errors` says otherwise.

// @invalid
export const a = <Metric label="Median first reply time today" />

// @invalid
export const a = <Metric label={`${n} open pull requests right now`} />

// @invalid
export const a = <Metric label={t`Median first reply time today`} />

// @invalid
export const a = <Metric label={msg`Median first reply time today`} />

// @invalid
export const columns = [{ id: 'reply', label: 'Median first reply time today' }]

// @invalid
import { StatCard } from 'basalt-ui/cards'
export const a = <StatCard title="Median first reply time today" value={3} />

// @invalid
import { ChartCard as Card } from 'basalt-ui/cards'
export const a = <Card title="Median first reply time today" />

// @invalid
import { BarList } from 'basalt-ui'
export const a = <BarList title="Median first reply time today" />

// @invalid
// @errors label,label
export const a = (
  <>
    <Metric label="Median first reply time today" />
    <Metric label="Median first reply time" tooltip="x" />
    <Metric label="Open pull requests waiting for review" />
  </>
)

// @valid
// A chart's label is its accessible description, not a slot.
import { Lines } from 'basalt-ui/charts'
export const a = <Lines label="Median first reply time per day over the last thirty days" />

// @valid
import { CartesianChart as Chart } from 'basalt-ui/charts'
export const a = <Chart label="Median first reply time per day over the last thirty days" />

// @valid
export const a = <Metric label="Median reply time" />

// @valid
export const a = <Metric label="First reply time p50" />

// @valid
export const a = <Metric label={`${n} open PRs`} />

// @valid
export const a = <Metric label={name} />

// @valid
export const a = <Metric label={`${a} ${b} ${c} ${d}`} />

// @valid
export const a = { label: 'Reply time' }

// @valid
// A title is a name outside the five card parts.
import { PageBar } from 'basalt-ui/page'
export const a = <PageBar title="Pull requests, last 30 days, all repositories" />

// @valid
import { Alert } from 'basalt-ui/ui/alert'
export const a = <Alert title="Could not load the pull requests of this repository" />

// @valid
import { StatCard } from './my-card'
export const a = <StatCard title="Own part, not read as a slot" />

// @valid
export const a = { title: 'Median first reply time today' }

// @valid
// @filename src/reply.test.tsx
export const a = <Metric label="Median first reply time today" />
