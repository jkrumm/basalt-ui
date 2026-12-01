import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useControl } from 'basalt-ui'
import { revalidateLogic, useForm } from '@tanstack/react-form'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { FormField, FormFooter, FormSection, toSubmitErrors } from 'basalt-ui/controls'
import { EmptyState, InnerNav, Page, PageBar, SplitPage } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { CheckboxGroup } from 'basalt-ui/ui/checkbox'
import { Input } from 'basalt-ui/ui/input'
import { NumberField } from 'basalt-ui/ui/number-field'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import { Select } from 'basalt-ui/ui/select'
import { Skeleton } from 'basalt-ui/ui/skeleton'
import { Switch } from 'basalt-ui/ui/switch'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { useUnsavedGuard } from 'basalt-ui/router'
import { LeaveConfirm } from 'basalt-ui/ui/leave-confirm'
import { label } from '../../demo/i18n'
import { SLUG_EXAMPLE } from '../../demo/untranslated'
import { ROOT } from '../../queries/shell-6'
import { server } from './server'
import type { Settings } from './server'

type Translate = ReturnType<typeof useLingui>['t']

const SECTIONS = ['general', 'deploys', 'notifications'] as const

/** The section is a push field: each section is a history entry, and the list draws its links from it. */
export const settingsStore = defineControls({
  id: 'fleet6-settings',
  scope: 'page',
  fields: {
    section: field.enum(SECTIONS, 'general', { history: 'push' }).labels({
      general: label(msg`General`),
      deploys: label(msg`Deploys`),
      notifications: label(msg`Notifications`),
    }),
  },
})
const section = settingsStore.field.section

const groupsOf = (t: Translate) =>
  [
    { id: 'team', label: t(msg`Basics`), items: [{ id: 'general', label: t(msg`General`) }] },
    {
      id: 'pipeline',
      label: t(msg`Pipeline`),
      items: [
        { id: 'deploys', label: t(msg`Deploys`) },
        { id: 'notifications', label: t(msg`Notifications`) },
      ],
    },
  ] as const

const ZONES = ['Europe/Berlin', 'Europe/London', 'America/New_York', 'Asia/Singapore'].map((z) => ({
  value: z,
  label: z,
}))

/** Saves a patch to the server, then refreshes what the route loaded. */
function useSave(): (patch: Partial<Settings>) => Promise<void> {
  const queryClient = useQueryClient()
  const router = useRouter()
  return async (patch) => {
    await server.saveSettings(patch)
    await queryClient.invalidateQueries({ queryKey: [ROOT, 'settings'] })
    await router.invalidate()
  }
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

/** One section's form: its own TanStack form and save, so a section saves what it shows. */
function useSectionForm<V extends Partial<Settings>>(values: V) {
  const save = useSave()
  const form = useForm({
    defaultValues: values,
    validationLogic: revalidateLogic({ mode: 'blur', modeAfterSubmission: 'change' }),
    validators: { onSubmitAsync: toSubmitErrors(save) },
    onSubmit: ({ value, formApi }) => formApi.reset(value),
  })
  return { form, guard: useUnsavedGuard(form) }
}

function submit(form: { handleSubmit: () => Promise<void> }) {
  return (event: { preventDefault: () => void }) => {
    event.preventDefault()
    void form.handleSubmit()
  }
}

function GeneralForm({ settings }: { settings: Settings }): ReactElement {
  const { t } = useLingui()
  const { form, guard } = useSectionForm({
    name: settings.name,
    slug: settings.slug,
    zone: settings.zone,
  })
  return (
    <form noValidate className="max-w-3xl" onSubmit={submit(form)}>
      <FormSection
        title={t`General`}
        description={t`How the team is named and when its schedules run.`}
        footer={
          <FormFooter
            form={form}
            actions={[
              { label: t`Discard`, onClick: () => form.reset() },
              { label: t`Save`, primary: true },
            ]}
          />
        }
      >
        <form.Field name="name" validators={{ onDynamic: NAME }}>
          {(f) => (
            <FormField
              label={t`Name`}
              description={t`Shown in the header and in alerts.`}
              required
              field={f}
            >
              {(bind) => <Input {...bind} autoComplete="organization" />}
            </FormField>
          )}
        </form.Field>
        <form.Field name="slug" validators={{ onDynamic: SLUG }}>
          {(f) => (
            <FormField label={t`URL slug`} description={SLUG_EXAMPLE} required field={f}>
              {(bind) => <Input {...bind} autoComplete="off" spellCheck={false} />}
            </FormField>
          )}
        </form.Field>
        <form.Field name="zone">
          {(f) => (
            <FormField
              label={t`Time zone`}
              description={t`Schedules and digests run in it.`}
              field={f}
            >
              {(bind) => <Select {...bind} aria-label={t`Time zone`} options={ZONES} />}
            </FormField>
          )}
        </form.Field>
      </FormSection>
      <LeaveConfirm guard={guard} />
    </form>
  )
}

function DeploysForm({ settings }: { settings: Settings }): ReactElement {
  const { t } = useLingui()
  const { form, guard } = useSectionForm({
    autoDeploy: settings.autoDeploy,
    rollout: settings.rollout,
    parallel: settings.parallel,
  })
  const ROLLOUTS = [
    { value: 'rolling', label: t`Rolling` },
    { value: 'canary', label: t`Canary` },
    { value: 'blue-green', label: t`Blue-green` },
  ] as const
  return (
    <form noValidate className="max-w-3xl" onSubmit={submit(form)}>
      <FormSection
        title={t`Deploys`}
        description={t`How a merge reaches production.`}
        footer={
          <FormFooter
            form={form}
            actions={[
              { label: t`Discard`, onClick: () => form.reset() },
              { label: t`Save`, primary: true },
            ]}
          />
        }
      >
        <form.Field name="autoDeploy">
          {(f) => (
            <FormField
              label={t`Deploy main on push`}
              description={t`Applies when saved.`}
              field={f}
            >
              {(bind) => <Switch {...bind} />}
            </FormField>
          )}
        </form.Field>
        <form.Field name="rollout">
          {(f) => (
            <FormField
              label={t`Rollout`}
              description={t`How a deploy replaces the running version.`}
              field={f}
            >
              {(bind) => <RadioGroup {...bind} options={ROLLOUTS} />}
            </FormField>
          )}
        </form.Field>
        <form.Field name="parallel" validators={{ onDynamic: PARALLEL }}>
          {(f) => (
            <FormField
              label={t`Parallel deploys`}
              description={t`Services that roll out at once.`}
              required
              field={f}
            >
              {(bind) => <NumberField {...bind} min={1} max={10} />}
            </FormField>
          )}
        </form.Field>
      </FormSection>
      <LeaveConfirm guard={guard} />
    </form>
  )
}

function NotificationsForm({ settings }: { settings: Settings }): ReactElement {
  const { t } = useLingui()
  const { form, guard } = useSectionForm({ events: [...settings.events], email: settings.email })
  const EVENTS = [
    { value: 'deploy-failed', label: t`A deploy failed` },
    { value: 'rolled-back', label: t`A deploy rolled back` },
    { value: 'freeze', label: t`A freeze starts` },
  ]
  return (
    <form noValidate className="max-w-3xl" onSubmit={submit(form)}>
      <FormSection
        title={t`Notifications`}
        description={t`Who hears about what.`}
        footer={
          <FormFooter
            form={form}
            actions={[
              { label: t`Discard`, onClick: () => form.reset() },
              { label: t`Save`, primary: true },
            ]}
          />
        }
      >
        <form.Field name="events">
          {(f) => (
            <FormField label={t`Notify when`} description={t`Sent to the alert address.`} field={f}>
              {(bind) => <CheckboxGroup {...bind} options={EVENTS} />}
            </FormField>
          )}
        </form.Field>
        <form.Field name="email" validators={{ onDynamic: EMAIL }}>
          {(f) => (
            <FormField
              label={t`Alert address`}
              description={t`A team list, not a person.`}
              required
              field={f}
            >
              {(bind) => <Input {...bind} type="email" autoComplete="email" />}
            </FormField>
          )}
        </form.Field>
      </FormSection>
      <LeaveConfirm guard={guard} />
    </form>
  )
}

/** The pane of the open section. A form keys on the saved values, so a save or a reload resets its draft. */
function Pane({ settings }: { settings: Settings }): ReactElement {
  const [current] = useControl(section)
  const key = JSON.stringify(settings)
  if (current === 'deploys') return <DeploysForm key={key} settings={settings} />
  if (current === 'notifications') return <NotificationsForm key={key} settings={settings} />
  return <GeneralForm key={key} settings={settings} />
}

/** The settings page: `settings` is absent while the route is pending, `null` for a team that has none. */
export function SettingsPage({
  settings,
}: {
  settings: Settings | null | undefined
}): ReactElement {
  const { t } = useLingui()
  const router = useRouter()
  const queryClient = useQueryClient()
  const selected = section.useIsSet()
  const create = async (): Promise<void> => {
    await server.createSettings()
    await queryClient.invalidateQueries({ queryKey: [ROOT, 'settings'] })
    await router.invalidate()
  }
  if (settings === null) {
    return (
      <Page area="fleet6-settings">
        <PageBar title={t`Fleet settings`} />
        <EmptyState
          title={t`No fleet settings yet`}
          cause={t`No deploy rules are set. Start from the defaults and edit them here.`}
          action={{ label: t`Use the defaults`, onClick: () => void create() }}
        />
      </Page>
    )
  }
  return (
    <Page area="fleet6-settings">
      <PageBar title={t`Fleet settings`} />
      <SplitPage
        selected={selected}
        onBack={section.clear}
        backLabel={t`Sections`}
        list={() => <InnerNav label={t`Sections`} state={section} groups={groupsOf(t)} />}
        detail={() =>
          settings === undefined ? (
            // owner-review-2: a form has no loading phase, so the pending pane is skeleton lines in a hand-built column
            <div className="flex max-w-3xl flex-col gap-6 text-sm" aria-busy="true">
              {['a', 'b', 'c', 'd'].map((k) => (
                <Skeleton key={k} className="w-full" />
              ))}
            </div>
          ) : (
            <Pane settings={settings} />
          )
        }
      />
    </Page>
  )
}
