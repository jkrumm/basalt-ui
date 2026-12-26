import { useControl } from 'basalt-ui'
import {
  AppearanceSwitcher,
  FormActionRow,
  FormConfirmRow,
  FormSection,
  useAppearance,
} from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { InnerNav, Page, PageBar, SettingsLayout, SplitPage } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { Badge } from 'basalt-ui/ui/badge'
import { Button } from 'basalt-ui/ui/button'
import { Checkbox } from 'basalt-ui/ui/checkbox'
import { CheckboxMatrix } from 'basalt-ui/ui/checkbox-matrix'
import { NumberField } from 'basalt-ui/ui/number-field'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import { Select } from 'basalt-ui/ui/select'
import { TagInput } from 'basalt-ui/ui/tag-input'
import type { AccentName } from 'basalt-ui/tokens'
import { Bell, Boxes, Building2, Palette } from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { CHANNELS, EVENTS, POLICIES, SECTIONS, WAREHOUSES } from './model'
import type { SectionId } from './model'
import { SETTINGS_PAGE_WORDS } from './words'
import type { SettingsPageWords } from './words'

/** The text a reader types to confirm the delete: a code, not a word. */
const CONFIRM_DELETE = 'central-stores'

const later = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

const DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/

const reorderingOf = (w: SettingsPageWords['reordering']['safetyStock']) =>
  z.object({
    policy: z.enum(['point', 'minmax', 'manual']),
    safetyDays: z
      .number()
      .int()
      .min(0, w.min)
      .max(60, w.max)
      .nullable()
      .refine((days) => days !== null, w.required),
    warehouse: z.string(),
    packRound: z.boolean(),
    domains: z.array(z.string()),
  })

const REORDERING: z.input<ReturnType<typeof reorderingOf>> = {
  policy: 'point',
  safetyDays: 5,
  warehouse: 'main',
  packRound: true,
  domains: ['brenner-vt.example', 'nordlager.example', 'atlasseal.example'],
}

function ReorderingPane({ words }: { words: SettingsPageWords }): ReactElement {
  const w = words.reordering
  // The saved value is the form's default: a constant one would write the old values back.
  const [saved, setSaved] = useState(REORDERING)
  const form = useAppForm({
    defaultValues: saved,
    validators: { onDynamic: reorderingOf(w.safetyStock) },
    onSubmit: async ({ value, formApi }) => {
      await later(400)
      setSaved(value)
      formApi.reset(value)
    },
  })
  return (
    <form.AppForm>
      <form.Form>
        {/* On a phone the pane opens from the section list, so the anchor is hidden at rest there. */}
        <div data-shot="reordering" data-shot-absent="rest" className="flex flex-col gap-10">
          <FormSection title={w.policy.title} description={w.policy.description}>
            <form.AppField name="policy">
              {(f) => (
                <f.FormField id="row-policy" label={w.policy.label} layout="stack">
                  {(bind) => (
                    <RadioGroup
                      {...bind}
                      variant="card"
                      options={POLICIES.map((value) => ({ value, ...w.policies[value] }))}
                    />
                  )}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="safetyDays">
              {(f) => (
                <f.FormField
                  id="row-safety"
                  label={w.safetyStock.label}
                  description={w.safetyStock.description}
                  required
                >
                  {(bind) => (
                    <NumberField
                      {...bind}
                      min={0}
                      max={60}
                      format={{ style: 'unit', unit: 'day', unitDisplay: 'long' }}
                    />
                  )}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="packRound">
              {(f) => (
                <f.FormField
                  id="row-pack"
                  label={w.packRound.label}
                  description={w.packRound.description}
                >
                  {(bind) => <Checkbox {...bind} />}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <FormSection title={w.receiving.title} description={w.receiving.description}>
            <form.AppField name="warehouse">
              {(f) => (
                <f.FormField
                  id="row-warehouse"
                  label={w.warehouse.label}
                  description={w.warehouse.description}
                >
                  {(bind) => (
                    <Select
                      {...bind}
                      options={WAREHOUSES.map((value) => ({
                        value,
                        label: w.warehouses[value],
                      }))}
                    />
                  )}
                </f.FormField>
              )}
            </form.AppField>
            <form.AppField name="domains">
              {(f) => (
                <f.FormField
                  id="row-domains"
                  label={w.domains.label}
                  description={w.domains.description}
                  layout="stack"
                >
                  {(bind) => (
                    <TagInput
                      {...bind}
                      placeholder={w.domains.placeholder}
                      inputMode="url"
                      autoComplete="off"
                      validate={(tag) => (DOMAIN.test(tag) ? undefined : w.domains.invalid)}
                    />
                  )}
                </f.FormField>
              )}
            </form.AppField>
          </FormSection>
          <form.Footer
            floating
            actions={[
              { label: words.discard, onClick: () => form.reset() },
              { label: words.save, primary: true },
            ]}
          />
        </div>
      </form.Form>
    </form.AppForm>
  )
}

const NOTIFICATIONS: { matrix: Record<string, string[]> } = {
  matrix: {
    low: ['app', 'digest'],
    out: ['email', 'app'],
    late: ['email', 'app'],
    confirmed: ['digest'],
    quality: ['email', 'app', 'digest'],
  },
}

function NotificationsPane({ words }: { words: SettingsPageWords }): ReactElement {
  const w = words.notifications
  const [saved, setSaved] = useState(NOTIFICATIONS)
  const form = useAppForm({
    defaultValues: saved,
    onSubmit: async ({ value, formApi }) => {
      await later(400)
      setSaved(value)
      formApi.reset(value)
    },
  })
  return (
    <form.AppForm>
      <form.Form>
        <div data-shot="notifications" className="flex flex-col gap-10">
          <form.AppField name="matrix">
            {(f) => (
              <f.FormField
                id="row-matrix"
                label={w.matrix.label}
                description={w.matrix.description}
                layout="stack"
              >
                {(bind) => (
                  <CheckboxMatrix
                    {...bind}
                    rows={EVENTS.map((id) => ({ id, ...w.events[id] }))}
                    columns={CHANNELS.map((id) => ({ id, label: w.channels[id] }))}
                    rowsLabel={w.matrix.rowsLabel}
                    columnToggles
                    cellState={(row, column) =>
                      row.id === 'out' && column.id === 'app' ? 'locked' : undefined
                    }
                  />
                )}
              </f.FormField>
            )}
          </form.AppField>
          <form.Footer
            floating
            actions={[
              { label: words.discard, onClick: () => form.reset() },
              { label: words.save, primary: true },
            ]}
          />
        </div>
      </form.Form>
    </form.AppForm>
  )
}

/** The pane's rows are the switcher's own: theme, accent, density and layout, applied at once. */
function AppearancePane({
  accents,
  words,
}: {
  accents: readonly AccentName[]
  words: SettingsPageWords
}): ReactElement {
  const { scheme, accent, density, frame } = useAppearance()
  // Picking a frame stores it, the shell's own `panel` too; only `flush` differs from this app's.
  const changed =
    scheme !== 'auto' || accent !== undefined || density !== undefined || frame === 'flush'
  return (
    <div data-shot="appearance" className="flex flex-col gap-10">
      <FormSection
        title={words.appearance.display}
        description={words.appearance.description}
        badge={changed && <Badge>{words.appearance.customized}</Badge>}
      >
        <AppearanceSwitcher accents={accents} />
      </FormSection>
    </div>
  )
}

type WorkspacePorts = Pick<SettingsPageProps, 'onExport' | 'onDelete'>

function WorkspacePane({
  words,
  onExport,
  onDelete,
}: { words: SettingsPageWords } & WorkspacePorts) {
  const w = words.workspace
  return (
    <div data-shot="workspace" className="flex flex-col gap-10">
      {onExport !== undefined && (
        <FormSection title={w.exports.title} description={w.exports.description}>
          <FormActionRow
            id="row-export"
            label={w.exportStock.label}
            description={w.exportStock.description}
            action={<Button onClick={onExport}>{w.exportStock.action}</Button>}
          />
        </FormSection>
      )}
      {onDelete !== undefined && (
        <FormSection title={w.danger.title} description={w.danger.description}>
          <FormConfirmRow
            id="row-delete"
            label={w.deleteInventory.label}
            description={w.deleteInventory.description}
            confirmText={CONFIRM_DELETE}
            actionLabel={w.deleteInventory.action}
            onConfirm={async () => onDelete()}
          />
        </FormSection>
      )}
    </div>
  )
}

const SECTION_LABELS = (words: SettingsPageWords): Record<SectionId, string> => ({
  reordering: words.panes.reordering.title,
  notifications: words.panes.notifications.title,
  appearance: words.panes.appearance.title,
  workspace: words.panes.workspace.title,
})

/** The page's one URL field: the pane it shows. The route wires it. */
export const settingsControls = defineControls({
  id: 'ref-settings',
  scope: 'page',
  fields: {
    section: field
      .enum(SECTIONS, 'reordering', { history: 'push' })
      .labels(SECTION_LABELS(SETTINGS_PAGE_WORDS)),
  },
})

/** `workspace` is false when neither of its ports is passed, and the pane has no entry. */
const groupsOf = (words: SettingsPageWords, workspace: boolean) => [
  {
    id: 'inventory',
    label: words.groups.inventory,
    items: [
      { id: 'reordering', label: words.panes.reordering.title, icon: Boxes },
      { id: 'notifications', label: words.panes.notifications.title, icon: Bell },
    ],
  },
  {
    id: 'account',
    label: words.groups.account,
    items: [
      { id: 'appearance', label: words.panes.appearance.title, icon: Palette },
      ...(workspace
        ? [{ id: 'workspace', label: words.panes.workspace.title, icon: Building2 }]
        : []),
    ],
  },
]

function SettingsPane({
  id,
  hash,
  accents,
  words,
  onExport,
  onDelete,
}: {
  id: SectionId
  hash: string
  accents: readonly AccentName[]
  words: SettingsPageWords
} & WorkspacePorts): ReactElement {
  const { title, body } = words.panes[id]
  return (
    <SettingsLayout title={title} description={body} {...(hash !== '' && { row: hash })}>
      {id === 'reordering' && <ReorderingPane words={words} />}
      {id === 'notifications' && <NotificationsPane words={words} />}
      {id === 'appearance' && <AppearancePane accents={accents} words={words} />}
      {id === 'workspace' && (
        <WorkspacePane words={words} onExport={onExport} onDelete={onDelete} />
      )}
    </SettingsLayout>
  )
}

export type SettingsPageProps = {
  /** The URL hash: the row of the pane to open at, or the empty string. The route reads it from the router. */
  hash: string
  /** The accents the app ships (`tokens:css --accents`), its base first; fewer than two hide the accent row. */
  accents?: readonly AccentName[]
  /** Starts the stock export; without it the page draws no export row. */
  onExport?: (() => void) | undefined
  /** Deletes the inventory, after the typed confirmation; without it the page draws no danger row. */
  onDelete?: (() => void | Promise<void>) | undefined
  /** The words the page writes; the English default when none is passed. */
  words?: SettingsPageWords
}

/** The reference settings page: an inner nav of panes, each a column of card sections of rows. */
export function SettingsPage({
  hash,
  accents = [],
  words = SETTINGS_PAGE_WORDS,
  onExport,
  onDelete,
}: SettingsPageProps): ReactElement {
  const workspace = onExport !== undefined || onDelete !== undefined
  const sectionField = settingsControls.field.section
  const [current] = useControl(sectionField)
  const selected = sectionField.useIsSet()
  return (
    <Page area="ref-settings">
      <PageBar title={words.title} />
      <SplitPage
        selected={selected}
        onBack={sectionField.clear}
        backLabel={words.title}
        list={() => (
          <InnerNav label={words.title} state={sectionField} groups={groupsOf(words, workspace)} />
        )}
        detail={() => (
          <SettingsPane
            id={current}
            hash={hash}
            accents={accents}
            words={words}
            onExport={onExport}
            onDelete={onDelete}
          />
        )}
      />
    </Page>
  )
}
