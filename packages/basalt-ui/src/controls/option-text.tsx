/**
 * What a control says about its options and values: the catalogue of a spec, the short text of a
 * value and the hint of its disabled options. It imports no input, so a slot that draws only
 * light inputs (`toggleSlot`) reaches none of the others.
 */
import type { ReactElement, ReactNode } from 'react'
import type { CalendarDate, Format } from '../core/format'
import { handleOptions } from '../core/label'
import { isCalendarDate } from '../core/zoned'
import { EXACT_DIGITS } from '../format/shared'
import { InfoHint } from '../ui/info-hint'
import type { FilterSpec } from './contract'

export type RangeValue = {
  readonly preset: string
  readonly from?: string | undefined
  readonly to?: string | undefined
}

export type Option = { value: string; label: string; disabled?: true; reason?: string }

/**
 * The catalogue of a spec: its own `options`, else the handle's. A multi's are its members. A facet
 * count joins its label as the locale writes it.
 */
export function optionsOf<T>(spec: FilterSpec<T>, format: Format): readonly Option[] {
  // A field handle's labels are read at the provider's locale (`format.locale`): lazy ones follow a switch.
  const own = (spec.options ?? handleOptions(spec.handle, format.locale)) as readonly Option[]
  const counts = new Map<unknown, number>((spec.facets ?? []).map((f) => [f.value, f.count]))
  if (counts.size === 0) return own
  return own.map((o) => {
    const count = counts.get(o.value)
    return count === undefined ? o : { ...o, label: `${o.label} (${format.number(count)})` }
  })
}

/**
 * The reason each disabled option names, one line per option, behind one info glyph beside the
 * control: a disabled segment takes no pointer events, so a tooltip on it would never open, and the
 * hint reaches touch and keyboard. Null when no option is disabled.
 */
export function DisabledOptionsHint({
  label,
  options,
}: {
  label: string
  options: readonly { label: string; disabled?: boolean; reason?: string }[]
}): ReactElement | null {
  const disabled = options.filter((o) => o.disabled === true)
  if (disabled.length === 0) return null
  return (
    <InfoHint label={label}>
      {disabled.map((o) => (
        <span key={o.label} className="block">
          {o.label}: {o.reason}
        </span>
      ))}
    </InfoHint>
  )
}

/** The control, with the hint of its disabled options after it; the control alone when none is. */
export function withHint(
  control: ReactNode,
  label: string,
  options: readonly Option[],
): ReactElement {
  if (!options.some((o) => o.disabled === true)) return <>{control}</>
  return (
    <span className="inline-flex items-center gap-1">
      {control}
      <DisabledOptionsHint label={label} options={options} />
    </span>
  )
}

/**
 * A short text for a value, for a pill and the cue's title: the option's label, a range as its
 * preset, a custom range and a date stepper's day as the locale writes a date.
 */
export function describeValue<T>(
  spec: FilterSpec<T>,
  value: T | undefined,
  format: Format,
): string {
  if (value === undefined || value === null) return ''
  const options = optionsOf(spec, format)
  if (typeof spec.as === 'object' && spec.as.valueText !== undefined) {
    const context = { label: spec.label, options: options as never }
    return spec.as.valueText(value, context)
  }
  // Display only: the value and the URL keep the ISO day, and text that is no day prints as it is.
  const day = (v: string): string => (isCalendarDate(v) ? format.date(v as CalendarDate) : v)
  const written = (v: unknown): string =>
    typeof v === 'number' ? format.number(v, EXACT_DIGITS) : String(v)
  const label = (v: unknown): string => options.find((o) => o.value === v)?.label ?? written(v)
  if (Array.isArray(value)) return value.length === 0 ? '' : value.map(label).join(', ')
  if (typeof value === 'object') {
    const range = value as unknown as RangeValue
    return range.preset === 'custom' && range.from !== undefined
      ? `${day(range.from)} – ${day(range.to ?? '')}`
      : label(range.preset)
  }
  return spec.as === 'date-stepper' && typeof value === 'string' ? day(value) : label(value)
}
