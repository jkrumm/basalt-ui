import { useControl } from 'basalt-ui'
import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import { Trans, useLingui } from '@lingui/react/macro'
import { revalidateLogic } from '@tanstack/react-form'
import { createFileRoute, useRouterState } from '@tanstack/react-router'
import {
  FormActionRow,
  FormConfirmRow,
  FormField,
  FormGroupRow,
  FormSection,
  filterSlot,
  spec,
} from 'basalt-ui/controls'
import { createSyncedState } from 'basalt-ui/data'
import { useAppForm } from 'basalt-ui/form'
import { InnerNav, Page, PageBar, SettingsLayout, SplitPage } from 'basalt-ui/page'
import { defineControls, field, navTarget, useUnsavedGuard } from 'basalt-ui/router'
import { Badge } from 'basalt-ui/ui/badge'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { Select } from 'basalt-ui/ui/select'
import { Switch } from 'basalt-ui/ui/switch'
import { Textarea } from 'basalt-ui/ui/textarea'
import type { ReactElement } from 'react'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { LANGUAGES, label, localeStore } from '../demo/i18n'
import { WORKSPACE_SLUG } from '../demo/untranslated'
import { unwired } from '../demo/unwired'
import { INITIAL, Prefs, refuseNextSave, settingsTransport } from '../demo/settings-server'
import { LeaveConfirm } from 'basalt-ui/ui/leave-confirm'

const SECTIONS = ['profile', 'preferences', 'notifications', 'workspace'] as const
type SectionId = (typeof SECTIONS)[number]
type Translate = ReturnType<typeof useLingui>['t']

const COPY: Record<SectionId, { title: MessageDescriptor; body: MessageDescriptor }> = {
  profile: { title: msg`Profile`, body: msg`Who you are in this workspace.` },
  preferences: {
    title: msg`Preferences`,
    body: msg`How the interface looks and speaks. Every change applies at once.`,
  },
  notifications: {
    title: msg`Notifications`,
    body: msg`Which events reach you, grouped by what they are about.`,
  },
  workspace: { title: msg`Workspace`, body: msg`Exports, sign-in policy and removal.` },
}

type Groups = Parameters<typeof InnerNav>[0]['groups']

/** Every setting a person can search for: its section, its row id and its name. */
const INDEX: readonly { section: SectionId; id: string; label: MessageDescriptor }[] = [
  { section: 'profile', id: 'row-name', label: msg`Name` },
  { section: 'profile', id: 'row-email', label: msg`Email` },
  { section: 'profile', id: 'row-bio', label: msg`Bio` },
  { section: 'preferences', id: 'row-density', label: msg`Density` },
  { section: 'preferences', id: 'row-language', label: msg`Language` },
  { section: 'preferences', id: 'row-motion', label: msg`Reduce motion` },
  { section: 'preferences', id: 'row-digest', label: msg`Weekly digest` },
  { section: 'notifications', id: 'row-deploys', label: msg`Deploy notifications` },
  { section: 'notifications', id: 'row-activity', label: msg`Activity notifications` },
  { section: 'workspace', id: 'row-export', label: msg`Export data` },
  { section: 'workspace', id: 'row-sso', label: msg`Single sign-on` },
  { section: 'workspace', id: 'row-delete', label: msg`Delete workspace` },
]

// The section is a push field: each section is a history entry, Back walks them, and `InnerNav` draws
// its links from the field as it is. `q` filters the names of settings; `edited` seeds a shot and
// `refuse` a refused save.
const settings = defineControls({
  id: 'settings',
  scope: 'page',
  fields: {
    section: field
      .enum(SECTIONS, 'profile', { history: 'push' })
      .labels(Object.fromEntries(SECTIONS.map((id) => [id, label(COPY[id].title)]))),
    q: field.string(''),
    edited: field.boolean(false),
    refuse: field.boolean(false),
  },
})
const section = settings.field.section

// Synced preferences: the person's, on every device. The value type comes from the schema; the
// transport talks to a stand-in server whose row survives a reload.
const OWNER = 'demo'
const prefs = createSyncedState({
  key: 'settings',
  version: 1,
  schema: Prefs,
  initial: INITIAL,
  owner: () => OWNER,
  transport: settingsTransport(OWNER),
})

const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const STATUS = {
  saved: msg`Saved`,
  saving: msg`Saving`,
  offline: msg`Offline, saves when back online`,
  error: msg`Not saved`,
} as const

/** Rows that apply at once: each is bound to the synced field itself, no form and no footer. */
function PreferencesPane(): ReactElement {
  const { t } = useLingui()
  const { status, retry } = useControl(prefs)
  // `refuse` makes the stand-in server reject the next save, so a link shows the failed state.
  const [refuse] = useControl(settings.field.refuse)
  useEffect(() => {
    if (refuse) refuseNextSave()
  }, [refuse])
  return (
    <div data-shot="preferences">
      <FormSection
        title={t`Display and language`}
        description={t`Kept on your account, so every device agrees.`}
        action={
          <div className="flex items-center gap-2">
            <output className="text-sm text-muted-foreground">{t(STATUS[status])}</output>
            {status === 'error' && (
              <Button onClick={retry}>
                <Trans>Retry</Trans>
              </Button>
            )}
          </div>
        }
      >
        <FormField
          id="row-density"
          label={t`Density`}
          description={t`Row height in lists and tables.`}
          control={prefs.field('density')}
        >
          {(bind) => (
            <Select
              {...bind}
              aria-label={t`Density`}
              options={[
                { value: 'comfortable', label: t`Comfortable` },
                { value: 'compact', label: t`Compact` },
              ]}
            />
          )}
        </FormField>
        <FormField
          id="row-language"
          label={t`Language`}
          description={t`Words, dates and numbers follow it. Kept on this device.`}
          control={localeStore}
        >
          {(bind) => <Select {...bind} aria-label={t`Language`} options={LANGUAGES} />}
        </FormField>
        <FormField
          id="row-motion"
          label={t`Reduce motion`}
          description={t`Fades replace slides and zooms.`}
          control={prefs.field('motion')}
        >
          {(bind) => <Switch {...bind} />}
        </FormField>
        <FormField
          id="row-digest"
          label={t`Weekly digest`}
          description={t`One email on Monday.`}
          control={prefs.field('digest')}
        >
          {(bind) => <Switch {...bind} />}
        </FormField>
      </FormSection>
    </div>
  )
}

const on = (t: Translate, ...flags: boolean[]): string => {
  const [count, total] = [flags.filter(Boolean).length, flags.length]
  return t(msg`${count} of ${total} on`)
}

function NotificationsPane(): ReactElement {
  const { t } = useLingui()
  const [ok] = useControl(prefs.field('deployOk'))
  const [failed] = useControl(prefs.field('deployFailed'))
  const [mentions] = useControl(prefs.field('mentions'))
  const [comments] = useControl(prefs.field('comments'))
  return (
    <div data-shot="notifications">
      <FormSection
        title={t`Email alerts`}
        description={t`Deploy results and replies that reach your inbox.`}
      >
        <FormGroupRow
          id="row-deploys"
          label={t`Deploys`}
          description={t`What happens to your pipelines.`}
          summary={on(t, ok, failed)}
          defaultOpen
        >
          <FormField label={t`Deploy succeeded`} control={prefs.field('deployOk')}>
            {(bind) => <Switch {...bind} />}
          </FormField>
          <FormField label={t`Deploy failed`} control={prefs.field('deployFailed')}>
            {(bind) => <Switch {...bind} />}
          </FormField>
        </FormGroupRow>
        <FormGroupRow
          id="row-activity"
          label={t`Activity`}
          description={t`People talking to you.`}
          summary={on(t, mentions, comments)}
        >
          <FormField label={t`Mentions`} control={prefs.field('mentions')}>
            {(bind) => <Switch {...bind} />}
          </FormField>
          <FormField label={t`Comments on your runs`} control={prefs.field('comments')}>
            {(bind) => <Switch {...bind} />}
          </FormField>
        </FormGroupRow>
      </FormSection>
    </div>
  )
}

// A form with a Save action is guarded, never drafted: leaving asks, a reload does not restore.
const profileSchema = (t: Translate) =>
  z.object({
    name: z.string().min(1, t(msg`Enter a name.`)),
    email: z.email(t(msg`Enter an email address.`)),
    bio: z.string().max(160, t(msg`Keep it under 160 characters.`)),
  })

const PROFILE = { name: 'Ada Lovelace', email: 'ada@example.com', bio: '' }

function ProfilePane({ edited }: { edited: boolean }): ReactElement {
  const { t } = useLingui()
  // The saved value is the form's default: a constant one would write the old values back.
  const [saved, setSaved] = useState(PROFILE)
  const form = useAppForm({
    defaultValues: saved,
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: profileSchema(t) },
    onSubmit: async ({ value, formApi }) => {
      await later(600)
      setSaved(value)
      formApi.reset(value)
    },
  })
  // A link with `edited` opens the pane with a change in it, so a shot shows the unsaved bar.
  useEffect(() => {
    if (edited) form.setFieldValue('bio', 'Wrote the first program.')
  }, [edited, form])
  const guard = useUnsavedGuard(form)
  return (
    <form.AppForm>
      <form.Form>
        <div data-shot="profile-form" className="flex flex-col gap-10">
          <FormSection title={t`Identity`} description={t`Shown to your team. Saved together.`}>
            <form.AppField name="name">
              {(f) => (
                <f.FormField
                  id="row-name"
                  label={t`Name`}
                  description={t`How you appear in lists.`}
                  required
                >
                  {(bind) => <Input {...bind} autoComplete="name" />}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="email">
              {(f) => (
                <f.FormField
                  id="row-email"
                  label={t`Email`}
                  description={t`Where receipts go.`}
                  required
                >
                  {(bind) => (
                    <Input {...bind} type="email" autoComplete="email" inputMode="email" />
                  )}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="bio">
              {(f) => (
                <f.FormField
                  id="row-bio"
                  label={t`Bio`}
                  description={t`Up to 160 characters.`}
                  layout="stack"
                >
                  {(bind) => <Textarea {...bind} rows={3} autoComplete="off" />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer
            floating
            actions={[
              { label: t`Discard`, onClick: () => form.reset() },
              { label: t`Save changes`, primary: true },
            ]}
          />
        </div>
      </form.Form>
      <LeaveConfirm guard={guard} />
    </form.AppForm>
  )
}

function WorkspacePane(): ReactElement {
  const { t } = useLingui()
  return (
    <>
      <div data-shot="workspace-exports">
        <FormSection title={t`Exports`} description={t`What leaves the workspace.`}>
          <FormActionRow
            id="row-export"
            label={t`Export data`}
            description={t`A CSV of every run and its logs, mailed when it is ready.`}
            action={
              <Button onClick={unwired}>
                <Trans>Export</Trans>
              </Button>
            }
          />
        </FormSection>
      </div>
      <div data-shot="workspace-locked">
        <FormSection
          title={t`Single sign-on`}
          badge={<Badge tone="accent">{t`Enterprise`}</Badge>}
          description={t`Sign in through your identity provider.`}
          locked={t`Upgrade the plan to turn it on.`}
          action={
            <Button onClick={unwired}>
              <Trans>See plans</Trans>
            </Button>
          }
        >
          <FormField
            id="row-sso"
            label={t`Require SSO`}
            description={t`Members sign in through SAML only.`}
            control={prefs.field('sso')}
          >
            {(bind) => <Switch {...bind} />}
          </FormField>
        </FormSection>
      </div>
      <div data-shot="workspace-danger">
        <FormSection title={t`Danger zone`} description={t`None of this can be undone.`}>
          <FormActionRow
            id="row-transfer"
            destructive
            label={t`Transfer ownership`}
            description={t`The new owner can remove you.`}
            action={
              <Button variant="danger" onClick={unwired}>
                <Trans>Transfer</Trans>
              </Button>
            }
          />
          <FormConfirmRow
            id="row-delete"
            label={t`Delete workspace`}
            description={t`Removes every project, run and member.`}
            confirmText={WORKSPACE_SLUG}
            actionLabel={t`Delete workspace`}
            onConfirm={async () => unwired()}
          />
        </FormSection>
      </div>
    </>
  )
}

/**
 * The settings' words in the reader's language. The inner-nav region below reads them and holds no
 * macro. The search matches the names it shows, so a query finds a setting in the reader's language.
 */
function useSettingsWords() {
  const { t } = useLingui()
  const groups: Groups = [
    {
      id: 'account',
      label: t`Account`,
      items: [
        { id: 'profile', label: t`Profile` },
        { id: 'preferences', label: t`Preferences` },
        { id: 'notifications', label: t`Notifications` },
      ],
    },
    {
      id: 'workspace',
      label: t`Workspace`,
      items: [{ id: 'workspace', label: t`Workspace`, badge: { dot: true, attention: true } }],
    },
  ]
  const groupsFor = (q: string): Groups => {
    const needle = q.trim().toLowerCase()
    if (needle === '') return groups
    const hits = INDEX.filter((entry) => t(entry.label).toLowerCase().includes(needle))
    return [
      {
        id: 'matches',
        label: hits.length === 0 ? t`No setting matches` : t`Settings`,
        items: hits.map((hit) => {
          const name = t(hit.label)
          const sectionName = t(COPY[hit.section].title)
          return {
            id: hit.id,
            label: t`${name} · ${sectionName}`,
            href: navTarget({ to: '/settings', ...section.link(hit.section), hash: hit.id }),
          }
        }),
      },
      ...groups,
    ]
  }
  return {
    copy: (id: SectionId) => ({ title: t(COPY[id].title), body: t(COPY[id].body) }),
    groupsFor,
    searchFilter: filterSlot([spec(settings.field.q, t`Search settings`)]),
    pageTitle: t`Settings`,
    navLabel: t`Settings sections`,
  }
}

// #region recipe:inner-nav
function SettingsPane({ id }: { id: SectionId }): ReactElement {
  const { title, body } = useSettingsWords().copy(id)
  const [edited] = useControl(settings.field.edited)
  // Under a router a hash change is a `pushState`, which fires no event: pass the row from the router.
  const hash = useRouterState({ select: (state) => state.location.hash })
  return (
    <SettingsLayout title={title} description={body} {...(hash !== '' && { row: hash })}>
      {id === 'profile' && <ProfilePane edited={edited} />}
      {id === 'preferences' && <PreferencesPane />}
      {id === 'notifications' && <NotificationsPane />}
      {id === 'workspace' && <WorkspacePane />}
    </SettingsLayout>
  )
}

export function SettingsPage(): ReactElement {
  const words = useSettingsWords()
  const [current] = useControl(section)
  const [q] = useControl(settings.field.q)
  const selected = section.useIsSet()
  return (
    <Page area="settings">
      <PageBar title={words.pageTitle} />
      <SplitPage
        selected={selected}
        list={() => (
          <InnerNav
            label={words.navLabel}
            state={section}
            filter={words.searchFilter}
            groups={words.groupsFor(q)}
          />
        )}
        detail={() => <SettingsPane id={current} />}
      />
    </Page>
  )
}
// #endregion

function SettingsRoute(): ReactElement {
  return <SettingsPage />
}

export const Route = createFileRoute('/settings')({
  validateSearch: settings.validateSearch,
  search: { middlewares: settings.middlewares },
  // A device with no mirror paints the server's preferences, never the defaults.
  loader: ({ context }) => prefs.preload(context.queryClient),
  staticData: { title: label(msg`Settings`) },
  component: SettingsRoute,
})
