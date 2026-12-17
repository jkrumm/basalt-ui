/**
 * The `charts-sankey` fixture (plan row cl-bu-sankey): a total flowing through four stages and six teams
 * into twenty-four categories, drawn by `Sankey` inside the v3 `ChartCard` with a status fill per node,
 * and a list beside it whose rows and the nodes are one item. Entry of `charts-sankey.browser.test.ts`.
 *
 * Probes: `sk-main` (the card), `sk-list` (the rows beside it).
 */
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../../../src/charts/focus'
import { ChartCard } from '../../../src/charts/parts/chart-card'
import { Sankey } from '../../../src/charts/parts/sankey'
import { BASALT } from '../../../src/tokens'
import { FLOWS, NODES } from './charts-sankey-data'
import type { Flow, Stage, Status } from './charts-sankey-data'

const PAIRS: Record<Status, { light: string; dark: string }> = {
  good: { light: BASALT.good, dark: BASALT.good },
  warn: { light: BASALT.warn, dark: BASALT.warn },
  bad: { light: BASALT.bad, dark: BASALT.bad },
  neutral: { light: BASALT.inkMuted, dark: BASALT.inkMuted },
}
const nodeId = (n: Stage): string => n.id
const nodeName = (n: Stage): string => n.name
const source = (l: Flow): string => l.from
const target = (l: Flow): string => l.to
const count = (l: Flow): number => l.count
const color = (n: Stage) => PAIRS[n.status]
const items = (n: number): string => String(n)
const nodeRows = (n: Stage) => [{ label: 'Status', value: n.status }]
const into = (n: Stage) => FLOWS.filter((f) => f.to === n.id).reduce((sum, f) => sum + f.count, 0)

function Fixture() {
  const focus = useChartFocus(NODES, { announce: (n) => `${n.name}, ${into(n) || 'total'}` })
  return (
    <main className="flex flex-col gap-4 p-4">
      <div data-testid="sk-main">
        <ChartCard
          title="Open items by stage, team and category"
          chart={(box) => (
            <Sankey
              height={box.height}
              label="Open items by stage, team and category"
              nodes={NODES}
              links={FLOWS}
              nodeId={nodeId}
              nodeName={nodeName}
              source={source}
              target={target}
              value={count}
              color={color}
              format={items}
              tooltip={{ valueLabel: 'Items', nodeRows }}
              focus={focus}
            />
          )}
        />
      </div>
      <ul data-testid="sk-list" className="grid grid-cols-4 gap-2 text-sm">
        {NODES.map((n, i) => (
          <li key={n.id} {...focus.item(i)}>
            {n.name}
          </li>
        ))}
      </ul>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
