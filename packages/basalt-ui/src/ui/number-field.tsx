import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputIncrement,
} from '@ui-sdk/react/number-input'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { useState } from 'react'
import type { ComponentProps, ReactElement, Ref } from 'react'
import { cn } from '../core/cn'
import { scopeClass, useControlScope } from '../core/control-scope'
import { useFieldRoot, useFormValue } from './form-values'
import { base as baseMessages } from '../core/messages/base'
import { useMessages } from '../core/messages/use-messages'
import { useLocale } from '../core/use-locale'

/**
 * The `NumberField` cva table: a bordered row of decrement, text input and increment. The
 * stepper buttons keep their width; a coarse pointer gets a 44 px `::after` hit area on each.
 *
 * @example
 * numberFieldVariants({ size: 'sm' })
 */
export const numberFieldVariants = cva(
  'flex w-full min-w-0 items-stretch rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-aria-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50',
  {
    variants: {
      size: {
        md: 'h-ctl',
        sm: 'h-6',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

// The border sits outside the buttons, so the `::after` overlay reaches over it: the hit target is
// the full row height, not the row height minus 2 px.
const stepperVariants = cva(
  'relative flex shrink-0 items-center justify-center text-muted-foreground transition-colors select-none after:absolute after:inset-x-0 after:-inset-y-px hover:bg-accent hover:text-foreground pointer-coarse:after:-inset-x-2.5 pointer-coarse:after:-inset-y-[11px]',
  {
    variants: { size: { md: 'w-8', sm: 'w-6' } },
    defaultVariants: { size: 'md' },
  },
)

// The row has no `overflow-hidden` (it would clip the overlay), so the end buttons round their own
// outer corners to sit inside the border.
const EDGE_START = 'rounded-l-[calc(var(--radius-ctrl)-1px)]'
const EDGE_END = 'rounded-r-[calc(var(--radius-ctrl)-1px)]'

// The row's height includes its 1 px borders, so the stretched input would be 2 px short of it (22 px
// at `sm`, under the 24 px target floor); the negative margin lets it
// span border to border, as the combobox input does.
const entryVariants = cva(
  '-my-px min-w-0 flex-1 scroll-my-1.5 bg-transparent text-center tabular-nums outline-none placeholder:text-faint',
  {
    variants: { size: { md: 'px-3 text-sm', sm: 'px-2 text-xs' } },
    defaultVariants: { size: 'md' },
  },
)

/** Every `data-slot` this module renders, from the part's name to UI SDK's slot. */
export const numberFieldParts = { 'number-field': 'number-input' } as const

type RootProps = ComponentProps<typeof NumberInput>

export type NumberFieldProps = Omit<
  RootProps,
  | 'className'
  | 'children'
  | 'locale'
  | 'onValueCommit'
  | 'wheel'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-describedby'
> &
  VariantProps<typeof numberFieldVariants> & {
    /**
     * BCP 47 tag for the digits and separators. Default: the provider's `locale`, else `en`; pass the
     * same tag on server and client so the text hydrates unchanged.
     */
    locale?: string
    /** Rounds a typed value to the `step` grid when it is committed. Off: it stays as typed. */
    snapOnStep?: boolean
    /** Fires once an interaction that changed the value ends: for saving. */
    onValueCommitted?: RootProps['onValueCommit']
    /** Lets the mouse wheel step the value while the input has focus. */
    allowWheelScrub?: boolean
    /** The text input. */
    inputRef?: Ref<HTMLInputElement> | undefined
    /** Names the text input; a wrapping `<label>` or `FieldLabel` does too. */
    'aria-label'?: string
    'aria-labelledby'?: string
    'aria-describedby'?: string
    placeholder?: string
    /** Layout only (`w-40`, `max-w-xs`). Height belongs to `size`. */
    className?: string
  }

/** UI SDK shows as many decimals as `step` has; a number shows what `Intl` shows, up to three. */
function withDecimals(format: Intl.NumberFormatOptions = {}): Intl.NumberFormatOptions {
  const plain = format.style === undefined || ['decimal', 'unit'].includes(format.style)
  if (!plain || format.maximumSignificantDigits !== undefined) return format
  return { maximumFractionDigits: Math.max(3, format.minimumFractionDigits ?? 0), ...format }
}

/** The number in a typed text, or `null`: the locale's separators, a fraction for a percent. */
function typedNumber(
  text: string,
  locale: string,
  format: Intl.NumberFormatOptions,
): number | null {
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6)
  const symbol = (type: 'group' | 'decimal'): string =>
    parts.find((part) => part.type === type)?.value ?? ''
  // The locale's own digits, nine first.
  const digits = new Intl.NumberFormat(locale, { useGrouping: false }).format(9876543210)
  const plain = [...text]
    .map((char) => (digits.includes(char) ? String(9 - digits.indexOf(char)) : char))
    .join('')
    .replaceAll(symbol('group'), '')
    .replace(symbol('decimal'), '.')
    .replace('\u2212', '-')
    .replace(/[^0-9.-]/g, '')
  if (!/\d/.test(plain) || Number.isNaN(Number(plain))) return null
  return format.style === 'percent' ? Number(plain) / 100 : Number(plain)
}

const STEP_ICON = {
  viewBox: '0 0 12 12',
  className: 'size-3',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  'aria-hidden': true,
} as const

/**
 * A number input on UI SDK with decrement and increment buttons; arrow keys step it, Shift steps
 * by `largeStep`. The text is formatted and parsed in `locale` (`1.234,5` in `de-DE`). A typed value
 * stays as typed unless `snapOnStep`. Works with no provider and joins a `Field` when wrapped in one.
 *
 * @useWhen a number the user types or steps (a quantity, a price) with a min, a max and locale formatting
 * @neverWhen the value is a range on a scale (use Slider), or free text that happens to contain digits (use Input)
 * @instead Slider, Input
 * @example
 * <NumberField value={qty} onValueChange={setQty} min={0} aria-label="Quantity" />
 * <NumberField locale="de-DE" format={{ style: 'currency', currency: 'EUR' }} aria-label="Price" />
 */
export function NumberField({
  size,
  locale: ownLocale,
  className,
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  allowWheelScrub,
  inputRef,
  snapOnStep = false,
  format,
  name,
  disabled,
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  placeholder,
  ...props
}: NumberFieldProps): ReactElement {
  const t = useMessages(baseMessages)
  const scope = useControlScope()
  const appLocale = useLocale()
  const locale = ownLocale ?? appLocale
  const step = size ?? scope?.size
  const [own, setOwn] = useState(defaultValue ?? null)
  const { name: submitted, disabled: off } = useFieldRoot({ name, disabled })
  const current = value !== undefined ? value : own
  useFormValue(submitted, current, off)
  const shownFormat = withDecimals(format)
  // UI SDK always commits on the step grid. For a typed text in range, that commit only rounds it
  // and is cancelled; out of range it clamps to `min` or `max` and goes through.
  const rounds = (input: EventTarget | null): boolean => {
    if (snapOnStep || !(input instanceof HTMLInputElement)) return false
    const typed = typedNumber(input.value, locale, shownFormat)
    return typed !== null && typed >= (props.min ?? -Infinity) && typed <= (props.max ?? Infinity)
  }
  return (
    <NumberInput
      {...props}
      data-name="number-field"
      {...(value !== undefined && { value })}
      {...(defaultValue !== undefined && { defaultValue })}
      {...(submitted !== undefined && { name: submitted })}
      {...(off && { disabled: true })}
      {...(onValueCommitted !== undefined && { onValueCommit: onValueCommitted })}
      {...(allowWheelScrub !== undefined && { wheel: allowWheelScrub })}
      format={shownFormat}
      onValueChange={(next, details) => {
        if (details.reason === 'input-commit' && rounds(details.event?.target ?? null))
          return details.cancel()
        onValueChange?.(next, details)
        if (!details.canceled) setOwn(next)
      }}
      locale={locale}
      className={cn(numberFieldVariants({ size: step }), scopeClass(scope), className)}
    >
      <NumberInputDecrement
        aria-label={t('base.number.decrease')}
        className={cn(stepperVariants({ size: step }), EDGE_START)}
      >
        <svg {...STEP_ICON}>
          <path d="M2.5 6h7" />
        </svg>
      </NumberInputDecrement>
      <NumberInputControl
        className={entryVariants({ size: step })}
        {...(id !== undefined && { id })}
        {...(inputRef !== undefined && { ref: inputRef })}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        placeholder={placeholder}
      />
      <NumberInputIncrement
        aria-label={t('base.number.increase')}
        className={cn(stepperVariants({ size: step }), EDGE_END)}
      >
        <svg {...STEP_ICON}>
          <path d="M2.5 6h7M6 2.5v7" />
        </svg>
      </NumberInputIncrement>
    </NumberInput>
  )
}
