/**
 * `RowList` on its own: the four row shapes the owner's review found hand-written (n02, n04, n07
 * and c10), quiet by default, one with the hairline opt-in, the first joined to a focus.
 * `basalt-ui shot /scenarios/row-list` is the Spec's evidence beside n07.
 */
import { msg } from '@lingui/core/macro'
import { useMemo } from 'react'
import type { ReactElement } from 'react'
import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import type { Format } from 'basalt-ui'
import { RowList } from 'basalt-ui/cards'
import type { Phase } from 'basalt-ui/cards'
import { useChartFocus } from 'basalt-ui/charts'
import { Page, PageBar } from 'basalt-ui/page'
import type { ScenarioProps } from '../shot-state'

type Item = Parameters<typeof RowList>[0]['items'][number]
type Translate = ReturnType<typeof useLingui>['t']

/** When each Issue's age started: the absolute time its value names on hover. */
const SINCE = {
  a: Date.UTC(2026, 10, 9, 5, 40),
  b: Date.UTC(2026, 10, 10, 3, 5),
  c: Date.UTC(2026, 10, 10, 22, 20),
  d: Date.UTC(2026, 10, 11, 13, 0),
  e: Date.UTC(2026, 10, 12, 2, 15),
  f: Date.UTC(2026, 10, 12, 4, 30),
}

const issuesOf = (t: Translate, f: Format): readonly Item[] => [
  {
    key: 'a',
    label: 'issue_2283',
    meta: t(msg`building`),
    detail: 'Lists: a bare border paints ink',
    value: '3.1 d',
    valueTooltip: f.dateTime(SINCE.a),
    valueDetail: '2.4× of 1.3 d',
  },
  {
    key: 'b',
    label: 'issue_2271',
    meta: t(msg`review`),
    detail: 'Table filters on the phone',
    value: '2.2 d',
    valueTooltip: f.dateTime(SINCE.b),
    valueDetail: '1.7× of 1.3 d',
  },
  {
    key: 'c',
    label: 'issue_2260',
    meta: t(msg`verify`),
    detail: 'Chart hover sweep',
    value: '1.4 d',
    valueTooltip: f.dateTime(SINCE.c),
    valueDetail: '1.1× of 1.3 d',
  },
  {
    key: 'd',
    label: 'issue_2254',
    meta: t(msg`building`),
    detail: 'Interval track kind',
    value: '19 h',
    valueTooltip: f.dateTime(SINCE.d),
    valueDetail: '0.6× of 1.3 d',
  },
  {
    key: 'e',
    label: 'issue_2249',
    meta: t(msg`queued`),
    detail: 'Page top spacing',
    value: '6 h',
    valueTooltip: f.dateTime(SINCE.e),
    valueDetail: '0.2× of 1.3 d',
  },
  {
    key: 'f',
    label: 'issue_2241',
    meta: t(msg`review`),
    detail: 'Showcase page',
    value: '4 h',
    valueTooltip: f.dateTime(SINCE.f),
    valueDetail: '0.2× of 1.3 d',
  },
]

const windowsOf = (t: Translate): readonly Item[] => [
  { key: 'w1', label: t(msg`Mon 06:00 – 09:00`), value: '3 h' },
  { key: 'w2', label: t(msg`Mon 17:00 – 19:00`), value: '2 h' },
  { key: 'w3', label: t(msg`Tue 14:00 – 15:00`), value: '1 h' },
  { key: 'w4', label: t(msg`Wed 07:00 – 11:00`), value: '4 h' },
  { key: 'w5', label: t(msg`Thu 16:00 – 17:00`), value: '1 h' },
]

const nightsOf = (t: Translate): readonly Item[] => [
  {
    key: 'n1',
    label: 'Fri 20 Nov',
    status: { tone: 'accent', label: t(msg`Best`) },
    detail: t(msg`Moon sets 21:40`),
    value: '71°',
  },
  {
    key: 'n2',
    label: 'Sat 21 Nov',
    status: { tone: 'neutral', label: t(msg`Clear`) },
    detail: t(msg`Moon up all night`),
    value: '64°',
  },
  {
    key: 'n3',
    label: 'Sun 22 Nov',
    status: { tone: 'warn', label: t(msg`Haze`) },
    detail: t(msg`Thin cloud after 02:00`),
    value: '58°',
  },
  {
    key: 'n4',
    label: 'Mon 23 Nov',
    status: { tone: 'bad', label: t(msg`Ruled out`) },
    detail: t(msg`Cloud cover 90 %`),
    value: '—',
  },
]

const hopsOf = (t: Translate): readonly Item[] => [
  { key: 'h0', label: 'sg-prod-web', meta: t(msg`security group`), value: '0' },
  {
    key: 'h1',
    label: 'i-0a1b2c',
    meta: t(msg`instance · via sg-prod-web`),
    indent: 1,
    status: { tone: 'bad', label: t(msg`Affected`) },
    value: '1',
  },
  { key: 'h2', label: 'vol-77aa', meta: t(msg`volume · via i-0a1b2c`), indent: 2, value: '2' },
  { key: 'h3', label: 'snap-12cd', meta: t(msg`snapshot · via vol-77aa`), indent: 3, value: '3' },
]

export function RowListScenario({ shotState }: ScenarioProps): ReactElement {
  const { t } = useLingui()
  const phase: Phase | undefined = shotState === 'loading' ? 'loading' : undefined
  const f = useFormat()
  const issues = useMemo(() => issuesOf(t, f), [t, f])
  const nights = useMemo(() => nightsOf(t), [t])
  const hops = useMemo(() => hopsOf(t), [t])
  const items = shotState === 'empty' ? [] : issues
  const focus = useChartFocus(items, { announce: (item) => item.label })
  return (
    <Page area="row-list">
      <PageBar title={t`Row lists`} />
      <div className="grid items-start gap-3 p-3 @wide:grid-cols-2">
        <RowList
          title={t`Open Issues`}
          subtitle={t`Longest past typical first`}
          items={items}
          lines={2}
          mono
          bodyRows={5}
          focus={{ focus, id: (item) => item.key ?? item.label }}
          phase={phase}
        />
        <RowList title={t`Ride windows`} items={windowsOf(t)} mono bodyRows={5} phase={phase} />
        <RowList
          title={t`Verdict for each night`}
          items={nights}
          lines={2}
          bodyRows={4}
          phase={phase}
        />
        <RowList
          title={t`Resources by hop`}
          subtitle={t`separator: hairline`}
          items={hops}
          mono
          separator="hairline"
          bodyRows={4}
          phase={phase}
        />
      </div>
    </Page>
  )
}
