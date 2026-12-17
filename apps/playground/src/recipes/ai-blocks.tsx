// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:ai-blocks
import { defineBlock, defineCatalog } from 'basalt-ui/ai'
import { BarList, DataPanel, StatCard } from 'basalt-ui/cards'
import { Bars, ChartCard } from 'basalt-ui/charts'
import { Callout } from 'basalt-ui/page'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import * as s from './ai-blocks-schemas'

const c = col<s.Row>()
const columns = [c.entity('name'), c.text('status'), c.number('value')]
const color = { light: BASALT.brand, dark: BASALT.brand }
// oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
const bar = { mark: 'bar', key: 'v', label: 'Value', color, y: (d: s.Point) => d.value } as const
const x = { value: (d: s.Point) => d.label }

function Rows({ data }: { data: s.Row[] }) {
  const mode = { kind: 'client' } as const
  // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
  const t = useDataTable({ id: 'r', label: 'Rows', columns, data, mode, getRowId: (r) => r.name })
  return <DataTable table={t} height="fill" />
}

export const catalog = defineCatalog([
  defineBlock({ ...s.stat, render: (p) => <StatCard title={p.label} value={p.value} /> }),
  defineBlock({
    ...s.chart,
    render: (p) => (
      <ChartCard
        title={p.title}
        chart={() => <Bars data={p.points} label={p.title} x={x} series={[bar]} />}
      />
    ),
  }),
  defineBlock({
    ...s.table,
    render: (p) => (
      <DataPanel title={p.title} bodySize={{ rows: 4 }} body={() => <Rows data={p.rows} />} />
    ),
  }),
  defineBlock({ ...s.callout, render: (p) => <Callout tone={p.kind}>{p.text}</Callout> }),
  defineBlock({ ...s.list, render: (p) => <BarList title={p.title} items={p.items} /> }),
  defineBlock({
    ...s.layout,
    render: (p) => (
      <div className="grid grid-cols-2 gap-4">
        {p.items.map((spec, i) => (
          <catalog.Block key={i} spec={spec} phase="ready" />
        ))}
      </div>
    ),
  }),
])
// #endregion
