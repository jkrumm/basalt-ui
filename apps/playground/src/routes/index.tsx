/**
 * The landing page is the tour: the stops of the nav's `tour` section in order, each a card that
 * links to its page and names the parts it proves.
 */
import { Link, createFileRoute } from '@tanstack/react-router'
import { CardGrid, Page, Section } from 'basalt-ui/page'
import { Card } from 'basalt-ui/ui/card'
import type { ReactElement } from 'react'
import { resolveLabel, useLocale } from '../demo/i18n'
import { NAV } from '../demo/nav-model'
import { TOUR } from '../demo/tour'

const STOPS = (NAV.sections.find((section) => section.id === 'tour')?.items ?? []).filter(
  (item) => item.id !== 'home',
)

/** The auth pages, linked from the landing: they have no nav entry. */
const ACCOUNT_PAGES = [
  {
    to: '/sign-in',
    label: 'Sign in',
    line: 'A username and a password, a reset link that ends in a sent state, and the demo login.',
    parts: 'useAppForm, FormField, PasswordInput, Alert',
  },
  {
    to: '/register',
    label: 'Register',
    line: 'A name, an email and a new password; the server refuses one address, on the field.',
    parts: 'useAppForm, toSubmitErrors, PasswordInput',
  },
] as const

/** The ten ReUI blocks rebuilt from public exports (docs/v3/verdicts/reach-references.md): no nav entry, the nav is at its cap. */
const REFERENCE_BUILDS = [
  {
    to: '/kit/reach/slo',
    label: 'Reliability index',
    line: 'A table of SLOs beside a ranked budget chart, one focus for both.',
    parts: 'DataPanel, frameTabs, CartesianChart, useChartFocus',
  },
  {
    to: '/kit/reach/campaigns',
    label: 'Campaign performance',
    line: 'A six-figure strip over a table of sparklines, bullets and toned changes.',
    parts: 'DataPanel, c.spark, c.meter, c.progress',
  },
  {
    to: '/kit/reach/service-visits',
    label: 'Service visits',
    line: 'A three-week day grid per kitchen with a coverage meter.',
    parts: 'c.run, c.cell, DateStepper',
  },
  {
    to: '/kit/reach/product-kpis',
    label: 'Product KPIs',
    line: 'Revenue, profit and a weekly promo strip per product, scored against guardrails.',
    parts: 'c.spark, c.meter, rowState',
  },
  {
    to: '/kit/reach/prospects',
    label: 'Prospects',
    line: 'Counted intent tiles that filter a table of companies.',
    parts: 'frameTiles, c.meter, c.select',
  },
  {
    to: '/kit/reach/inbound-leads',
    label: 'Inbound leads',
    line: 'This year against last, with a fitted trend.',
    parts: 'ChartCard, custom series',
  },
  {
    to: '/kit/reach/floor-price',
    label: 'Floor price',
    line: 'A spread band, a recolored floor under an alert line, a figure strip.',
    parts: 'ChartCard, band series, refLine',
  },
  {
    to: '/kit/reach/job-tiles',
    label: 'Job health tiles',
    line: 'Four stat tiles over the jobs they summarise.',
    parts: 'StatCard, MiniBars, Sparkline, Meter',
  },
  {
    to: '/kit/reach/run-history',
    label: 'Run history',
    line: 'Each job’s last runs as a tracker: height is duration, color the outcome.',
    parts: 'DataPanel, c.spark capsules',
  },
  {
    to: '/kit/reach/energy',
    label: 'Energy',
    line: 'Charge plan, price and self-sufficiency as three small chart cards.',
    parts: 'ChartCard, zones, PageAside',
  },
] as const

function IndexRoute(): ReactElement {
  const locale = useLocale()
  return (
    <Page area="home">
      <CardGrid min="narrow">
        {STOPS.map((item, index) => {
          const stop = TOUR[item.id]
          return (
            <Card key={item.id} render={<Link {...item.link} />}>
              <div className="flex flex-col gap-1">
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <span className="text-muted-foreground tabular-nums">{index + 1}</span>
                  {resolveLabel(item.label, locale)}
                </span>
                <span className="text-sm text-muted-foreground">{stop?.line}</span>
                <span className="font-mono text-xs text-muted-foreground">{stop?.parts}</span>
              </div>
            </Card>
          )
        })}
      </CardGrid>
      <Section
        title="Rebuilt references"
        summary="Ten ReUI blocks built from the public exports alone, each with its query, URL state and phone layout."
      >
        <CardGrid min="narrow">
          {REFERENCE_BUILDS.map((entry) => (
            <Card key={entry.to} render={<Link to={entry.to} />}>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-foreground">{entry.label}</span>
                <span className="text-sm text-muted-foreground">{entry.line}</span>
                <span className="font-mono text-xs text-muted-foreground">{entry.parts}</span>
              </div>
            </Card>
          ))}
        </CardGrid>
      </Section>
      <Section
        title="Account pages"
        summary="Drawn outside the shell. The demo signs in with demo and demo."
      >
        <CardGrid min="narrow">
          {ACCOUNT_PAGES.map((entry) => (
            <Card key={entry.label} render={<Link to={entry.to} />}>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-foreground">{entry.label}</span>
                <span className="text-sm text-muted-foreground">{entry.line}</span>
                <span className="font-mono text-xs text-muted-foreground">{entry.parts}</span>
              </div>
            </Card>
          ))}
        </CardGrid>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/')({
  staticData: { title: 'Tour' },
  component: IndexRoute,
})
