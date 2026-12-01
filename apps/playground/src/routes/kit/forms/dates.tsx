import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { FormField } from 'basalt-ui/controls'
import { Page, Section } from 'basalt-ui/page'
import type { CalendarDate, CalendarRange } from 'basalt-ui/ui/date-picker'
import { DatePicker, DateRangePicker } from 'basalt-ui/ui/date-picker'
import { NumberField } from 'basalt-ui/ui/number-field'
import { Slider } from 'basalt-ui/ui/slider'
import type { ReactElement, ReactNode } from 'react'
import { label } from '../../../demo/i18n'
import { useSpecimen } from './-specimen'

function Pair({ children }: { children: ReactNode }): ReactElement {
  return <div className="grid max-w-5xl gap-6 @regular:grid-cols-2">{children}</div>
}

function Days(): ReactElement {
  const { t } = useLingui()
  const launch = useSpecimen<CalendarDate | null>('2026-12-01')
  const freeze = useSpecimen<CalendarRange | null>({ from: '2026-12-21', to: '2027-01-04' })
  return (
    <Pair>
      <FormField
        label={t`Launch day`}
        description={t`DatePicker: one calendar day, no zone.`}
        field={launch}
      >
        {(bind) => <DatePicker {...bind} aria-label={t`Launch day`} />}
      </FormField>
      <FormField
        label={t`Deploy freeze`}
        description={t`DateRangePicker: reported once both ends are picked.`}
        field={freeze}
      >
        {(bind) => <DateRangePicker {...bind} aria-label={t`Deploy freeze`} />}
      </FormField>
    </Pair>
  )
}

function Scales(): ReactElement {
  const { t } = useLingui()
  const cpu = useSpecimen(60)
  const latency = useSpecimen<[number, number]>([120, 480])
  return (
    <Pair>
      <FormField
        label={t`CPU alert at`}
        description={t`Approximate is fine; 5% steps.`}
        field={cpu}
      >
        {(bind) => (
          <Slider
            {...bind}
            min={0}
            max={100}
            step={5}
            showValue
            format={{ style: 'unit', unit: 'percent' }}
          />
        )}
      </FormField>
      <FormField
        label={t`Latency band (ms)`}
        description={t`Two thumbs, each named.`}
        field={latency}
      >
        {(bind) => (
          <Slider
            {...bind}
            min={0}
            max={1000}
            step={20}
            showValue
            thumbLabels={[t`Lowest latency`, t`Highest latency`]}
            format={{ style: 'unit', unit: 'millisecond' }}
          />
        )}
      </FormField>
    </Pair>
  )
}

function Numbers(): ReactElement {
  const { t } = useLingui()
  const replicas = useSpecimen<number | null>(3)
  const headroom = useSpecimen<number | null>(1.5)
  const price = useSpecimen<number | null>(24.5)
  const errorBudget = useSpecimen<number | null>(0.25)
  return (
    <Pair>
      <FormField
        label={t`Replicas`}
        description={t`A plain integer, from 1 to 20.`}
        field={replicas}
      >
        {(bind) => <NumberField {...bind} min={1} max={20} />}
      </FormField>
      <FormField label={t`Headroom`} description={t`Steps by 0.5.`} field={headroom}>
        {(bind) => (
          <NumberField
            {...bind}
            min={0}
            max={10}
            step={0.5}
            format={{ maximumFractionDigits: 1 }}
          />
        )}
      </FormField>
      <FormField label={t`Price per month`} description={t`Euro, two decimals.`} field={price}>
        {(bind) => (
          <NumberField {...bind} min={0} format={{ style: 'currency', currency: 'EUR' }} />
        )}
      </FormField>
      <FormField
        label={t`Error budget`}
        description={t`A percent of requests; steps by 1%.`}
        field={errorBudget}
      >
        {(bind) => (
          <NumberField {...bind} min={0} max={1} step={0.01} format={{ style: 'percent' }} />
        )}
      </FormField>
    </Pair>
  )
}

/**
 * Dates and numbers: one day and a span of days as zone-less `YYYY-MM-DD` strings, a value and a
 * band on a scale, and a number in four formats.
 */
function DatesRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-forms-dates">
      <Section title={t`Days`} summary={t`DatePicker and DateRangePicker.`}>
        <Days />
      </Section>
      <Section title={t`On a scale`} summary={t`Slider, with one thumb and with two.`}>
        <Scales />
      </Section>
      <Section
        title={t`Numbers`}
        summary={t`NumberField: an integer, a decimal step, currency and percent.`}
      >
        <Numbers />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/forms/dates')({
  staticData: { title: label(msg`Dates and numbers`) },
  component: DatesRoute,
})
