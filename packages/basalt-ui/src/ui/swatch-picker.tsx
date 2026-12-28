import {
  Radio as UiRadio,
  RadioGroup as UiRadioGroup,
  RadioIndicator as UiRadioIndicator,
} from '@ui-sdk/react/radio'
import { cva } from 'class-variance-authority'
import { useState } from 'react'
import type { CSSProperties, FocusEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { ACCENT_FILLS } from '../core/appearance'
import type { AccentName } from '../core/appearance'
import { base as baseMessages } from '../core/messages/base'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { buttonVariants } from './button'
import { RadioValues, useRadioGroupRoot } from './radio-values'
import { useFieldBridgeRoot } from './field-bridge'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

/**
 * The named color tokens a swatch can carry. A free color value is not a choice: the palette decides.
 * `accent-<name>` is one of the package's accents (`ACCENT_NAMES`, basalt-ui/core/appearance), painted in that
 * accent's own fill whatever accent the page wears: the swatches of an accent picker.
 */
export const SWATCH_TOKENS = [
  'neutral',
  'brand',
  'good',
  'warn',
  'bad',
  'info',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
  'accent-blue',
  'accent-violet',
  'accent-rose',
  'accent-orange',
  'accent-green',
  'accent-teal',
] as const

export type SwatchToken = (typeof SWATCH_TOKENS)[number]

/** Each token's fill class, written out in full so the stylesheet generator sees every one. */
const FILL: Record<SwatchToken, string> = {
  neutral: 'bg-muted-foreground',
  brand: 'bg-brand-fill',
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
  'chart-1': 'bg-chart-1',
  'chart-2': 'bg-chart-2',
  'chart-3': 'bg-chart-3',
  'chart-4': 'bg-chart-4',
  'chart-5': 'bg-chart-5',
  'accent-blue': 'bg-(--swatch-fill)',
  'accent-violet': 'bg-(--swatch-fill)',
  'accent-rose': 'bg-(--swatch-fill)',
  'accent-orange': 'bg-(--swatch-fill)',
  'accent-green': 'bg-(--swatch-fill)',
  'accent-teal': 'bg-(--swatch-fill)',
}

/** An accent swatch's fill, as the `--swatch-fill` its class reads; none for a theme token. */
function fillStyle(token: SwatchToken): CSSProperties | undefined {
  if (!token.startsWith('accent-')) return undefined
  return {
    '--swatch-fill': ACCENT_FILLS[token.slice('accent-'.length) as AccentName],
  } as CSSProperties
}

/**
 * The `SwatchPicker` cva table: the grid the swatches sit in, four to a row. A coarse pointer opens
 * the gaps so the 44 px hit areas of two swatches never overlap. No axes.
 *
 * @example
 * swatchPickerVariants() // class string for a hand-built grid
 */
export const swatchPickerVariants = cva('grid w-fit grid-cols-4 gap-2 pointer-coarse:gap-4')

/**
 * The swatch table: a disc of one token, 28 px by default and 40 px for `size="large"`. It keeps its size on
 * every pointer and grows only its invisible `::after` hit area to 44 px for a coarse one. The picked swatch
 * carries a check and a ring set off from the disc, so the state never rides on color alone.
 */
const SWATCH_BASE =
  'relative inline-flex items-center justify-center rounded-full text-on-brand focus-ring transition-[box-shadow,outline-color] after:absolute after:top-1/2 after:left-1/2 after:-translate-1/2 pointer-coarse:after:size-11 hover:opacity-90 data-checked:outline-2 data-checked:outline-offset-2 data-checked:outline-solid data-checked:outline-foreground data-checked:focus-visible:outline-brand data-disabled:opacity-50'

/** A disc's size classes, written out in full so the stylesheet generator sees both. */
const SWATCH_SIZE = {
  default: 'size-7 after:size-7',
  large: 'size-10 after:size-10',
} as const

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const swatchPickerParts = { 'swatch-picker': 'radio-group' } as const

export type SwatchOption = {
  value: SwatchToken
  /** The color's name; every swatch is named by it, never by its color. */
  label: string
  disabled?: boolean
}

export type SwatchPickerProps = {
  options: readonly SwatchOption[]
  value?: SwatchToken | undefined
  onValueChange?: (value: SwatchToken) => void
  /** `inline` draws the grid in place; `menu` draws a trigger with the picked color that opens it. */
  display?: 'inline' | 'menu'
  name?: string
  disabled?: boolean
  required?: boolean
  'aria-invalid'?: boolean
  /** `large` draws 40 px discs for a field where the 28 px default reads small. */
  size?: 'default' | 'large'
  /** Names the picker. Required: a swatch has no text of its own. */
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  /** Fires once when focus leaves the picker (the menu: when it closes): the validate-on-blur hook. */
  onBlur?: () => void
  /** Layout only (`w-fit`). */
  className?: string
}

function Dot({ token }: { token: SwatchToken }): ReactElement {
  return (
    <span
      aria-hidden="true"
      style={fillStyle(token)}
      className={cn('size-3 shrink-0 rounded-full', FILL[token])}
    />
  )
}

/** The radio group of the swatches, bridged to the `Field` around it. */
function SwatchGrid({
  value,
  onValueChange,
  name,
  disabled,
  required,
  'aria-invalid': invalid,
  children,
  ...props
}: {
  value: SwatchToken | null
  onValueChange: ((value: SwatchToken) => void) | undefined
  name: string | undefined
  disabled: boolean
  required: boolean | undefined
  'aria-label': string | undefined
  'aria-labelledby': string | undefined
  'aria-describedby': string | undefined
  'aria-invalid': boolean
  className: string
  onBlur: (event: FocusEvent<HTMLDivElement>) => void
  onKeyDown: (event: { key: string }) => void
  children: ReactNode
}): ReactElement {
  const group = useRadioGroupRoot<SwatchToken>({
    props,
    value,
    defaultValue: undefined,
    onValueChange,
    name,
    disabled,
  })
  return (
    <RadioValues value={group.values}>
      <UiRadioGroup
        {...props}
        {...group.ui}
        {...(required !== undefined && { required })}
        {...(invalid && { 'aria-invalid': true })}
        data-name="swatch-picker"
      >
        {children}
      </UiRadioGroup>
    </RadioValues>
  )
}

/**
 * A small set of named color tokens as swatches, picked by a ring and a check. The value is the
 * token's name (`brand`, `chart-3`), never a color value, so a picked color follows the theme in
 * both schemes. `display="menu"` folds the grid into a popover behind a trigger that shows the
 * picked color, for a field with little room. Arrow keys move through the swatches; it joins a Base
 * UI `Field` when wrapped in one.
 *
 * @useWhen the user tags a record with one color of the palette: a stage, a label, a calendar
 * @neverWhen any color is allowed (a free color picker is not part of basalt) or the choice is not a color
 * @instead RadioGroup, Segmented
 * @example
 * <SwatchPicker aria-label="Stage color" value={color} onValueChange={setColor}
 *   options={[{ value: 'good', label: 'Green' }, { value: 'warn', label: 'Amber' }]} />
 */
export function SwatchPicker({
  options,
  value,
  onValueChange,
  display = 'inline',
  name,
  disabled = false,
  required,
  size = 'default',
  'aria-invalid': invalid = false,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  onBlur,
  className,
}: SwatchPickerProps): ReactElement {
  const t = useMessages(baseMessages, common)
  // A surrounding Field's name and disabled win, as on the inline grid and the other choice controls.
  const field = useFieldBridgeRoot({ name, disabled })
  const [open, setOpen] = useState(false)
  const pick = () => {
    setOpen(false)
    onBlur?.()
  }
  const picked = options.find((option) => option.value === value)
  const triggerName =
    ariaLabel === undefined || picked === undefined ? ariaLabel : `${ariaLabel}: ${picked.label}`

  const onFocusOut = (event: FocusEvent<HTMLDivElement>): void => {
    if (display === 'menu') return
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
      return
    onBlur?.()
  }

  const grid = (
    <SwatchGrid
      value={picked === undefined ? null : picked.value}
      onValueChange={onValueChange}
      name={display === 'inline' ? name : undefined}
      disabled={disabled}
      required={required}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      aria-invalid={invalid}
      className={cn(swatchPickerVariants(), display === 'inline' && className)}
      onBlur={onFocusOut}
      onKeyDown={(event) => {
        if (display === 'menu' && event.key === 'Enter' && picked !== undefined) pick()
      }}
    >
      {options.map((option) => (
        <UiRadio
          key={option.value}
          value={option.value}
          disabled={option.disabled ?? false}
          aria-label={option.label}
          // A click or Space picks and closes the menu; an arrow key selects without one.
          onClick={() => {
            if (display === 'menu') pick()
          }}
          {...(option.value.startsWith('accent-') && { style: fillStyle(option.value) ?? {} })}
          className={cn(SWATCH_BASE, SWATCH_SIZE[size], FILL[option.value])}
        >
          <UiRadioIndicator className="flex">
            <svg
              viewBox="0 0 12 12"
              className="size-3"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
            </svg>
          </UiRadioIndicator>
        </UiRadio>
      ))}
    </SwatchGrid>
  )
  if (display === 'inline') return grid

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) onBlur?.()
      }}
    >
      <PopoverTrigger
        className={cn(buttonVariants({ variant: 'secondary' }), 'justify-start', className)}
        disabled={field.disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
        aria-labelledby={ariaLabelledBy}
        aria-label={triggerName}
      >
        {picked === undefined ? null : <Dot token={picked.value} />}
        {picked?.label}
      </PopoverTrigger>
      <PopoverContent
        {...(ariaLabelledBy === undefined
          ? { 'aria-label': ariaLabel ?? t('common.color') }
          : { 'aria-labelledby': ariaLabelledBy })}
        className="w-auto"
      >
        {grid}
      </PopoverContent>
      {field.name !== undefined && (
        <input
          type="hidden"
          name={field.name}
          value={picked?.value ?? ''}
          disabled={field.disabled}
        />
      )}
    </Popover>
  )
}
