import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { Bars, ChartCard, Strips, useChartFocus } from 'basalt-ui/charts'
import type { BarsSeries } from 'basalt-ui/charts'
import type { ReactElement } from 'react'
import { CALENDAR_SERIES, DEMO_SERIES } from '../series'
import { PRODUCT_CODES } from '../untranslated'

type Change = { id: string; product: string; minutes: number }
type Day = { day: string; others: number; you: number; agents: number; nobody: number }

/** Values a row: one, under five, five, and up to three hundred. */
const COUNTS = [300, 190, 120, 84, 60, 41, 30, 22, 14, 9, 5, 4, 3, 1] as const

/** Ten minutes, an hour, six hours, a day. */
const TICKS = [10, 60, 360, 1440]

/** A repeatable number in 0..1 for the k-th draw of a row. */
const unit = (row: number, k: number): number => {
  const x = Math.sin((row + 1) * 12.9898 + k * 78.233) * 43_758.5453
  return x - Math.floor(x)
}

/** Minutes from filed to live, spread over minutes to days, each row around its own middle. */
const CHANGES: readonly Change[] = COUNTS.flatMap((count, row) => {
  const product = PRODUCT_CODES[row] ?? String(row)
  const middle = 20 * 1.35 ** row
  return Array.from({ length: count }, (_, k) => ({
    id: `${product}-${k + 1}`,
    product,
    minutes: Math.round(middle * 6 ** (unit(row, k) + unit(row, k + 977) - 1)) + 3,
  }))
})

type Bar = Extract<BarsSeries<Day>, { mark: 'bar' }>

const DAYS: readonly Day[] = Array.from({ length: 14 }, (_, i) => ({
  day: String(i + 15),
  others: Math.round(2 + unit(1, i) * 9),
  you: Math.round(1 + unit(2, i) * 6),
  agents: Math.round(3 + unit(3, i) * 12),
  nobody: Math.round(1 + unit(4, i) * 5),
}))

/**
 * Every change as a dot by product on a logarithmic axis, and the changes of each day split by who
 * sees them: what a person notices over the line, the rest under it.
 */
export function StripsSection(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const duration = (minutes: number): string => {
    if (minutes < 60) {
      const n = f.number(Math.round(minutes))
      return t`${n} min`
    }
    if (minutes < 2880) {
      const n = f.number(minutes / 60, { digits: 1 })
      return t`${n} h`
    }
    const n = f.number(minutes / 1440, { digits: 1 })
    return t`${n} d`
  }
  const focus = useChartFocus(CHANGES, {
    announce: (c) => {
      const took = duration(c.minutes)
      return t`${c.id}: ${took}`
    },
  })
  const split = (
    key: Exclude<keyof Day, 'day'>,
    label: string,
    color: NonNullable<Bar['color']>,
  ): Bar => ({ mark: 'bar', key, label, color, y: (d) => d[key] })
  const person: readonly BarsSeries<Day>[] = [
    { ...split('you', t`You`, DEMO_SERIES.signups), values: true },
    split('others', t`Others`, DEMO_SERIES.revenue),
    { ...split('agents', t`Agents`, CALENDAR_SERIES.declined), under: true },
    { ...split('nobody', t`Nobody`, CALENDAR_SERIES.personal), under: true },
  ]
  return (
    <>
      <ChartCard
        title={t`Time to live`}
        subtitle={t`A dot per change`}
        height="tall"
        chart={(box) => (
          <Strips
            height={box.height}
            label={t`Time from filed to live for each product, on a logarithmic axis`}
            data={CHANGES}
            getRow={(c) => c.product}
            getValue={(c) => c.minutes}
            getName={(c) => c.id}
            scale="log"
            format={duration}
            xTicks={TICKS}
            rowEnd={(row) => f.number(COUNTS[PRODUCT_CODES.indexOf(row)] ?? 0)}
            focus={focus}
          />
        )}
      />
      <ChartCard
        title={t`Who sees it`}
        subtitle={t`Changes per day`}
        height="tall"
        chart={(box) => (
          <Bars
            label={t`Changes shipped each day, what a person sees over the line and the rest under it`}
            data={DAYS}
            height={box.height}
            x={{ value: (d) => d.day }}
            series={person}
          />
        )}
      />
    </>
  )
}
