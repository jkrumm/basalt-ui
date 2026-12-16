import { useFormat } from 'basalt-ui'
import { BarList } from 'basalt-ui/cards'
import type { Delta, Empty, Fact, Phase, Verdict } from 'basalt-ui/cards'
import { ChartCard, Heatmap, useChartFocus } from 'basalt-ui/charts'
import { CardGrid, Page, PageBar } from 'basalt-ui/page'
import { BASALT } from 'basalt-ui/tokens'
import { INBOX_SERIES } from '../../../demo/series'
import type { ScenarioProps } from '../../shot-state'
import { DAY_MS, SURGE_DAY, WEEK_START, WINDOW_END, WINDOW_START, messagesNamed } from './fixture'
import { ageDays, dayKey, summarize } from './summary'
import type { Cell, Row, Summary } from './summary'

const noop = (): void => undefined
const MESSAGES = messagesNamed(undefined)
const SERIES = [
  { key: 'tagged', label: 'Tagged', color: INBOX_SERIES.tagged },
  { key: 'untagged', label: 'Untagged', color: INBOX_SERIES.untagged },
] as const
const EMPTY_CAUSE: Empty = {
  cause: 'No mail arrived in 14 days. New messages appear here as they land.',
}
const TICK_DAYS = [WINDOW_START, WEEK_START, SURGE_DAY, WINDOW_END - DAY_MS].map(dayKey)

const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `\u2212${Math.abs(n)}` : '0')

type Rest = {
  value: number
  delta: Delta
  status: Verdict
  footer: readonly [Fact, Fact]
}

/** The headline and footer at rest: the week across every source, whatever is focused. */
function restOf({ s, number }: { s: Summary; number: (n: number) => string }): Rest {
  const oldest = (at: number | null): Fact => ({
    label: 'Oldest',
    value: at === null ? 'None' : `${ageDays(at)} days`,
  })
  const untaggedOf = (untagged: number, of: number): Fact => ({
    label: 'Untagged',
    value: `${number(untagged)} of ${number(of)}`,
  })
  const older = (n: number, untagged: number, recentLabel: string): Verdict =>
    n > 0
      ? { tone: 'warn', label: `${number(n)} untagged 7+ days` }
      : { tone: 'neutral', label: untagged > 0 ? recentLabel : 'All mail tagged' }
  return {
    value: s.week,
    delta: {
      value:
        s.previous === 0
          ? `+${number(s.week)}`
          : `${signed(Math.round((s.week / s.previous - 1) * 100))}%`,
      polarity: 'neutral',
      label: 'vs prior 7 days',
    },
    status: older(s.older, s.untagged, `${number(s.untagged)} untagged`),
    footer: [untaggedOf(s.untagged, s.week), oldest(s.oldestUntagged)],
  }
}

/** The readout line: the focused source or cell, or the week when nothing is focused. */
function periodOf({
  span,
  s,
  day,
}: {
  span: readonly Cell[]
  s: Summary
  day: (at: number) => string
}): string {
  const first = span[0]
  if (first === undefined) return 'messages, last 7 days'
  if (span.length === 1) return `messages from ${first.name}, ${day(first.at)}: ${first.count}`
  const row = s.rows.find((r) => r.id === first.source)
  if (row === undefined) throw new Error(`no row for source ${first.source}`)
  return `messages from ${row.name}, last 7 days: ${row.week}`
}

export function ExprN54Scenario({ shotState, fixture }: ScenarioProps) {
  const f = useFormat()
  const s = summarize(
    shotState === 'empty' ? [] : fixture === undefined ? MESSAGES : messagesNamed(fixture),
  )
  const phase: Phase =
    shotState === 'loading'
      ? 'loading'
      : shotState === 'error'
        ? { tag: 'error', retry: noop, message: 'The mail service did not answer.' }
        : 'ready'
  const ready = phase === 'ready'
  const dayName = (at: number): string => `${f.date(at, 'weekday')} ${new Date(at).getUTCDate()}`
  const dayLong = (at: number): string => `${f.date(at, 'weekday')} ${f.date(at, 'short')}`
  const rowOf = (id: string): Row | undefined => s.rows.find((r) => r.id === id)
  const focus = useChartFocus(s.cells, {
    announce: (c) =>
      `${c.name}, ${dayLong(c.at)}: ${f.number(c.count)} messages, ${f.number(c.untagged)} untagged, ${f.number(c.unread)} unread`,
    announceSpan: (items) => {
      const row = rowOf(items[0]?.source ?? '')
      return row === undefined
        ? ''
        : `${row.name}: ${f.number(row.week)} messages in 7 days, ${f.number(row.untagged)} untagged, ${f.number(row.older)} older than 7 days`
    },
  })
  const rest = ready ? restOf({ s, number: f.number }) : undefined
  const period = ready ? periodOf({ span: focus.span, s, day: dayName }) : undefined
  const held: Fact = { label: '', value: '' }
  return (
    <Page area="expr-n54">
      <PageBar title="Work inbox, last 14 days" />
      <CardGrid min="regular">
        <ChartCard
          title="Mail by source and day"
          subtitle="Messages per source, UTC"
          phase={phase}
          empty={s.messages === 0 ? EMPTY_CAUSE : null}
          height="tall"
          figure={{
            value: rest?.value ?? null,
            period,
            delta: rest?.delta,
            status: rest?.status,
          }}
          footer={
            rest?.footer ?? [
              { ...held, label: 'Untagged' },
              { ...held, label: 'Oldest' },
            ]
          }
          chart={(box) => (
            <Heatmap
              label="Messages received per source and day over the last 14 days"
              data={s.cells}
              height={box.height}
              focus={focus}
              tooltip={false}
              y={{ value: (c) => c.name, order: s.rows.map((r) => r.name) }}
              x={{
                value: (c) => c.day,
                order: s.cells.filter((c) => c.source === s.rows[0]?.id).map((c) => c.day),
                format: (day) => dayName(Date.parse(day)),
                ticks: TICK_DAYS,
              }}
              value={(c) => c.count}
              color={{ light: BASALT.ink, dark: BASALT.ink }}
              domain={[0, Math.max(s.max, 1)]}
              annotate={(c) =>
                c.usual > 0 && c.count >= 10 && c.count >= 2.5 * c.usual
                  ? `${Math.round(c.count / c.usual)}x`
                  : null
              }
              legend={{ label: 'Messages per day' }}
            />
          )}
        />
        <BarList
          title="Most mail, tagged or not"
          subtitle="Last 7 days; older is untagged mail past 7 days"
          phase={phase}
          empty={null}
          bodyRows={8}
          format={f.number}
          series={SERIES}
          focus={{ focus, holds: (row, c) => c.source === row.key }}
          items={s.rows.map((r) => ({
            key: r.id,
            label: r.name,
            value: r.week,
            secondary: r.older > 0 ? `${f.number(r.older)} older` : '',
            parts: { tagged: r.tagged, untagged: r.untagged },
          }))}
        />
      </CardGrid>
      {focus.live}
    </Page>
  )
}
