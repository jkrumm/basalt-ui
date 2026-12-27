import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useQueryClient } from '@tanstack/react-query'
import { externalHref } from 'basalt-ui'
import { FormRow } from 'basalt-ui/controls'
import { toSubmitErrors } from 'basalt-ui/form'
import { Section } from 'basalt-ui/page'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { Button } from 'basalt-ui/ui/button'
import {
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
} from 'basalt-ui/ui/combobox'
import { Dialog, DialogContent, DialogTrigger } from 'basalt-ui/ui/dialog'
import { Input } from 'basalt-ui/ui/input'
import { Select } from 'basalt-ui/ui/select'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { useFixture } from '../../../demo/fixture'
import { label } from '../../../demo/i18n'
import { URL_PREFIX } from '../../../demo/untranslated'
import { fixtureKey } from '../../../queries/fixture'
import { useAppForm } from './-app-form'
import { LABELS, Link, Plus, TEAMS, TIME_ZONES, later } from './-specimen'

export type Service = {
  id: string
  name: string
  team: string
  repo: string
  zone: string | null
  replicas: number | null
  labels: string[]
}
type Values = Omit<Service, 'id'>

const TEAM_LABEL: Record<string, string> = Object.fromEntries(TEAMS.map((t) => [t.value, t.label]))

const SEED: readonly Service[] = [
  {
    id: 's-1',
    name: 'checkout',
    team: 'payments',
    repo: 'https://git.example.com/payments/checkout',
    zone: 'Europe/Berlin',
    replicas: 6,
    labels: ['customer-facing'],
  },
  {
    id: 's-2',
    name: 'search-api',
    team: 'search',
    repo: 'https://git.example.com/search/api',
    zone: 'America/New_York',
    replicas: 4,
    labels: ['customer-facing'],
  },
  {
    id: 's-3',
    name: 'ledger',
    team: 'payments',
    repo: 'https://git.example.com/payments/ledger',
    zone: 'Europe/Berlin',
    replicas: 3,
    labels: ['customer-facing'],
  },
]

// A name the server already holds comes back from the save as a field error.
const NAME = z
  .string()
  .min(3, { error: () => i18n._(msg`Use at least 3 characters.`) })
  .regex(/^[a-z][a-z0-9-]*$/, {
    error: () => i18n._(msg`Use lowercase letters, digits and dashes, starting with a letter.`),
  })
const REPO = z.url({
  error: () => i18n._(msg`Enter the repository URL, like https://git.example.com/team/name.`),
})
const ZONE = z.string({ error: () => i18n._(msg`Pick the zone its schedules run in.`) })
const REPLICAS = z
  .number({ error: () => i18n._(msg`Enter a number.`) })
  .int()
  .min(1, { error: () => i18n._(msg`At least 1.`) })
  .max(20, { error: () => i18n._(msg`At most 20.`) })

function CreateServiceForm({
  taken,
  onCreated,
  onCancel,
}: {
  taken: ReadonlySet<string>
  onCreated: (values: Values) => void
  onCancel: () => void
}): ReactElement {
  const { t } = useLingui()
  const save = async (values: Values): Promise<void> => {
    await later(500)
    if (taken.has(values.name)) {
      throw { fieldErrors: { name: t`A service named ${values.name} exists. Pick another name.` } }
    }
  }
  const form = useAppForm({
    // useAppForm checks each field on blur, every field on submit, and after a submit on every change, so a fix
    // clears its error at once.
    defaultValues: {
      name: '',
      team: 'platform',
      repo: '',
      zone: null,
      replicas: 2,
      labels: [],
    } as Values,
    validators: { onSubmitAsync: toSubmitErrors(save) },
    onSubmit: ({ value }) => {
      onCreated(value)
    },
  })
  return (
    <form.AppForm>
      <form.Form className="flex flex-col gap-4">
        <form.AppField name="name" validators={{ onDynamic: NAME }}>
          {(f) => (
            <f.FormField
              label={t`Name`}
              description={t`Lowercase, as it appears in URLs. Try checkout to see a server error.`}
              required
            >
              {(bind) => <Input {...bind} autoComplete="off" spellCheck={false} />}
            </f.FormField>
          )}
        </form.AppField>
        <FormRow>
          <form.AppField name="team">
            {(f) => (
              <f.FormField label={t`Team`}>
                {(bind) => <Select {...bind} aria-label={t`Team`} options={TEAMS} />}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="replicas" validators={{ onDynamic: REPLICAS }}>
            {(f) => <f.Count label={t`Replicas`} required min={1} max={20} />}
          </form.AppField>
        </FormRow>
        <form.AppField name="repo" validators={{ onDynamic: REPO }}>
          {(f) => (
            <f.FormField label={t`Repository`} required>
              {(bind) => (
                <Input
                  {...bind}
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  placeholder={URL_PREFIX}
                  start={Link}
                />
              )}
            </f.FormField>
          )}
        </form.AppField>
        <form.AppField name="zone" validators={{ onDynamic: ZONE }}>
          {(f) => (
            <f.FormField label={t`Time zone`} description={t`Where its schedules run.`} required>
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
        <form.AppField name="labels">
          {(f) => (
            <f.FormField label={t`Labels`} description={t`Pick one or type a new one.`}>
              {(bind) => (
                <Combobox
                  {...bind}
                  multiple
                  items={LABELS}
                  onCreate={(text) => text.trim().toLowerCase()}
                >
                  <ComboboxChips aria-label={t`Labels`} placeholder={t`Add a label`} />
                  <ComboboxContent empty={t`No label matches.`}>
                    {(label: string) => (
                      <ComboboxItem key={label} value={label}>
                        {label}
                      </ComboboxItem>
                    )}
                  </ComboboxContent>
                </Combobox>
              )}
            </f.FormField>
          )}
        </form.AppField>
        <form.Footer
          actions={[
            { label: t`Cancel`, onClick: onCancel },
            { label: t`Create service`, primary: true },
          ]}
        />
      </form.Form>
    </form.AppForm>
  )
}

const SERVICES_KEY = ['kit-forms', 'services'] as const

const c = col<Service>()
const columns = [
  // The repository is a URL the form took at runtime: branded as one that leaves the app.
  c.entity('name', {
    header: label(msg`Service`),
    sub: (s) => s.repo,
    subMono: true,
    href: (s) => externalHref(s.repo),
  }),
  c.status('team', {
    header: label(msg`Team`),
    priority: 1,
    card: 'meta',
    options: TEAMS.map((t): string => t.value),
    labels: TEAM_LABEL,
  }),
  c.text('zone', { header: label(msg`Time zone`), priority: 2 }),
  c.number('replicas', { header: label(msg`Replicas`) }),
]

/** A record created in a dialog: the table of services and the New service dialog over it. */
export function CreateService(): ReactElement {
  const { t } = useLingui()
  // The services list is the endpoint's answer; a created service is written into the same query.
  const services = useFixture(SERVICES_KEY, SEED)
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const table = useDataTable({
    id: 'kit-forms-services',
    label: t`Services`,
    columns,
    data: services.data,
    phase: services,
    getRowId: (s) => s.id,
    mode: { kind: 'client' },
  })
  return (
    <Section
      title={t`Create a record in a dialog`}
      summary={t`TanStack Form binds every field through FormField; the save maps its errors with toSubmitErrors.`}
    >
      <div className="flex flex-col gap-4">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button variant="primary" className="self-start" />}>
            <Plus />
            {t`New service`}
          </DialogTrigger>
          <DialogContent
            title={t`New service`}
            description={t`It starts with one deploy of the default branch.`}
            size="lg"
          >
            <CreateServiceForm
              taken={new Set((services.data ?? []).map((s) => s.name))}
              onCreated={(values) => {
                queryClient.setQueryData<readonly Service[]>(
                  fixtureKey(SERVICES_KEY),
                  (prev = []) => [{ id: `s-${String(prev.length + 1)}`, ...values }, ...prev],
                )
                setOpen(false)
              }}
              onCancel={() => {
                setOpen(false)
              }}
            />
          </DialogContent>
        </Dialog>
        <DataTable table={table} />
      </div>
    </Section>
  )
}
