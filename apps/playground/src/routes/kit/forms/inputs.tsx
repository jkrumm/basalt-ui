import { createFileRoute } from '@tanstack/react-router'
import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import { Trans, useLingui } from '@lingui/react/macro'
import { FormField } from 'basalt-ui/controls'
import { Page, Section } from 'basalt-ui/page'
import { Checkbox } from 'basalt-ui/ui/checkbox'
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem } from 'basalt-ui/ui/combobox'
import { FileUpload } from 'basalt-ui/ui/file-upload'
import { Button } from 'basalt-ui/ui/button'
import { CopyButton } from 'basalt-ui/ui/copy-button'
import { ControlGroup, InputAddon, InputGroup } from 'basalt-ui/ui/control-group'
import { DatePicker, DateTimePicker } from 'basalt-ui/ui/date-picker'
import type { LocalDateTime } from 'basalt-ui/ui/date-picker'
import { Input } from 'basalt-ui/ui/input'
import { OneTimeCode } from 'basalt-ui/ui/one-time-code'
import { PasswordInput } from 'basalt-ui/ui/password-input'
import { QuickPicks } from 'basalt-ui/ui/quick-picks'
import { TagInput } from 'basalt-ui/ui/tag-input'
import { Segmented } from 'basalt-ui/ui/segmented'
import { NumberField } from 'basalt-ui/ui/number-field'
import { NativeSelect, Select } from 'basalt-ui/ui/select'
import { Switch } from 'basalt-ui/ui/switch'
import { Textarea } from 'basalt-ui/ui/textarea'
import type { CalendarDate, FieldLike } from 'basalt-ui'
import type { ReactElement } from 'react'
import { label } from '../../../demo/i18n'
import { SAMPLE } from '../../../demo/untranslated'
import {
  ENVIRONMENTS,
  Search,
  STATES,
  STATE_LABELS,
  TEAM_VALUES,
  teamLabel,
  translateOptions,
  useSpecimen,
} from './-specimen'
import type { State } from './-specimen'

/** One cell: its state, the value it starts with and, for the invalid cell, the message. */
type Cell<T> = { state: State; value: T; error?: MessageDescriptor }

type Translate = ReturnType<typeof useLingui>['t']

/** The five cells of a control: empty at rest, the filled value in the three that show one. */
function cellsOf<T>(o: { empty: T; filled: T; invalid: T; error: MessageDescriptor }): Cell<T>[] {
  return STATES.map((state) => {
    if (state === 'Rest') return { state, value: o.empty }
    if (state === 'Invalid') return { state, value: o.invalid, error: o.error }
    return { state, value: o.filled }
  })
}

/** What a cell hands its ${FormField} and its control; the field names the control by its state, inside the section's region. */
function useCell<T>(cell: Cell<T>): {
  field: FieldLike<T>
  label: string
  disabled: boolean
  readOnly: boolean
} {
  const { t } = useLingui()
  return {
    field: useSpecimen(cell.value, cell.error === undefined ? undefined : t(cell.error)),
    label: t(STATE_LABELS[cell.state]),
    disabled: cell.state === 'Disabled',
    readOnly: cell.state === 'Read-only',
  }
}

const EMAIL = cellsOf({
  empty: '',
  filled: 'ada@example.com',
  invalid: 'ada@example',
  error: msg`Enter a full address, like ada@example.com.`,
})
function EmailCell({ cell }: { cell: Cell<string> }): ReactElement {
  const c = useCell(cell)
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => (
        <Input
          {...bind}
          type="email"
          autoComplete="email"
          placeholder={SAMPLE.email}
          readOnly={c.readOnly}
        />
      )}
    </FormField>
  )
}

const NOTE = cellsOf({
  empty: '',
  filled: 'Rolled back at 14:02 after the error rate passed 2%.',
  invalid: 'x'.repeat(12),
  error: msg`Write at least 20 characters, so the next reader knows why.`,
})
function NoteCell({ cell }: { cell: Cell<string> }): ReactElement {
  const c = useCell(cell)
  const { t } = useLingui()
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => (
        <Textarea
          {...bind}
          rows={3}
          autoComplete="off"
          placeholder={t`What happened?`}
          readOnly={c.readOnly}
        />
      )}
    </FormField>
  )
}

const ENVIRONMENT = cellsOf<string | null>({
  empty: null,
  filled: 'staging',
  invalid: null,
  error: msg`Pick the environment to deploy to.`,
})
function EnvironmentCell({ cell }: { cell: Cell<string | null> }): ReactElement {
  const c = useCell(cell)
  const { t } = useLingui()
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => (
        <Select
          {...bind}
          aria-label={c.label}
          options={translateOptions(t, ENVIRONMENTS)}
          placeholder={t`Choose one`}
          readOnly={c.readOnly}
        />
      )}
    </FormField>
  )
}

const REGION = cellsOf({
  empty: '',
  filled: 'eu-central',
  invalid: '',
  error: msg`Pick a region.`,
})
const regions = (t: Translate) => [
  { value: '', label: t(msg`Choose a region`) },
  { value: 'eu-central', label: t(msg`EU central`) },
  { value: 'us-east', label: t(msg`US east`) },
  { value: 'ap-south', label: t(msg`AP south`) },
]
function RegionCell({ cell }: { cell: Cell<string> }): ReactElement {
  const c = useCell(cell)
  const { t } = useLingui()
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => <NativeSelect {...bind} options={regions(t)} />}
    </FormField>
  )
}

const TERMS = cellsOf({
  empty: false,
  filled: true,
  invalid: false,
  error: msg`Accept the terms to go on.`,
})
function TermsCell({ cell }: { cell: Cell<boolean> }): ReactElement {
  const c = useCell(cell)
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => <Checkbox {...bind} readOnly={c.readOnly} />}
    </FormField>
  )
}

const TEAM = cellsOf<string | null>({
  empty: null,
  filled: 'payments',
  invalid: null,
  error: msg`Pick the team that owns it.`,
})
function TeamCell({ cell }: { cell: Cell<string | null> }): ReactElement {
  const c = useCell(cell)
  const { t } = useLingui()
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => (
        <Combobox {...bind} items={TEAM_VALUES} itemToStringLabel={teamLabel} readOnly={c.readOnly}>
          <ComboboxInput aria-label={c.label} placeholder={t`Search teams`} />
          <ComboboxContent empty={t`No team matches.`}>
            {(team: string) => (
              <ComboboxItem key={team} value={team}>
                {teamLabel(team)}
              </ComboboxItem>
            )}
          </ComboboxContent>
        </Combobox>
      )}
    </FormField>
  )
}

const REPLICAS = cellsOf<number | null>({
  empty: null,
  filled: 4,
  invalid: null,
  error: msg`Enter how many replicas to run.`,
})
function ReplicasCell({ cell }: { cell: Cell<number | null> }): ReactElement {
  const c = useCell(cell)
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => <NumberField {...bind} min={1} max={20} readOnly={c.readOnly} />}
    </FormField>
  )
}

const SWITCH = cellsOf({
  empty: false,
  filled: true,
  invalid: false,
  error: msg`Turn it on to go on.`,
})
function SwitchCell({ cell }: { cell: Cell<boolean> }): ReactElement {
  const c = useCell(cell)
  return (
    <FormField label={c.label} field={c.field} disabled={c.disabled}>
      {(bind) => <Switch {...bind} readOnly={c.readOnly} />}
    </FormField>
  )
}

const UPLOAD_STATES = ['Rest', 'Invalid', 'Disabled'] as const
function UploadCell({ state }: { state: (typeof UPLOAD_STATES)[number] }): ReactElement {
  const { t } = useLingui()
  const field = useSpecimen<File[]>(
    [],
    state === 'Invalid' ? t`Attach a PNG or SVG under 1 MB.` : undefined,
  )
  return (
    <FormField label={t(STATE_LABELS[state])} field={field} disabled={state === 'Disabled'}>
      {(bind) => (
        <FileUpload
          {...bind}
          accept="image/png,image/svg+xml"
          maxSize={1_000_000}
          hint={t`PNG or SVG, up to 1 MB.`}
        />
      )}
    </FormField>
  )
}

/** Two fields that carry an icon or a unit, beside each other from `@regular`. */
function Affixes(): ReactElement {
  const { t } = useLingui()
  const query = useSpecimen('')
  const timeout = useSpecimen('')
  return (
    <div className="grid max-w-5xl gap-6 @regular:grid-cols-2">
      <FormField
        label={t`Search the logs`}
        description={t`A leading icon, drawn inside the field.`}
        field={query}
      >
        {(bind) => (
          <Input {...bind} autoComplete="off" placeholder={t`Service or message`} start={Search} />
        )}
      </FormField>
      <FormField
        label={t`Timeout`}
        description={t`A trailing unit, drawn inside the field.`}
        field={timeout}
      >
        {(bind) => (
          <Input
            {...bind}
            inputMode="numeric"
            autoComplete="off"
            placeholder={SAMPLE.timeout}
            end={SAMPLE.unitMs}
          />
        )}
      </FormField>
    </div>
  )
}

const API_KEY = 'sk_live_4f9a2c81e07b'

/** A password with its reveal button, and a read-only key with its copy button. */
function OwnButtons(): ReactElement {
  const { t } = useLingui()
  const password = useSpecimen('')
  const key = useSpecimen(API_KEY)
  return (
    <div className="grid max-w-5xl gap-6 @regular:grid-cols-2">
      <FormField
        label={t`Password`}
        description={t`The button in the field reveals this field only.`}
        field={password}
      >
        {(bind) => <PasswordInput {...bind} autoComplete="new-password" />}
      </FormField>
      <FormField label={t`API key`} description={t`Copied with the button at its end.`} field={key}>
        {(bind) => (
          <Input
            {...bind}
            readOnly
            autoComplete="off"
            end={<CopyButton value={API_KEY} label={t`API key`} size="sm" />}
          />
        )}
      </FormField>
    </div>
  )
}

const fieldOptions = (t: Translate) => [
  { value: 'service', label: t(msg`Service`) },
  { value: 'message', label: t(msg`Message`) },
]

/** Controls that make one request, and a field with addons outside its edge: each binds through its inner input. */
function Groups(): ReactElement {
  const { t } = useLingui()
  const scope = useSpecimen('service')
  const text = useSpecimen('')
  const site = useSpecimen('')
  const budget = useSpecimen('')
  const period = useSpecimen('month')
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <FormField label={t`Find in the logs`} field={text}>
        {(bind) => (
          <ControlGroup fill aria-label={t`Find in the logs`}>
            <NativeSelect
              aria-label={t`Field to search`}
              options={fieldOptions(t)}
              className="grow-0"
              value={scope.state.value}
              onValueChange={scope.handleChange}
            />
            <Input {...bind} autoComplete="off" placeholder={t`Find in the logs`} />
            <Button variant="primary">
              <Trans>Search</Trans>
            </Button>
          </ControlGroup>
        )}
      </FormField>
      <FormField label={t`Website`} field={site}>
        {(bind) => (
          <InputGroup aria-label={t`Website`}>
            <InputAddon>{SAMPLE.urlPrefix}</InputAddon>
            <Input {...bind} autoComplete="url" placeholder={SAMPLE.host} />
          </InputGroup>
        )}
      </FormField>
      <FormField label={t`Budget`} field={budget}>
        {(bind) => (
          <InputGroup aria-label={t`Budget`}>
            <InputAddon>{SAMPLE.currency}</InputAddon>
            <Input {...bind} inputMode="decimal" autoComplete="off" placeholder={SAMPLE.budget} />
            <NativeSelect
              aria-label={t`Budget period`}
              options={[
                { value: 'month', label: t`per month` },
                { value: 'year', label: t`per year` },
              ]}
              value={period.state.value}
              onValueChange={period.handleChange}
            />
          </InputGroup>
        )}
      </FormField>
    </div>
  )
}

/** One size, every control: each in its field, one height whichever control draws it. */
function SizeRow({ size }: { size: 'md' | 'sm' }): ReactElement {
  const { t } = useLingui()
  const name = useSpecimen('')
  const region = useSpecimen('eu-central')
  const environment = useSpecimen<string | null>('staging')
  const replicas = useSpecimen<number | null>(3)
  const due = useSpecimen<CalendarDate | null>(null)
  const range = useSpecimen('7d')
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Button size={size}>{size === 'md' ? t`Medium` : t`Small`}</Button>
      <FormField label={t`Name`} field={name}>
        {(bind) => (
          <Input {...bind} size={size} autoComplete="off" placeholder={t`Name`} className="w-40" />
        )}
      </FormField>
      <FormField label={t`Region`} field={region}>
        {(bind) => <NativeSelect {...bind} size={size} options={regions(t)} className="w-44" />}
      </FormField>
      <FormField label={t`Environment`} field={environment}>
        {(bind) => (
          <Select
            {...bind}
            size={size}
            aria-label={t`Environment`}
            options={translateOptions(t, ENVIRONMENTS)}
            className="w-44"
          />
        )}
      </FormField>
      <FormField label={t`Replicas`} field={replicas}>
        {(bind) => <NumberField {...bind} size={size} className="w-32" />}
      </FormField>
      <FormField label={t`Due`} field={due}>
        {(bind) => <DatePicker {...bind} size={size} aria-label={t`Due`} className="w-40" />}
      </FormField>
      <FormField label={t`Range`} field={range}>
        {(bind) => (
          <Segmented
            {...bind}
            size={size}
            options={[
              { value: '7d', label: t`7 days` },
              { value: '30d', label: t`30 days` },
            ]}
          />
        )}
      </FormField>
    </div>
  )
}

/** Every control at medium, then small. */
function Heights(): ReactElement {
  return (
    <div className="flex flex-col gap-6">
      <SizeRow size="md" />
      <SizeRow size="sm" />
    </div>
  )
}

/** The cells of one control, one column on a phone and a row of five wide. */
function Cells({ children }: { children: ReactElement[] }): ReactElement {
  return <div className="grid gap-4 @regular:grid-cols-3 @wide:grid-cols-5">{children}</div>
}

/**
 * Each input control in the states the kit draws: rest, filled, invalid, disabled and read-only for
 * the field controls; file upload shows rest, invalid and disabled. Hover and focus are live on each
 * cell (point at it, tab into it); the scheme is the shell's own, so light and dark are the toggle in
 * the settings menu. Loading has no input form in the kit: only `Button` takes `loading` (/kit/forms/buttons).
 */
const dueOptions = (t: Translate) => [
  { value: '2026-11-22', label: t(msg`Today`) },
  { value: '2026-11-23', label: t(msg`Tomorrow`) },
  { value: '2026-11-25', label: t(msg`In 3 days`) },
  { value: '2026-11-29', label: t(msg`Next week`) },
]

function TagsAndCodes(): ReactElement {
  const { t } = useLingui()
  const isEmail = (tag: string): string | undefined =>
    /^\S+@\S+\.\S+$/.test(tag) ? undefined : t`Not an email address`
  const invitees = useSpecimen<string[]>(['ana@example.com', 'lee@example'])
  const code = useSpecimen('48')
  const wrong = useSpecimen('123456', t`That code is wrong. Request a new one.`)
  const due = useSpecimen('2026-11-23')
  const snooze = useSpecimen<LocalDateTime | null>('2026-11-23T08:00')
  return (
    <div className="grid max-w-5xl gap-6 @regular:grid-cols-2">
      <FormField
        label={t`Invite by email`}
        description={t`Type, or paste a list: commas, semicolons and line breaks split it.`}
        field={invitees}
      >
        {(bind) => (
          <TagInput
            {...bind}
            aria-label={t`Invite by email`}
            validate={isEmail}
            inputMode="email"
            placeholder={SAMPLE.email}
          />
        )}
      </FormField>
      <FormField
        label={t`Due date`}
        description={t`The pills write the date; typing another one clears the pick.`}
        field={due}
      >
        {(bind) => (
          <div {...bind} className="flex flex-col gap-2">
            <QuickPicks
              aria-label={t`Due date shortcuts`}
              options={dueOptions(t)}
              value={due.state.value}
              onValueChange={due.handleChange}
            />
            <Input
              type="date"
              aria-label={t`Due date`}
              value={due.state.value}
              onValueChange={due.handleChange}
            />
          </div>
        )}
      </FormField>
      <FormField
        label={t`Snooze until`}
        description={t`A day and a time of day, from a shortcut or the calendar.`}
        field={snooze}
      >
        {(bind) => (
          <DateTimePicker
            {...bind}
            aria-label={t`Snooze until`}
            presets={[
              { value: '2026-11-23T08:00', label: t`Tomorrow` },
              { value: '2026-11-29T08:00', label: t`Next week` },
            ]}
          />
        )}
      </FormField>
      <FormField
        label={t`Verification code`}
        description={t`Six digits; a pasted code fills every box.`}
        field={code}
      >
        {(bind) => <OneTimeCode {...bind} aria-label={t`Verification code`} />}
      </FormField>
      <FormField
        label={t`Verification code, wrong`}
        description={t`Every box turns red and the message follows.`}
        field={wrong}
      >
        {(bind) => <OneTimeCode {...bind} aria-label={t`Verification code, wrong`} />}
      </FormField>
    </div>
  )
}

function InputsRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-forms-inputs">
      <Section title={t`Long text`} summary={t`Textarea, growing from three lines.`}>
        <Cells>
          {NOTE.map((cell) => (
            <NoteCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section
        title={t`Text`}
        summary={t`Input with an email token. Hover and focus are live on every cell.`}
      >
        <Cells>
          {EMAIL.map((cell) => (
            <EmailCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section title={t`Select`} summary={t`Fewer than ten known values.`}>
        <Cells>
          {ENVIRONMENT.map((cell) => (
            <EnvironmentCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section
        title={t`Native select`}
        summary={t`The platform picker, for a phone or a table row.`}
      >
        <Cells>
          {REGION.map((cell) => (
            <RegionCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section title={t`Checkbox`} summary={t`A yes or no submitted with the form.`}>
        <Cells>
          {TERMS.map((cell) => (
            <TermsCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section
        title={t`Combobox`}
        summary={t`Search, or 50 or more options; typing filters the list.`}
      >
        <Cells>
          {TEAM.map((cell) => (
            <TeamCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section title={t`Number`} summary={t`A number with steppers, formatted in the locale.`}>
        <Cells>
          {REPLICAS.map((cell) => (
            <ReplicasCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section title={t`Switch`} summary={t`A setting that takes effect as it flips.`}>
        <Cells>
          {SWITCH.map((cell) => (
            <SwitchCell key={cell.state} cell={cell} />
          ))}
        </Cells>
      </Section>
      <Section title={t`Affixes`} summary={t`An icon before the value, a unit after it.`}>
        <Affixes />
      </Section>
      <Section
        title={t`Buttons in a field`}
        summary={t`A button inside a field acts on that field only.`}
      >
        <OwnButtons />
      </Section>
      <Section
        title={t`Groups`}
        summary={t`Controls that make one request, and addons outside a field.`}
      >
        <Groups />
      </Section>
      <Section
        title={t`One height`}
        summary={t`Every control at medium, then small. Under touch a lone small button keeps 24 px drawn with a 44 px hit area; in a group it lifts to 44.`}
      >
        <Heights />
      </Section>
      <Section
        title={t`Tags, code and date shortcuts`}
        summary={t`Chips for a list, boxes for a code, pills for a date.`}
      >
        <TagsAndCodes />
      </Section>
      <Section title={t`File upload`} summary={t`Files from disk; the limits are in the hint.`}>
        <Cells>
          {UPLOAD_STATES.map((state) => (
            <UploadCell key={state} state={state} />
          ))}
        </Cells>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/forms/inputs')({
  staticData: { title: label(msg`Inputs and states`) },
  component: InputsRoute,
})
