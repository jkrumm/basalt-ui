/**
 * The panes of the route-backed account settings (`/kit/account`): one child route each, so the
 * section is the URL's path. Each pane is a `SettingsLayout` of `FormSection`s on one form.
 */
import { FormSection } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { SettingsLayout } from 'basalt-ui/page'
import { Checkbox } from 'basalt-ui/ui/checkbox'
import { Select } from 'basalt-ui/ui/select'
import type { ReactElement } from 'react'

const TIMEZONES = [
  { value: 'europe-berlin', label: 'Europe/Berlin' },
  { value: 'europe-london', label: 'Europe/London' },
  { value: 'america-new-york', label: 'America/New York' },
]

const PLANS = [
  { value: 'team', label: 'Team, 10 seats' },
  { value: 'business', label: 'Business, 50 seats' },
]

/** The pane's two actions: discard resets the form, save submits it. */
const actionsOf = (reset: () => void) =>
  [
    { label: 'Discard', onClick: reset },
    { label: 'Save changes', primary: true },
  ] as const

export function ProfilePane(): ReactElement {
  const form = useAppForm({
    defaultValues: { timezone: 'europe-berlin', weekStartsMonday: true },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return (
    <SettingsLayout title="Profile" description="How the inventory reads your dates and times.">
      <form.AppForm>
        <form.Form>
          <FormSection title="Region" description="Applies to every date on every page.">
            <form.AppField name="timezone">
              {(f) => (
                <f.FormField id="row-timezone" label="Time zone">
                  {(bind) => <Select {...bind} aria-label="Time zone" options={TIMEZONES} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="weekStartsMonday">
              {(f) => (
                <f.FormField
                  id="row-week"
                  label="Weeks start on Monday"
                  description="Calendars and weekly totals begin on Monday."
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer actions={actionsOf(() => form.reset())} />
        </form.Form>
      </form.AppForm>
    </SettingsLayout>
  )
}

export function NotificationsPane(): ReactElement {
  const form = useAppForm({
    defaultValues: { lowStock: true, lateDelivery: true, weeklyDigest: false },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return (
    <SettingsLayout title="Notifications" description="Which events reach you, and how often.">
      <form.AppForm>
        <form.Form>
          <FormSection title="Events" description="Sent to the app and by email.">
            <form.AppField name="lowStock">
              {(f) => (
                <f.FormField
                  id="row-low"
                  label="Low stock"
                  description="A part falls below its reorder point."
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="lateDelivery">
              {(f) => (
                <f.FormField
                  id="row-late"
                  label="Late delivery"
                  description="An order misses its promised date."
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="weeklyDigest">
              {(f) => (
                <f.FormField
                  id="row-digest"
                  label="Weekly digest"
                  description="One summary each Monday morning."
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer actions={actionsOf(() => form.reset())} />
        </form.Form>
      </form.AppForm>
    </SettingsLayout>
  )
}

export function BillingPane(): ReactElement {
  const form = useAppForm({
    defaultValues: { plan: 'team', invoicesByEmail: true },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return (
    <SettingsLayout
      title="Billing"
      description="The plan the workspace is on and where invoices go."
    >
      <form.AppForm>
        <form.Form>
          <FormSection title="Plan" description="Changes apply from the next billing period.">
            <form.AppField name="plan">
              {(f) => (
                <f.FormField id="row-plan" label="Plan">
                  {(bind) => <Select {...bind} aria-label="Plan" options={PLANS} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="invoicesByEmail">
              {(f) => (
                <f.FormField
                  id="row-invoices"
                  label="Invoices by email"
                  description="Each invoice goes to the billing contact."
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer actions={actionsOf(() => form.reset())} />
        </form.Form>
      </form.AppForm>
    </SettingsLayout>
  )
}
