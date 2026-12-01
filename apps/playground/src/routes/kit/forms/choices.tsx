import { createFileRoute } from '@tanstack/react-router'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { FormField } from 'basalt-ui/controls'
import { Page, Section } from 'basalt-ui/page'
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  Combobox,
  ComboboxChips,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
} from 'basalt-ui/ui/combobox'
import { CheckboxGroup } from 'basalt-ui/ui/checkbox'
import { CheckboxMatrix } from 'basalt-ui/ui/checkbox-matrix'
import type { MatrixValue } from 'basalt-ui/ui/checkbox-matrix'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import { Separator } from 'basalt-ui/ui/separator'
import { SwatchPicker } from 'basalt-ui/ui/swatch-picker'
import type { SwatchToken } from 'basalt-ui/ui/swatch-picker'
import { Segmented } from 'basalt-ui/ui/segmented'
import { Select } from 'basalt-ui/ui/select'
import { Switch } from 'basalt-ui/ui/switch'
import type { ReactElement, ReactNode } from 'react'
import { label } from '../../../demo/i18n'
import { PLAN_NAMES, SAMPLE } from '../../../demo/untranslated'
import {
  ENVIRONMENTS,
  EVENTS,
  Globe,
  LABELS,
  Link,
  Mail,
  SIZES,
  STRATEGIES,
  TIME_ZONES,
  translateOptions,
  useSpecimen,
} from './-specimen'
import type { Strategy } from './-specimen'

type Translate = ReturnType<typeof useLingui>['t']

/** Two fields a row from `@regular`, one on a phone. */
function Pair({ children }: { children: ReactNode }): ReactElement {
  return <div className="grid max-w-5xl gap-6 @regular:grid-cols-2">{children}</div>
}

const channels = (t: Translate) =>
  [
    {
      value: 'email',
      label: t(msg`Email`),
      description: t(msg`To the alert address.`),
      icon: Mail,
    },
    {
      value: 'webhook',
      label: t(msg`Webhook`),
      description: t(msg`A POST to a URL you set.`),
      icon: Link,
    },
    {
      value: 'status',
      label: t(msg`Status page`),
      description: t(msg`Public, on the status site.`),
      icon: Globe,
    },
  ] as const

const BASE_IMAGES = [
  'node:22-alpine',
  'node:24-slim',
  'python:3.13-slim',
  'golang:1.24-alpine',
  'nginx:1.27-alpine',
  'postgres:17',
]

function OneOfFew(): ReactElement {
  const { t } = useLingui()
  const environment = useSpecimen<string | null>('production')
  const strategy = useSpecimen<Strategy>('rolling')
  const size = useSpecimen('m')
  const channel = useSpecimen('email')
  return (
    <Pair>
      <FormField
        label={t`Environment`}
        description={t`Select: fewer than ten known values.`}
        field={environment}
      >
        {(bind) => (
          <Select
            {...bind}
            aria-label={t`Environment`}
            options={translateOptions(t, ENVIRONMENTS)}
            placeholder={t`Choose one`}
          />
        )}
      </FormField>
      <FormField
        label={t`Instance size`}
        description={t`Segmented: two to five short options.`}
        field={size}
      >
        {(bind) => <Segmented {...bind} aria-label={t`Instance size`} options={SIZES} />}
      </FormField>
      <FormField
        label={t`Rollout`}
        description={t`RadioGroup: a few options seen at once, each with its hint.`}
        field={strategy}
      >
        {(bind) => (
          <RadioGroup {...bind} aria-label={t`Rollout`} options={translateOptions(t, STRATEGIES)} />
        )}
      </FormField>
      <FormField
        label={t`Alert channel`}
        description={t`Select options with a description and an icon.`}
        field={channel}
      >
        {(bind) => <Select {...bind} aria-label={t`Alert channel`} options={channels(t)} />}
      </FormField>
    </Pair>
  )
}

function Lookup(): ReactElement {
  const { t } = useLingui()
  const timeZone = useSpecimen<string | null>('Europe/Berlin')
  const image = useSpecimen('')
  return (
    <Pair>
      <FormField
        label={t`Time zone`}
        description={t`Searchable: typing narrows the list.`}
        field={timeZone}
      >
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
      </FormField>
      <FormField
        label={t`Base image`}
        description={t`Suggestions as you type; a typed image that is not listed is kept.`}
        field={image}
      >
        {(bind) => (
          <Autocomplete {...bind} items={BASE_IMAGES}>
            <AutocompleteInput aria-label={t`Base image`} placeholder={SAMPLE.image} />
            <AutocompleteContent empty={t`No suggestion; the typed image is kept.`}>
              {(base: string) => (
                <AutocompleteItem key={base} value={base}>
                  {base}
                </AutocompleteItem>
              )}
            </AutocompleteContent>
          </Autocomplete>
        )}
      </FormField>
    </Pair>
  )
}

function PickSeveral(): ReactElement {
  const { t } = useLingui()
  const events = useSpecimen<string[]>(['deploy-failed', 'incident'])
  const labels = useSpecimen<string[]>(['customer-facing'])
  return (
    <Pair>
      <FormField
        label={t`Notify me when`}
        description={t`CheckboxGroup: independent choices.`}
        field={events}
      >
        {(bind) => (
          <CheckboxGroup
            {...bind}
            aria-label={t`Notify me when`}
            options={translateOptions(t, EVENTS)}
          />
        )}
      </FormField>
      <FormField
        label={t`Labels`}
        description={t`Pick one, or type a new one to create it.`}
        field={labels}
      >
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
      </FormField>
    </Pair>
  )
}

const plans = (t: Translate) => [
  {
    value: 'free',
    label: PLAN_NAMES.free,
    description: t(msg`Up to three users`),
    trailing: t(msg`€0 / month`),
  },
  {
    value: 'pro',
    label: PLAN_NAMES.pro,
    description: t(msg`Team seats and audit log`),
    trailing: t(msg`€12 / seat`),
  },
  {
    value: 'scale',
    label: PLAN_NAMES.scale,
    description: t(msg`SSO and a support SLA`),
    trailing: t(msg`€40 / seat`),
  },
]

/** A density in miniature: ruled rows, further apart as the density loosens. */
function Rows({ gap }: { gap: string }): ReactElement {
  return (
    <span className={`flex h-14 w-full flex-col justify-center px-3 ${gap}`}>
      <Separator />
      <Separator />
      <Separator />
      <Separator />
    </span>
  )
}

const densities = (t: Translate) => [
  { value: 'compact', label: t(msg`Compact`), preview: <Rows gap="gap-0.5" /> },
  { value: 'normal', label: t(msg`Normal`), preview: <Rows gap="gap-1.5" /> },
  { value: 'comfortable', label: t(msg`Comfortable`), preview: <Rows gap="gap-2.5" /> },
]

function Cards(): ReactElement {
  const { t } = useLingui()
  const plan = useSpecimen('pro')
  const density = useSpecimen('normal')
  const notify = useSpecimen<string[]>(['email'])
  const unpicked = useSpecimen('', t`Choose a plan to continue.`)
  return (
    <Pair>
      <FormField label={t`Plan`} description={t`A line and a price under each name.`} field={plan}>
        {(bind) => <RadioGroup {...bind} variant="card" aria-label={t`Plan`} options={plans(t)} />}
      </FormField>
      <FormField
        label={t`Row density`}
        description={t`A preview over the title, wrapping with the width.`}
        field={density}
      >
        {(bind) => (
          <RadioGroup {...bind} variant="tile" aria-label={t`Row density`} options={densities(t)} />
        )}
      </FormField>
      <FormField label={t`Notify by`} description={t`Several at once.`} field={notify}>
        {(bind) => (
          <CheckboxGroup
            {...bind}
            variant="card"
            aria-label={t`Notify by`}
            options={[
              { value: 'email', label: t`Email`, description: t`A daily digest` },
              { value: 'push', label: t`Push`, description: t`On your phone` },
              {
                value: 'sms',
                label: t`SMS`,
                description: t`Not available on your plan`,
                disabled: true,
              },
            ]}
          />
        )}
      </FormField>
      <FormField
        label={t`Plan, invalid`}
        description={t`The error sits under the group.`}
        field={unpicked}
      >
        {(bind) => (
          <RadioGroup
            {...bind}
            variant="card"
            aria-label={t`Plan, invalid`}
            options={plans(t).slice(0, 2)}
          />
        )}
      </FormField>
    </Pair>
  )
}

const roles = (t: Translate) => [
  { id: 'owner', label: t(msg`Owner`) },
  { id: 'admin', label: t(msg`Admin`) },
  { id: 'member', label: t(msg`Member`) },
  { id: 'guest', label: t(msg`Guest`) },
]
const areas = (t: Translate) => [
  {
    id: 'billing',
    label: t(msg`Billing`),
    description: t(msg`Invoices, plans and payment methods`),
  },
  { id: 'members', label: t(msg`Members`), description: t(msg`Invite, remove and change roles`) },
  { id: 'deploys', label: t(msg`Deploys`), description: t(msg`Start and roll back a release`) },
  { id: 'audit', label: t(msg`Audit log`) },
]

function Matrix(): ReactElement {
  const { t } = useLingui()
  const grants = useSpecimen<MatrixValue>({
    billing: ['owner'],
    members: ['owner', 'admin'],
    deploys: ['owner', 'admin', 'member'],
    audit: ['owner', 'admin'],
  })
  return (
    <div className="max-w-5xl">
      <FormField
        label={t`Permissions`}
        description={t`Owners always keep every right; Guests cannot reach the audit log.`}
        field={grants}
      >
        {(bind) => (
          <CheckboxMatrix
            {...bind}
            aria-label={t`Permissions`}
            rows={areas(t)}
            columns={roles(t)}
            rowsLabel={t`Area`}
            rowToggles
            columnToggles
            cellState={(row, column) =>
              column.id === 'owner'
                ? 'locked'
                : row.id === 'audit' && column.id === 'guest'
                  ? 'disabled'
                  : undefined
            }
          />
        )}
      </FormField>
    </div>
  )
}

const stageColors = (t: Translate): { value: SwatchToken; label: string }[] => [
  { value: 'neutral', label: t(msg`Grey`) },
  { value: 'brand', label: t(msg`Blue`) },
  { value: 'good', label: t(msg`Green`) },
  { value: 'warn', label: t(msg`Amber`) },
  { value: 'bad', label: t(msg`Red`) },
  { value: 'info', label: t(msg`Sky`) },
  { value: 'chart-1', label: t(msg`Series 1`) },
  { value: 'chart-2', label: t(msg`Series 2`) },
]

function Color(): ReactElement {
  const { t } = useLingui()
  const stage = useSpecimen<SwatchToken | undefined>('good')
  const label = useSpecimen<SwatchToken | undefined>('brand')
  return (
    <Pair>
      <FormField
        label={t`Stage color`}
        description={t`Named palette tokens, never a free color.`}
        field={stage}
      >
        {(bind) => <SwatchPicker {...bind} aria-label={t`Stage color`} options={stageColors(t)} />}
      </FormField>
      <FormField
        label={t`Label color`}
        description={t`In a menu, for a field with little room.`}
        field={label}
      >
        {(bind) => (
          <SwatchPicker
            {...bind}
            aria-label={t`Label color`}
            display="menu"
            options={stageColors(t)}
            className="w-fit"
          />
        )}
      </FormField>
    </Pair>
  )
}

function InstantApply(): ReactElement {
  const { t } = useLingui()
  const compact = useSpecimen(true)
  return (
    <Pair>
      <FormField
        label={t`Compact rows`}
        description={t`Applies as it flips; nothing to save.`}
        field={compact}
      >
        {(bind) => <Switch {...bind} />}
      </FormField>
    </Pair>
  )
}

/**
 * The choice controls on a deploy's real options: its environments, sizes, rollouts, alert channels,
 * time zones, base images and labels. Each field is local state behind FormField's `FieldLike` port;
 * /kit/forms/whole binds the same controls to TanStack Form.
 */
function ChoicesRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-forms-choices">
      <Section
        title={t`One of a few`}
        summary={t`Select, Segmented and RadioGroup; a Select option can carry a description and an icon.`}
      >
        <OneOfFew />
      </Section>
      <Section
        title={t`Search`}
        summary={t`Combobox for a long list, Autocomplete for free text with suggestions.`}
      >
        <Lookup />
      </Section>
      <Section
        title={t`Several`}
        summary={t`CheckboxGroup for independent choices; a multi Combobox with chips, creatable.`}
      >
        <PickSeveral />
      </Section>
      <Section title={t`Choice cards`} summary={t`Selected by its border, never by fill alone.`}>
        <Cards />
      </Section>
      <Section
        title={t`Permission matrix`}
        summary={t`Tab visits every cell; the arrow keys move between them.`}
      >
        <Matrix />
      </Section>
      <Section
        title={t`Color`}
        summary={t`One color of the palette, as swatches in place or in a menu.`}
      >
        <Color />
      </Section>
      <Section
        title={t`Instant apply`}
        summary={t`A Switch takes effect when it flips, so it has no save.`}
      >
        <InstantApply />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/forms/choices')({
  staticData: { title: label(msg`Choices`) },
  component: ChoicesRoute,
})
