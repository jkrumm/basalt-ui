import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { FormSection } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { Checkbox, CheckboxGroup } from 'basalt-ui/ui/checkbox'
import {
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
} from 'basalt-ui/ui/combobox'
import { DatePicker, DateRangePicker } from 'basalt-ui/ui/date-picker'
import { FileUpload } from 'basalt-ui/ui/file-upload'
import type { CalendarDate, CalendarRange } from 'basalt-ui/ui/date-picker'
import { Input } from 'basalt-ui/ui/input'
import { NumberField } from 'basalt-ui/ui/number-field'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import { Segmented } from 'basalt-ui/ui/segmented'
import { Select } from 'basalt-ui/ui/select'
import { Slider } from 'basalt-ui/ui/slider'
import { Textarea } from 'basalt-ui/ui/textarea'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { useUnsavedGuard } from 'basalt-ui/router'
import { LeaveConfirm } from 'basalt-ui/ui/leave-confirm'
import { URL_SAMPLE } from '../../../demo/untranslated'
import {
  ENVIRONMENTS,
  EVENTS,
  LANGUAGES,
  SIZES,
  STRATEGIES,
  TIME_ZONES,
  languageLabel,
  later,
  translateOptions,
} from './-specimen'
import type { Strategy } from './-specimen'

const LANGUAGE_CODES = LANGUAGES.map((l) => l.value)

type Settings = {
  logo: File[]
  name: string
  slug: string
  about: string
  zone: string | null
  environment: string | null
  autoDeploy: boolean
  strategy: Strategy
  canary: number
  parallel: number | null
  size: string
  events: string[]
  email: string
  languages: string[]
  freeze: CalendarRange | null
  review: CalendarDate | null
}

const SAVED: Settings = {
  logo: [],
  name: 'Acme platform',
  slug: 'acme',
  about: 'The services behind checkout, search and the ledger.',
  zone: 'Europe/Berlin',
  environment: 'production',
  autoDeploy: true,
  strategy: 'rolling',
  canary: 5,
  parallel: 2,
  size: 'm',
  events: ['deploy-failed', 'incident'],
  email: 'oncall@example.com',
  languages: ['en', 'de'],
  freeze: { from: '2026-12-21', to: '2027-01-04' },
  review: '2027-01-15',
}

const NAME = z.string().min(2, { error: () => i18n._(msg`Use at least 2 characters.`) })
const SLUG = z.string().regex(/^[a-z0-9-]{2,32}$/, {
  error: () => i18n._(msg`Use 2 to 32 lowercase letters, digits or dashes.`),
})
const EMAIL = z.email({ error: () => i18n._(msg`Enter an address, like oncall@example.com.`) })
const PARALLEL = z
  .number({ error: () => i18n._(msg`Enter a number.`) })
  .int()
  .min(1, { error: () => i18n._(msg`At least 1.`) })
  .max(10, { error: () => i18n._(msg`At most 10.`) })

/**
 * A long settings form: four `FormSection`s of settings rows, one TanStack form across them and one
 * sticky save footer that says when something is unsaved.
 * Leaving with unsaved changes asks first (`useUnsavedGuard` from `basalt-ui/router`).
 */
export function SettingsForm(): ReactElement {
  const { t } = useLingui()
  const { locale } = useFormat()
  const form = useAppForm({
    // useAppForm checks each field on blur, every field on submit, and after a submit on every change, so a fix
    // clears its error at once.
    defaultValues: SAVED,
    onSubmit: async ({ value, formApi }) => {
      await later(600)
      formApi.reset(value)
    },
  })
  const guard = useUnsavedGuard(form)
  return (
    <form.AppForm>
      <form.Form className="flex max-w-3xl flex-col gap-4">
        <div className="flex flex-col gap-4">
          <FormSection
            title={t`General`}
            description={t`How the workspace is named and where it lives. One TanStack form across the four sections, bound through FormField.`}
          >
            <form.AppField name="name" validators={{ onDynamic: NAME }}>
              {(f) => (
                <f.FormField
                  label={t`Workspace name`}
                  description={t`Shown in the header and in emails.`}
                  required
                >
                  {(bind) => <Input {...bind} autoComplete="organization" />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="slug" validators={{ onDynamic: SLUG }}>
              {(f) => (
                <f.FormField label={t`URL slug`} description={URL_SAMPLE} required>
                  {(bind) => <Input {...bind} autoComplete="off" spellCheck={false} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="logo">
              {(f) => (
                <f.FormField
                  label={t`Logo`}
                  description={t`Square, shown in the header and on invoices.`}
                >
                  {(bind) => (
                    <FileUpload {...bind} accept="image/png,image/svg+xml" maxSize={1_048_576} />
                  )}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="about">
              {(f) => (
                <f.FormField label={t`Description`} description={t`Shown to new members.`}>
                  {(bind) => <Textarea {...bind} rows={3} autoComplete="off" />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="zone">
              {(f) => (
                <f.FormField label={t`Time zone`} description={t`Schedules and digests run in it.`}>
                  {(bind) => (
                    <Combobox {...bind} items={TIME_ZONES}>
                      <ComboboxInput aria-label={t`Time zone`} placeholder={t`Search zones`} />
                      <ComboboxContent empty={t`No zone matches.`}>
                        {(zone: string) => (
                          <ComboboxItem key={zone} value={zone}>
                            {zone}
                          </ComboboxItem>
                        )}
                      </ComboboxContent>
                    </Combobox>
                  )}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="environment">
              {(f) => (
                <f.FormField
                  label={t`Default environment`}
                  description={t`Where a new service deploys first.`}
                >
                  {(bind) => (
                    <Select
                      {...bind}
                      aria-label={t`Default environment`}
                      options={translateOptions(t, ENVIRONMENTS)}
                    />
                  )}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <FormSection title={t`Deploys`} description={t`How a merge reaches production.`}>
            <form.AppField name="autoDeploy">
              {(f) => (
                <f.FormField
                  label={t`Deploy main on push`}
                  description={t`A checkbox, not a switch: it applies when the form is saved.`}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="strategy">
              {(f) => (
                <f.FormField
                  label={t`Rollout`}
                  description={t`How a deploy replaces the running version.`}
                >
                  {(bind) => <RadioGroup {...bind} options={translateOptions(t, STRATEGIES)} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.Subscribe selector={(state) => state.values.strategy}>
              {(strategy) =>
                strategy === 'canary' ? (
                  <form.AppField name="canary">
                    {(f) => (
                      <f.FormField
                        label={t`Canary share`}
                        description={t`Of traffic, before the rest.`}
                      >
                        {(bind) => (
                          <Slider
                            {...bind}
                            min={1}
                            max={50}
                            step={1}
                            showValue
                            format={{ style: 'unit', unit: 'percent' }}
                          />
                        )}
                      </f.FormField>
                    )}
                  </form.AppField>
                ) : null
              }
            </form.Subscribe>
            <form.AppField name="parallel" validators={{ onDynamic: PARALLEL }}>
              {(f) => (
                <f.FormField
                  label={t`Parallel deploys`}
                  description={t`Services that roll out at once.`}
                  required
                >
                  {(bind) => <NumberField {...bind} min={1} max={10} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="size">
              {(f) => (
                <f.FormField
                  label={t`Instance size`}
                  description={t`For new services; each can override it.`}
                >
                  {(bind) => <Segmented {...bind} options={SIZES} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <FormSection title={t`Notifications`} description={t`Who hears about what.`}>
            <form.AppField name="events">
              {(f) => (
                <f.FormField label={t`Notify when`} description={t`Sent to the alert address.`}>
                  {(bind) => <CheckboxGroup {...bind} options={translateOptions(t, EVENTS)} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="email" validators={{ onDynamic: EMAIL }}>
              {(f) => (
                <f.FormField
                  label={t`Alert address`}
                  description={t`A team list, not a person.`}
                  required
                >
                  {(bind) => <Input {...bind} type="email" autoComplete="email" />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="languages">
              {(f) => (
                <f.FormField label={t`Digest languages`} description={t`One digest per language.`}>
                  {(bind) => (
                    <Combobox
                      {...bind}
                      multiple
                      items={LANGUAGE_CODES}
                      itemToStringLabel={(code: string) => languageLabel(code, locale)}
                    >
                      <ComboboxChips
                        aria-label={t`Digest languages`}
                        placeholder={t`Add a language`}
                        itemToLabel={(code: string) => languageLabel(code, locale)}
                      />
                      <ComboboxContent empty={t`No language matches.`}>
                        {(code: string) => (
                          <ComboboxItem key={code} value={code}>
                            {languageLabel(code, locale)}
                          </ComboboxItem>
                        )}
                      </ComboboxContent>
                    </Combobox>
                  )}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <FormSection title={t`Maintenance`} description={t`When nothing ships.`}>
            <form.AppField name="freeze">
              {(f) => (
                <f.FormField
                  label={t`Deploy freeze`}
                  description={t`No deploys start in this span.`}
                >
                  {(bind) => <DateRangePicker {...bind} aria-label={t`Deploy freeze`} />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="review">
              {(f) => (
                <f.FormField
                  label={t`Next review`}
                  description={t`The owners get a reminder that day.`}
                >
                  {(bind) => <DatePicker {...bind} aria-label={t`Next review`} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer
            sticky
            actions={[
              {
                label: t`Discard changes`,
                onClick: () => {
                  form.reset()
                },
              },
              { label: t`Save settings`, primary: true },
            ]}
          />
        </div>
      </form.Form>
      <LeaveConfirm guard={guard} />
    </form.AppForm>
  )
}
