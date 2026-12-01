import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { type Format, useFormat, useControl } from 'basalt-ui'
import { StatCell, StatGroup } from 'basalt-ui/cards'
import { Bars, ChartCard } from 'basalt-ui/charts'
import { filterSlot, spec } from 'basalt-ui/controls'
import { Page, PageBar, ToastHost } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { notify } from 'basalt-ui'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { FLEET6_SERIES } from '../../demo/series'
import { ROOT } from '../../queries/shell-6'
import { server } from './server'
import type { Overview } from './server'

const WINDOWS = ['7d', '14d', '30d'] as const
export const DAYS: Record<(typeof WINDOWS)[number], number> = { '7d': 7, '14d': 14, '30d': 30 }

/** The page's one filter: how many days the figures and the bars cover. */
export const overview = defineControls({
  id: 'fleet6-overview',
  scope: 'page',
  fields: {
    window: field.enum(WINDOWS, '14d').labels({
      '7d': label(msg`7 days`),
      '14d': label(msg`14 days`),
      '30d': label(msg`30 days`),
    }),
  },
})

const NONE = { deploys: 0, failed: 0, rolledBack: 0, medianS: 0 }

function signed(f: Format, n: number, unit = ''): string {
  return `${f.number(n, { digits: unit === '%' ? 0 : 1, signDisplay: 'exceptZero' })}${unit}`
}

/** The overview: `data` is absent while the route is pending, so every slot is drawn held. */
export function OverviewPage({ data }: { data: Overview | undefined }): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const router = useRouter()
  const queryClient = useQueryClient()
  const [window] = useControl(overview.field.window)
  const days = DAYS[window]
  const ready = data !== undefined
  const now = data?.now ?? NONE
  const prior = data?.prior ?? NONE
  const rate = (totals: typeof NONE): number =>
    totals.deploys === 0 ? 0 : (1 - (totals.failed + totals.rolledBack) / totals.deploys) * 100
  const against = t`vs prior`
  const empty = ready && now.deploys === 0
  const peak = data?.days.reduce(
    (best, d) => {
      const total = d.succeeded + d.failed + d.rolledBack
      return total > best.total ? { total, day: d.day } : best
    },
    { total: 0, day: 0 },
  )
  const successDelta = signed(f, rate(now) - rate(prior))
  const failingServices = data?.services ?? 0
  const peakDate = peak === undefined ? '' : f.date(peak.day, 'short')

  const refresh = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: [ROOT] })
    await router.invalidate()
  }
  const arm = (): void => {
    server.failNext()
    notify('info', { message: t`The next call will fail. Refresh to see it.` })
  }

  return (
    <Page area="fleet6-overview">
      <PageBar
        title={t`Fleet overview`}
        controls={filterSlot([spec(overview.field.window, t`Window`)])}
        actions={[
          { id: 'refresh', label: t`Refresh`, primary: true, onClick: () => void refresh() },
          { id: 'fail', label: t`Fail next call`, onClick: arm },
        ]}
      />
      <StatGroup variant="strip" label={t`Health`}>
        <StatCell
          title={t`Deploys`}
          phase={ready ? 'ready' : 'loading'}
          value={ready ? now.deploys : null}
          delta={{
            value:
              ready && prior.deploys > 0
                ? signed(f, ((now.deploys - prior.deploys) / prior.deploys) * 100, '%')
                : '',
            polarity: 'up-good',
            label: against,
          }}
        />
        <StatCell
          title={t`Success rate`}
          phase={ready ? 'ready' : 'loading'}
          value={ready && !empty ? f.number(rate(now), { digits: 1 }) : null}
          unit="%"
          delta={{
            value: ready && !empty && prior.deploys > 0 ? t`${successDelta} pts` : '',
            polarity: 'up-good',
            label: against,
          }}
        />
        <StatCell
          title={t`Median duration`}
          phase={ready ? 'ready' : 'loading'}
          value={ready && !empty ? now.medianS : null}
          unit="s"
          sub={ready && !empty ? t`Prior ${days} days: ${prior.medianS} s` : ''}
        />
        <StatCell
          title={t`Failing services`}
          phase={ready ? 'ready' : 'loading'}
          value={ready ? (data?.failing ?? 0) : null}
          unit={ready ? t`of ${failingServices}` : ''}
          status={{
            tone: ready && data?.failing === 0 ? 'good' : 'bad',
            label: ready ? (data?.failing === 0 ? t`All healthy` : t`Latest failed`) : '',
          }}
        />
      </StatGroup>
      <ChartCard
        title={t`Deploys per day`}
        subtitle={t`By outcome, UTC`}
        phase={ready ? 'ready' : 'loading'}
        height="tall"
        empty={
          empty ? { cause: t`Nothing shipped in ${days} days. A first deploy shows here.` } : null
        }
        figure={{
          value: ready && peak !== undefined && !empty ? peak.total : null,
          unit: t`deploys`,
          period: ready && peak !== undefined && !empty ? t`busiest day, ${peakDate}` : '',
        }}
        chart={(box) =>
          data === undefined ? null : (
            <Bars
              label={t`Deploys per day, stacked by outcome`}
              data={data.days}
              height={box.height}
              x={{ value: (d) => new Date(d.day), format: (x) => f.date(new Date(x), 'short') }}
              y={{ title: t`Deploys` }}
              series={[
                {
                  mark: 'bar',
                  key: 'succeeded',
                  label: t`Succeeded`,
                  color: FLEET6_SERIES.succeeded,
                  y: (d) => d.succeeded,
                },
                {
                  mark: 'bar',
                  key: 'rolledBack',
                  label: t`Rolled back`,
                  color: FLEET6_SERIES.rolledBack,
                  y: (d) => d.rolledBack,
                },
                {
                  mark: 'bar',
                  key: 'failed',
                  label: t`Failed`,
                  color: FLEET6_SERIES.failed,
                  y: (d) => d.failed,
                },
              ]}
            />
          )
        }
      />
      {/* owner-review-2: the playground root mounts no ToastHost, so the page mounts the one its notify needs */}
      <ToastHost />
    </Page>
  )
}
