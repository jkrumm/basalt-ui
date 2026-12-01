/**
 * The panes of the route-backed account settings (`/kit/account`): one child route each, so the
 * section is the URL's path. Each pane is a `SettingsLayout` of `FormSection`s on one form.
 */
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { FormSection } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { SettingsLayout } from 'basalt-ui/page'
import { Checkbox } from 'basalt-ui/ui/checkbox'
import { Select } from 'basalt-ui/ui/select'
import type { ReactElement } from 'react'
import { ZONE_BERLIN, ZONE_LONDON, ZONE_NEW_YORK } from '../../demo/untranslated'

type Translate = ReturnType<typeof useLingui>['t']

const TIMEZONES = [
  { value: 'europe-berlin', label: ZONE_BERLIN },
  { value: 'europe-london', label: ZONE_LONDON },
  { value: 'america-new-york', label: ZONE_NEW_YORK },
]

const PLANS = [
  { value: 'team', label: msg`Team, 10 seats` },
  { value: 'business', label: msg`Business, 50 seats` },
]

const planOptions = (t: Translate) =>
  PLANS.map((plan) => ({ value: plan.value, label: t(plan.label) }))

/** The pane's two actions: discard resets the form, save submits it. */
const actionsOf = (reset: () => void, t: Translate) =>
  [
    { label: t(msg`Discard`), onClick: reset },
    { label: t(msg`Save changes`), primary: true },
  ] as const

export function ProfilePane(): ReactElement {
  const { t } = useLingui()
  const form = useAppForm({
    defaultValues: { timezone: 'europe-berlin', weekStartsMonday: true },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return (
    <SettingsLayout
      title={t`Profile`}
      description={t`How the inventory reads your dates and times.`}
    >
      <form.AppForm>
        <form.Form>
          <FormSection title={t`Region`} description={t`Applies to every date on every page.`}>
            <form.AppField name="timezone">
              {(f) => (
                <f.FormField id="row-timezone" label={t`Time zone`}>
                  {(bind) => <Select {...bind} aria-label={t`Time zone`} options={TIMEZONES} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="weekStartsMonday">
              {(f) => (
                <f.FormField
                  id="row-week"
                  label={t`Weeks start on Monday`}
                  description={t`Calendars and weekly totals begin on Monday.`}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer actions={actionsOf(() => form.reset(), t)} />
        </form.Form>
      </form.AppForm>
    </SettingsLayout>
  )
}

export function NotificationsPane(): ReactElement {
  const { t } = useLingui()
  const form = useAppForm({
    defaultValues: { lowStock: true, lateDelivery: true, weeklyDigest: false },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return (
    <SettingsLayout
      title={t`Notifications`}
      description={t`Which events reach you, and how often.`}
    >
      <form.AppForm>
        <form.Form>
          <FormSection title={t`Events`} description={t`Sent to the app and by email.`}>
            <form.AppField name="lowStock">
              {(f) => (
                <f.FormField
                  id="row-low"
                  label={t`Low stock`}
                  description={t`A part falls below its reorder point.`}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="lateDelivery">
              {(f) => (
                <f.FormField
                  id="row-late"
                  label={t`Late delivery`}
                  description={t`An order misses its promised date.`}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="weeklyDigest">
              {(f) => (
                <f.FormField
                  id="row-digest"
                  label={t`Weekly digest`}
                  description={t`One summary each Monday morning.`}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer actions={actionsOf(() => form.reset(), t)} />
        </form.Form>
      </form.AppForm>
    </SettingsLayout>
  )
}

export function BillingPane(): ReactElement {
  const { t } = useLingui()
  const form = useAppForm({
    defaultValues: { plan: 'team', invoicesByEmail: true },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return (
    <SettingsLayout
      title={t`Billing`}
      description={t`The plan the workspace is on and where invoices go.`}
    >
      <form.AppForm>
        <form.Form>
          <FormSection title={t`Plan`} description={t`Changes apply from the next billing period.`}>
            <form.AppField name="plan">
              {(f) => (
                <f.FormField id="row-plan" label={t`Plan`}>
                  {(bind) => <Select {...bind} aria-label={t`Plan`} options={planOptions(t)} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="invoicesByEmail">
              {(f) => (
                <f.FormField
                  id="row-invoices"
                  label={t`Invoices by email`}
                  description={t`Each invoice goes to the billing contact.`}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer actions={actionsOf(() => form.reset(), t)} />
        </form.Form>
      </form.AppForm>
    </SettingsLayout>
  )
}
