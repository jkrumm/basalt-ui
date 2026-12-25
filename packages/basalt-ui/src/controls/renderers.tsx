/**
 * One renderer per `handle.kind`. A renderer draws the input only: the label, the override cue and
 * the reset belong to `ControlView`, so a renderer cannot forget them. The `as` of a spec picks a
 * built-in form of the value (a closed union, so an unknown name does not compile) or a kind the app
 * declared with `defineControlKind`, which draws from the binding before the built-ins' switch.
 *
 * | kind | default | `as` |
 * |-|-|-|
 * | enum | `select` | `segmented` |
 * | multi | `combobox` | `segmented` |
 * | string | `input`; `options` and no `as` draw a pick | `select`, `segmented` (with `options`), `search`, `date-stepper` (`unit`: day, week, month) |
 * | number | `number` | `slider` (needs `min` and `max`); `options` and no `as` draw a pick |
 * | boolean | `switch` | `checkbox` |
 * | range | `select` | `segmented` |
 */
import { useState } from 'react'
import type { ReactElement } from 'react'
import { useFormat } from '../core/format'
import type { Format } from '../core/format'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { controls } from '../core/messages/controls'
import type { ControlHandle } from '../core/ports'
import { Button } from '../ui/button'
import { Checkbox } from '../ui/checkbox'
import { Combobox, ComboboxChips, ComboboxContent, ComboboxItem } from '../ui/combobox'
import { Input } from '../ui/input'
import { NumberField } from '../ui/number-field'
import { Segmented } from '../ui/segmented'
import { Select } from '../ui/select'
import { Slider } from '../ui/slider'
import { bindingOf } from '../core/binding'
import type { ControlKind, ControlSize, FilterSpec } from './contract'
import { DateStepper } from '../core/date-stepper'
import { optionsOf, withHint } from './option-text'
import type { RangeValue } from './option-text'
import { SegmentedPick, SwitchInput } from './toggle-inputs'
import { useCommittedField } from './use-committed-field'
import type { CommittedField } from './use-committed-field'

export type { ControlSize }

export type RendererProps<T> = {
  spec: FilterSpec<T>
  value: T
  onChange(next: T): void
  /** Unsets the field (`handle.clear()`): the way a number or an enum is emptied. */
  onClear(): void
  size: ControlSize
  /** Layout only: the width the home gives the control. */
  className: string
}

type Bounds = { min?: number; max?: number; step?: number; int?: boolean }

const boundsOf = <T,>(handle: ControlHandle<T>): Bounds =>
  ((handle as { bounds?: Bounds }).bounds ?? {}) as Bounds

function ClearButton({
  label,
  clear,
}: {
  label: string
  clear: CommittedField<never>['clearProps']
}): ReactElement {
  return (
    <Button
      variant="ghost"
      shape="icon"
      aria-label={label}
      data-control-clear=""
      onMouseDown={clear.onMouseDown}
      onClick={clear.onClick}
    >
      <svg viewBox="0 0 16 16" className="size-3" fill="none" aria-hidden="true">
        <path
          d="M4 4l8 8M12 4l-8 8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </Button>
  )
}

/** The Select form of a pick, over an enum's strings or a number's catalogue. */
function PickSelect<V>({
  spec,
  options,
  value,
  onChange,
  size,
  className,
}: Pick<RendererProps<V>, 'value' | 'onChange' | 'size'> & {
  spec: Pick<FilterSpec<unknown>, 'label' | 'placeholder'>
  options: readonly { value: V; label: string; disabled?: boolean }[]
  className?: string
}): ReactElement {
  return (
    <Select<V>
      aria-label={spec.label}
      size={size}
      {...(className !== undefined && { className })}
      options={options}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next)
      }}
      {...(spec.placeholder !== undefined && { placeholder: spec.placeholder })}
    />
  )
}

// ---- enum --------------------------------------------------------------------------------

function EnumRenderer({
  spec,
  value,
  onChange,
  size,
  className,
}: RendererProps<string>): ReactElement {
  const options = optionsOf(spec, useFormat())
  if (spec.as === 'segmented') {
    return (
      <SegmentedPick
        label={spec.label}
        options={options}
        value={value}
        onChange={onChange}
        size={size}
        className={className}
      />
    )
  }
  return withHint(
    <PickSelect<string>
      spec={spec}
      options={options}
      value={value}
      onChange={onChange}
      size={size}
      className={className}
    />,
    spec.label,
    options,
  )
}

// ---- multi -------------------------------------------------------------------------------

function MultiRenderer({
  spec,
  value,
  onChange,
  size,
  className,
}: RendererProps<readonly string[]>): ReactElement {
  const options = optionsOf(spec, useFormat())
  const t = useMessages(controls, common)
  if (spec.as === 'segmented') {
    return withHint(
      <Segmented
        multiple
        aria-label={spec.label}
        size={size}
        className={className}
        options={options}
        value={value}
        onValueChange={onChange}
      />,
      spec.label,
      options,
    )
  }
  const labelOf = (v: string): string => options.find((o) => o.value === v)?.label ?? v
  return withHint(
    <Combobox<string, true>
      multiple
      className={className}
      items={options.map((o) => o.value)}
      value={[...value]}
      onValueChange={(next, details) => {
        // Base UI empties a multi combobox on Escape once the list is closed. A close key never
        // unsets an applied filter; the explicit Clear and `Reset all` are the ways to do that.
        if (details.reason === 'escape-key') return
        onChange(next)
      }}
      itemToStringLabel={labelOf}
    >
      <ComboboxChips
        aria-label={spec.label}
        size={size}
        placeholder={spec.placeholder ?? t('common.any')}
        itemToLabel={labelOf as (value: never) => string}
      />
      <ComboboxContent>
        {(item: string) => (
          <ComboboxItem
            key={item}
            value={item}
            disabled={options.find((o) => o.value === item)?.disabled === true}
          >
            {labelOf(item)}
          </ComboboxItem>
        )}
      </ComboboxContent>
    </Combobox>,
    spec.label,
    options,
  )
}

// ---- string ------------------------------------------------------------------------------

function StringRenderer(props: RendererProps<string>): ReactElement {
  const format = useFormat()
  if (props.spec.as === 'date-stepper') return <DateStepRenderer {...props} />
  if (isPick(props.spec, format)) return <PickRenderer {...props} />
  return <TextRenderer {...props} />
}

/**
 * Whether a string spec is drawn as a pick of its catalogue: `as: 'select'` or `'segmented'`, or no
 * `as` at all, as long as there is something to pick from. With no catalogue the text box is the only
 * form that can take a value.
 */
export function isPick<T>(spec: FilterSpec<T>, format: Format): boolean {
  if (spec.as !== undefined && spec.as !== 'select' && spec.as !== 'segmented') return false
  return optionsOf(spec, format).length > 0
}

/** A string whose values come from a runtime catalogue (`options` on the spec or the handle): a pick, not a text box. */
function PickRenderer(props: RendererProps<string>): ReactElement {
  const t = useMessages(controls, common)
  const { spec, value, onClear, className } = props
  // An empty string is "nothing picked", so the closed select says so.
  const named = { ...spec, placeholder: spec.placeholder ?? t('common.any') }
  if (spec.clearable !== true) return <EnumRenderer {...props} spec={named} />
  // The wrapper stays while nothing is picked: adding it on the first pick would remount the select
  // and drop its focus.
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <EnumRenderer {...props} spec={named} />
      {value !== '' && (
        <ClearButton
          label={t('common.clear')}
          clear={{ onMouseDown: (event) => event.preventDefault(), onClick: onClear }}
        />
      )}
    </div>
  )
}

function DateStepRenderer({
  spec,
  value,
  onChange,
  onClear,
  size,
  className,
}: RendererProps<string>): ReactElement {
  return (
    <DateStepper
      label={spec.label}
      unit={spec.unit ?? 'day'}
      now={spec.now}
      timeZone={spec.timeZone}
      size={size}
      className={className}
      value={value}
      onValueChange={(next) => {
        if (next === '') onClear()
        else onChange(next)
      }}
    />
  )
}

function TextRenderer({
  spec,
  value,
  onChange,
  size,
  className,
}: RendererProps<string>): ReactElement {
  const t = useMessages(controls, common)
  const field = useCommittedField<string>({ value, empty: '', onCommit: onChange })
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <Input
        type={spec.as === 'search' ? 'search' : 'text'}
        aria-label={spec.label}
        size={size}
        value={field.draft}
        onChange={(event) => {
          field.change(event.currentTarget.value)
        }}
        {...field.inputProps}
        {...(spec.placeholder !== undefined && { placeholder: spec.placeholder })}
      />
      {spec.clearable === true && field.draft !== '' && (
        <ClearButton label={t('common.clear')} clear={field.clearProps} />
      )}
    </div>
  )
}

// ---- number ------------------------------------------------------------------------------

/**
 * A slider that writes once: while it is dragged it shows its own draft (thumb and value), and the
 * store gets the value on release or on a key step. A change of the stored value ends the draft.
 */
function SliderInput({
  label,
  value,
  step,
  onCommit,
  ...props
}: {
  label: string
  value: number
  min: number
  max: number
  step: number | undefined
  className: string
  onCommit(next: number): void
}): ReactElement {
  const [draft, setDraft] = useState<number | null>(null)
  const [seen, setSeen] = useState(value)
  if (!Object.is(seen, value)) {
    setSeen(value)
    setDraft(null)
  }
  return (
    <Slider
      {...props}
      aria-label={label}
      {...(step !== undefined && { step })}
      value={draft ?? value}
      showValue
      onValueChange={setDraft}
      onValueCommitted={onCommit}
    />
  )
}

function NumberRenderer({
  spec,
  value,
  onChange,
  onClear,
  size,
  className,
}: RendererProps<number>): ReactElement {
  const t = useMessages(controls, common)
  // A number handle's catalogue holds numbers, which `Option` types as strings.
  const catalogue = optionsOf(spec, useFormat())
  const options = catalogue as unknown as readonly { value: number; label: string }[]
  const bounds = boundsOf(spec.handle)
  const field = useCommittedField<number | null>({
    value,
    empty: null,
    onCommit: (next) => {
      if (next === null) onClear()
      else onChange(next)
    },
  })
  if (spec.as === 'slider' && bounds.min !== undefined && bounds.max !== undefined) {
    return (
      <SliderInput
        label={spec.label}
        className={className}
        min={bounds.min}
        max={bounds.max}
        step={bounds.step}
        value={value}
        onCommit={onChange}
      />
    )
  }
  // A catalogue is a pick of its numbers; an `as` that names a form keeps that form.
  if (spec.as === undefined && options.length > 0) {
    return (
      <div className={`flex items-center gap-1 ${className}`}>
        {withHint(
          <PickSelect<number>
            spec={spec}
            options={options}
            value={value}
            onChange={onChange}
            size={size}
          />,
          spec.label,
          catalogue,
        )}
        {spec.clearable === true && field.draft !== null && (
          <ClearButton label={t('common.clear')} clear={field.clearProps} />
        )}
      </div>
    )
  }
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <NumberField
        aria-label={spec.label}
        size={size}
        value={field.draft}
        // `int` is refused by the codec, not rounded: a typed 1.5 would never land and the draft
        // would keep showing it over the stored value, so the input rounds it before it is a draft.
        onValueChange={(next) => {
          field.change(next !== null && bounds.int === true ? Math.round(next) : next)
        }}
        {...(bounds.int === true && { format: { maximumFractionDigits: 0 } })}
        {...(bounds.min !== undefined && { min: bounds.min })}
        {...(bounds.max !== undefined && { max: bounds.max })}
        {...(bounds.step !== undefined && { step: bounds.step })}
        {...(spec.placeholder !== undefined && { placeholder: spec.placeholder })}
        {...field.inputProps}
      />
      {spec.clearable === true && field.draft !== null && (
        <ClearButton label={t('common.clear')} clear={field.clearProps} />
      )}
    </div>
  )
}

// ---- boolean -----------------------------------------------------------------------------

// A switch and a checkbox have a size of their own: the home's width is for text-like inputs.
function BooleanRenderer({ spec, value, onChange }: RendererProps<boolean>): ReactElement {
  if (spec.as === 'checkbox') {
    return <Checkbox aria-label={spec.label} checked={value} onCheckedChange={onChange} />
  }
  return <SwitchInput label={spec.label} value={value} onChange={onChange} />
}

// ---- range -------------------------------------------------------------------------------

// A date input reports every keystroke of the year (0002, 0020, ...), so a year under 1000 is not a
// day yet. ISO days compare as text.
const validDays = (from: string, to: string): boolean =>
  from >= '1000' && to >= '1000' && from <= to

function RangeRenderer({
  spec,
  value,
  onChange,
  size,
  className,
}: RendererProps<RangeValue>): ReactElement {
  const t = useMessages(controls, common)
  const options = optionsOf(spec, useFormat())
  const [picked, setPicked] = useState<string | null>(null)
  const [days, setDays] = useState<{ from: string; to: string }>({
    from: value.from ?? '',
    to: value.to ?? '',
  })
  // A change that did not come from here (a link, back) replaces the local pick and days; our own
  // write lands as the same preset and days, so it changes nothing on screen.
  const [seen, setSeen] = useState(value)
  if (seen.preset !== value.preset || seen.from !== value.from || seen.to !== value.to) {
    setSeen(value)
    setPicked(null)
    setDays({ from: value.from ?? '', to: value.to ?? '' })
  }
  const preset = picked ?? value.preset
  const pick = (next: string): void => {
    if (next === 'custom') {
      setPicked('custom')
      if (validDays(days.from, days.to)) onChange({ preset: 'custom', ...days })
      return
    }
    setPicked(null)
    onChange({ preset: next })
  }
  const editDay = (key: 'from' | 'to', day: string): void => {
    const next = { ...days, [key]: day }
    setDays(next)
    if (validDays(next.from, next.to)) onChange({ preset: 'custom', ...next })
  }
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      {withHint(
        spec.as === 'segmented' ? (
          <Segmented
            aria-label={spec.label}
            size={size}
            options={options}
            value={preset}
            onValueChange={pick}
          />
        ) : (
          <Select<string>
            aria-label={spec.label}
            size={size}
            options={options}
            value={preset}
            onValueChange={(next) => {
              if (next !== null) pick(next)
            }}
            className="min-w-32 flex-1"
          />
        ),
        spec.label,
        options,
      )}
      {preset === 'custom' && (
        <div className="flex min-w-0 flex-wrap items-center gap-1" data-slot="range-days">
          <Input
            type="date"
            size={size}
            aria-label={t('controls.rangeFrom', spec.label)}
            value={days.from}
            max={days.to === '' ? undefined : days.to}
            onChange={(event) => {
              editDay('from', event.currentTarget.value)
            }}
            className="w-36 min-w-0"
          />
          <Input
            type="date"
            size={size}
            aria-label={t('controls.rangeTo', spec.label)}
            value={days.to}
            min={days.from === '' ? undefined : days.from}
            onChange={(event) => {
              editDay('to', event.currentTarget.value)
            }}
            className="w-36 min-w-0"
          />
        </div>
      )}
    </div>
  )
}

// ---- dispatch ----------------------------------------------------------------------------

/**
 * The renderer of `spec.handle.kind`. The value arrives typed by the handle's `T`, which the kind
 * fixes (enum and string `string`, multi `readonly string[]`, number `number`, boolean `boolean`,
 * range a preset plus optional days), so the casts here restate what the router half guarantees.
 */
export function KindRenderer<T>(props: RendererProps<T>): ReactElement {
  const as = props.spec.as
  if (typeof as === 'object') return <DeclaredRenderer {...props} kind={as} />
  switch (props.spec.handle.kind) {
    case 'enum':
      return <EnumRenderer {...(props as unknown as RendererProps<string>)} />
    case 'multi':
      return <MultiRenderer {...(props as unknown as RendererProps<readonly string[]>)} />
    case 'string':
      return <StringRenderer {...(props as unknown as RendererProps<string>)} />
    case 'number':
      return <NumberRenderer {...(props as unknown as RendererProps<number>)} />
    case 'boolean':
      return <BooleanRenderer {...(props as unknown as RendererProps<boolean>)} />
    case 'range':
      return <RangeRenderer {...(props as unknown as RendererProps<RangeValue>)} />
    default:
      return props.spec.handle.kind satisfies never
  }
}

/** A kind the app declared: drawn from the home's binding, in a box that names it. */
function DeclaredRenderer<T>({
  spec,
  value,
  onChange,
  onClear,
  size,
  className,
  kind,
}: RendererProps<T> & { kind: ControlKind<T> }): ReactElement {
  const format = useFormat()
  const bind = bindingOf(
    value,
    (next: T | null) => {
      if (next === null) onClear()
      else onChange(next)
    },
    { label: spec.label },
  )
  return (
    <div data-kind={kind.id} className="contents">
      {kind.render(bind, {
        label: spec.label,
        size,
        className,
        options: optionsOf(spec, format) as unknown as readonly { value: T; label: string }[],
        clear: onClear,
      })}
    </div>
  )
}
