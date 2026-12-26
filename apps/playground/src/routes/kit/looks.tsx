/// <reference types="vite/client" />
/**
 * Today beside proposed: one set of parts drawn twice, so the owner can pick a look from the built
 * pair. The proposed column's overrides are `src/looks/proposed.css`; no package default changes.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { useFormat } from 'basalt-ui'
import { DataPanel, RowList, StatCell, StatGroup } from 'basalt-ui/cards'
import { Bars, ChartCard } from 'basalt-ui/charts'
import { Page, Section } from 'basalt-ui/page'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'
import { useFixture } from '../../demo/fixture'
import { label } from '../../demo/i18n'
import { PARTS, SUPPLIERS, STOCK_LABELS, STOCK_TONE, TODAY } from '../../demo/ref-inventory'
import type { Part, Stock } from '../../demo/ref-inventory'
import { companyAt } from '../../demo/start/live'
import '../../looks/proposed.css'

const COMPANY = companyAt(0)
const NEUTRAL = { light: BASALT.inkMuted, dark: BASALT.inkMuted }
const ACCENT = { light: BASALT.brand, dark: BASALT.brand }
const SHOWN = PARTS.slice(0, 6)

const c = col<Part>()

function Look({ look }: { look: 'today' | 'proposed' }): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const eur = (value: number): string => f.money(value, 'EUR', { maximumFractionDigits: 0 })
  const company = useFixture(['looks', 'company'], COMPANY)
  const table = useDataTable<Part>({
    id: `looks-${look}`,
    label: t`Parts`,
    columns: [
      c.entity('name', { header: t`Part`, sub: (p) => p.sku, subMono: true }),
      c.status('stock', {
        header: t`State`,
        options: Object.keys(STOCK_LABELS) as Stock[],
        labels: { ...STOCK_LABELS },
        tone: (stock) => STOCK_TONE[stock],
      }),
      c.money('value', { header: t`Value`, currency: 'EUR' }),
    ],
    data: SHOWN,
    getRowId: (p) => p.id,
    mode: { kind: 'client' },
    now: TODAY,
  })
  const short = PARTS.filter((p) => p.stock !== 'in-stock').length
  const stockValue = PARTS.reduce((sum, p) => sum + p.value, 0)
  const openValue = COMPANY.orders.reduce((sum, o) => sum + o.total, 0)
  const partCount = PARTS.length
  return (
    <div data-looks={look} className="flex min-w-0 flex-col gap-4">
      <Section title={look === 'today' ? t`Today` : t`Proposed`}>
        <StatGroup variant="strip" label={t`Company figures`}>
          <StatCell title={t`Stock value`} value={eur(stockValue)} />
          <StatCell title={t`Parts short`} value={short} sub={t`of ${partCount} parts`} />
          <StatCell title={t`Open order value`} value={eur(openValue)} />
        </StatGroup>
        <RowList
          title={t`Supplier punctuality`}
          subtitle={t`on time, last 12 months`}
          lines={2}
          bodyRows={SUPPLIERS.length}
          items={SUPPLIERS.map((s) => ({
            key: s.id,
            label: s.name,
            detail: s.city,
            value: f.percent(s.onTime, { digits: 0 }),
          }))}
        />
        <DataPanel
          title={t`Parts`}
          phase={company}
          bodySize={{ rows: SHOWN.length }}
          body={() => <DataTable table={table} height="fill" />}
        />
      </Section>
      <Section title={t`Replenishment`}>
        <ChartCard
          phase={company}
          title={t`Purchase orders`}
          subtitle={t`value by week placed`}
          chart={(box) => (
            <Bars
              label={t`Order value by week, received and open`}
              data={COMPANY.weeks}
              x={{ value: (w) => w.start }}
              series={[
                {
                  mark: 'bar',
                  key: 'received',
                  label: t`Received`,
                  color: NEUTRAL,
                  y: (w) => w.received,
                  format: eur,
                },
                {
                  mark: 'bar',
                  key: 'open',
                  label: t({ message: 'Open', context: 'purchase order' }),
                  color: ACCENT,
                  y: (w) => w.open,
                  format: eur,
                },
              ]}
              height={box.height}
            />
          )}
        />
      </Section>
    </div>
  )
}

function LooksRoute(): ReactElement {
  return (
    <Page area="kit-looks">
      <div className="@container">
        <div className="grid gap-6 @wide:grid-cols-2">
          <Look look="today" />
          <Look look="proposed" />
        </div>
      </div>
    </Page>
  )
}

export const Route = createFileRoute('/kit/looks')({
  staticData: { title: label(msg`Looks`) },
  component: LooksRoute,
})
