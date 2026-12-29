/**
 * The `row-slots` fixture: an app list whose rows carry every part of a row (mark, chart, status,
 * detail, value) and a machine cell of three meter rows, each in a 320 px and a 640 px box. Entry of
 * `row-slots.layout.test.ts`, which bundles it in memory.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import { RowList } from '../../../src/cards/row-list'
import type { RowListItem } from '../../../src/cards/row-list'
import { StatCell } from '../../../src/cards/stat-cell'
import { externalHref } from '../../../src/core/href'
import { MiniBars } from '../../../src/core/spark/mini-bars'
import { Sparkline } from '../../../src/core/spark/sparkline'

const DAYS = Array.from({ length: 30 }, (_, i) => (i === 21 ? 2 : 8 + (i % 3)))

const strip = (name: string): RowListItem['chart'] => {
  return (box) => <MiniBars points={DAYS} height={box.height} sentence={`${name} uptime`} />
}

const APPS: readonly RowListItem[] = [
  {
    label: 'Grafana',
    href: externalHref('https://example.com/grafana'),
    mark: {},
    chart: strip('Grafana'),
    value: '99.9 %',
  },
  {
    label: 'Photo library',
    detail: 'A long second line that says where the app runs and what it keeps there',
    mark: {},
    chart: (box) => <Sparkline points={DAYS} height={box.height} sentence="Latency" />,
    status: { tone: 'good', label: 'Live' },
    value: '100 %',
  },
  { label: 'Backups', mark: {}, chart: strip('Backups'), value: '97.4 %' },
]

const meter = (label: string, value: number) => ({
  label,
  value: `${value} %`,
  meter: { sentence: `${label} ${value} %`, value, max: 100 },
})

const ROWS = [meter('CPU', 7), meter('Network throughput', 71), meter('Disk', 100)]

function Fixture(): ReactElement {
  return (
    <main className="flex flex-col gap-4">
      {[320, 640].map((width) => (
        <div
          key={width}
          data-testid={`w${width}`}
          style={{ width }}
          className="flex flex-col gap-4"
        >
          <RowList title={`Apps ${width}`} items={APPS} />
          <StatCell title={`mini ${width}`} value="Up" rows={ROWS} />
        </div>
      ))}
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
