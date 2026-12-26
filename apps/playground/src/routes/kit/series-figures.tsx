/**
 * Who opens it: the sales lead of a shop that takes orders in three channels.
 * The question: which channel brings the orders, and which one is growing?
 * The figures that answer: the orders of each channel this week, each in the hue of its line in the chart below.
 */
import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { IntlScope, useFormat } from 'basalt-ui'
import { StatCell, StatGroup } from 'basalt-ui/cards'
import { ChartCard, Lines } from 'basalt-ui/charts'
import { Facts, Page, Section } from 'basalt-ui/page'
import { groupTokens } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'
import tokens from '../../basalt.tokens'
import { label } from '../../demo/i18n'
import { LIST_RECORDS } from '../../demo/untranslated'

const PAIRS = tokens.series.channels
const REFS = groupTokens('channels', PAIRS)
type Channel = keyof typeof PAIRS

const CHANNELS: readonly { key: Channel; name: MessageDescriptor }[] = [
  { key: 'shop', name: msg`Online shop` },
  { key: 'app', name: msg`Mobile app` },
  { key: 'partners', name: msg`Partner stores` },
]

const ORDERS: Readonly<Record<Channel, readonly number[]>> = {
  shop: [612, 598, 634, 641, 620, 655, 662, 648, 671, 690, 684, 702],
  app: [204, 221, 236, 258, 271, 296, 318, 334, 361, 380, 402, 431],
  partners: [388, 392, 371, 365, 377, 352, 340, 346, 331, 322, 318, 309],
}

const WEEKS = ORDERS.shop.map((shop, i) => ({
  start: new Date(Date.UTC(2026, 8, 7 + i * 7)),
  shop,
  app: ORDERS.app[i] ?? 0,
  partners: ORDERS.partners[i] ?? 0,
}))

/** This week against the one before, as a fraction. */
const change = (channel: Channel): number => {
  const [before = 0, now = 0] = ORDERS[channel].slice(-2)
  return before === 0 ? 0 : (now - before) / before
}

/** This week's orders as the scope around it writes numbers. */
function Orders(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  return (
    <Facts
      rows={CHANNELS.map(({ key, name }) => ({
        label: t(name),
        value: f.number((ORDERS[key].at(-1) ?? 0) * 1000),
      }))}
    />
  )
}

function SeriesFiguresRoute(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  return (
    <Page area="kit-series-figures">
      <StatGroup variant="strip" label={t`Orders this week by channel`}>
        {CHANNELS.map(({ key, name }) => (
          <StatCell
            key={key}
            title={t(name)}
            value={ORDERS[key].at(-1)}
            series={REFS[key]}
            delta={{
              value: f.percent(change(key), {
                maximumFractionDigits: 1,
                signDisplay: 'exceptZero',
              }),
              polarity: 'up-good',
              label: t`vs last week`,
            }}
          />
        ))}
      </StatGroup>
      <ChartCard
        title={t`Orders per week`}
        subtitle={t`By channel, 12 weeks`}
        chart={(box) => (
          <Lines
            label={t`Orders per week by channel, 12 weeks`}
            data={WEEKS}
            height={box.height}
            x={{ value: (w) => w.start }}
            series={CHANNELS.map(({ key, name }) => ({
              mark: 'line' as const,
              key,
              label: t(name),
              color: PAIRS[key],
              y: (w: (typeof WEEKS)[number]) => w[key],
            }))}
          />
        )}
      />
      <Section title={LIST_RECORDS.frankfurt}>
        <IntlScope locale="de-DE">
          <Orders />
        </IntlScope>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/series-figures')({
  staticData: { title: label(msg`Series figures`) },
  component: SeriesFiguresRoute,
})
