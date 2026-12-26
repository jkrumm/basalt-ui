import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { CardGrid, Page, Section } from 'basalt-ui/page'
import { StatCard, StatCell, StatGroup } from 'basalt-ui/cards'
import { Sparkline } from 'basalt-ui/charts'
import {
  Clock as ClockGlyph,
  GitMerge as MergeGlyph,
  Rocket as RocketGlyph,
  Server as ServerGlyph,
  TriangleExclamationPoint as AlertGlyph,
} from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../demo/i18n'
import { unwired } from '../demo/unwired'

type Translate = ReturnType<typeof useLingui>['t']

/** The fleet's last seven days, one value per day, dated so a readout names its day. */
const week = (values: readonly number[]) =>
  values.map((value, i) => ({ value, at: new Date(Date.UTC(2026, 10, 13 + i, 12)) }))
const HEALTHY = week([6, 6, 5, 6, 6, 6, 5])
const DEPLOYS = week([21, 26, 19, 24, 27, 22, 25])
const FAILURE = week([9.5, 11.5, 21.1, 4.2, 11.1, 9.1, 12])
const MEDIAN = week([181, 176, 170, 179, 168, 174, 172])

// #region stat-group
/** The stat row: four figures of equal weight, each against its base, its target or its trend. */
const fleet = (t: Translate) => (
  <StatGroup variant="strip" label={t(msg`Fleet health`)}>
    <StatCell
      icon={ServerGlyph}
      title={t(msg`Services healthy`)}
      value="5 / 6"
      status={{ tone: 'warn', label: t(msg`1 degraded`) }}
      chart={(box) => (
        <Sparkline
          points={HEALTHY}
          height={box.height}
          reference={6}
          sentence={t(msg`Healthy services per day`)}
        />
      )}
    />
    <StatCell
      icon={RocketGlyph}
      title={t(msg`Deploys`)}
      value={164}
      delta={{ value: '+12%', polarity: 'up-good', label: t(msg`vs last week`) }}
      chart={(box) => (
        <Sparkline points={DEPLOYS} height={box.height} sentence={t(msg`Deploys per day`)} />
      )}
    />
    <StatCell
      icon={AlertGlyph}
      title={t(msg`Failure rate`)}
      value="11.0"
      unit="%"
      delta={{ value: '+2.4 pts', polarity: 'up-bad', label: t(msg`vs last week`) }}
      chart={(box) => (
        <Sparkline
          points={FAILURE}
          height={box.height}
          reference={10}
          sentence={t(msg`Failure rate per day, target 10 %`)}
        />
      )}
    />
    <StatCell
      icon={ClockGlyph}
      title={t(msg`Median duration`)}
      value={174}
      unit="s"
      delta={{ value: '-14 s', polarity: 'up-bad', label: t(msg`vs last week`) }}
      chart={(box) => (
        <Sparkline
          points={MEDIAN}
          height={box.height}
          sentence={t(msg`Median deploy duration per day`)}
        />
      )}
    />
  </StatGroup>
)
// #endregion

/** Merges per day over the 14 days to today, each dated so a hover reads its day beside its count. */
const PER_DAY = [4, 9, 6, 12, 8, 15, 11, 18, 14, 21, 17, 13, 19, 24].map((value, i) => ({
  value,
  at: new Date(2026, 9, 29 + i),
}))

/** The label row under the plot: start, middle, now. */
const X_LABELS = (t: Translate) => ['Oct 29', 'Nov 4', t(msg`Today`)] as const

/** The per-day trend in the box the card owns, over the label row the contract reserves. */
function ShippedTrend({ height }: { height: number | 'fill' }): ReactElement {
  const { t } = useLingui()
  const days = PER_DAY.length
  return (
    <Sparkline
      points={PER_DAY}
      height={height}
      axisLabels={X_LABELS(t)}
      sentence={t`Shipped per day, ${days} days`}
    />
  )
}

const shippedProps = (t: Translate) =>
  ({
    icon: MergeGlyph,
    title: t(msg`Shipped`),
    value: 388,
    sub: t(msg`Most since March`),
    chart: (box: { height: number | 'fill' }) => <ShippedTrend height={box.height} />,
    menu: [
      { id: 'report', label: t(msg`Open report`), href: '#shipped' },
      { id: 'export', label: t(msg`Export CSV`), run: unwired },
    ],
  }) as const

// #region stat-card
const shipped = (t: Translate) => (
  <StatCard
    icon={MergeGlyph}
    title={t(msg`Shipped`)}
    subtitle={t(msg`vs last week`)}
    info={t(msg`Pull requests merged into the default branch in the selected range.`)}
    value={388}
    delta={{ value: '+12%', polarity: 'up-good' }}
    sub={t(msg`Most since March`)}
    href="#shipped"
    chart={(box) => <ShippedTrend height={box.height} />}
    footer={[
      { label: t(msg`Open`), value: 12 },
      { label: t(msg`Merged`), value: 4 },
    ]}
    menu={shippedProps(t).menu}
  />
)
// #endregion

function CardsRoute(): ReactElement {
  const { t } = useLingui()
  const SHIPPED = shippedProps(t)
  return (
    <Page area="cards">
      <Section title={t`Stat row`}>{fleet(t)}</Section>
      <Section title={t`Cards`}>
        <CardGrid narrow="stack">
          {shipped(t)}
          <StatCard
            {...SHIPPED}
            subtitle={t`loading`}
            phase="loading"
            footer={[{ label: t`Open`, value: 12 }]}
          />
          <StatCard
            {...SHIPPED}
            subtitle={t`stale`}
            phase="stale"
            delta={{ value: '-3%', polarity: 'up-good' }}
            status={{ tone: 'warn', label: t`Behind` }}
            footer={[{ label: t`Open`, value: 12 }]}
          />
          <StatCard
            {...SHIPPED}
            subtitle={t`empty`}
            value={null}
            empty={{
              cause: t`No merges in this range`,
              action: { label: t`Widen range`, href: '#range' },
            }}
            footer={[{ label: t`Open`, value: 12 }]}
          />
          <StatCard
            {...SHIPPED}
            subtitle={t`error`}
            phase={{ tag: 'error', retry: unwired }}
            footer={[{ label: t`Open`, value: 12 }]}
          />
          <StatCard
            title={t`Open`}
            value={12}
            unit="PRs"
            status={{ tone: 'good', label: t`On track` }}
          />
        </CardGrid>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/cards')({
  staticData: { title: label(msg`Cards`) },
  component: CardsRoute,
})
