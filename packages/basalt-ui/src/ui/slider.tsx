import {
  Slider as UiSlider,
  SliderControl as UiSliderControl,
  SliderIndicator as UiSliderIndicator,
  SliderThumb as UiSliderThumb,
  SliderTrack as UiSliderTrack,
  SliderValue as UiSliderValue,
} from '@ui-sdk/react/slider'
import { cva } from 'class-variance-authority'
import { use, useState } from 'react'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import { FieldMemberContext, useFieldMember, useFieldRoot, useFormValue } from './form-values'

/**
 * The `Slider` cva table: a 4 px track with a range filled in ink (the accent
 * stays on data; only the focus ring takes it). The row is 24 px high for a fine pointer
 * and 44 px for a coarse one. No axes.
 *
 * @example
 * sliderVariants() // class string for a hand-built wrapper
 */
export const sliderVariants = cva(
  'flex h-6 w-full min-w-0 touch-none items-center select-none pointer-coarse:h-11 data-disabled:cursor-not-allowed data-disabled:opacity-50',
)

// The thumb is the hit area: 24 px, 44 px on a coarse pointer, and it takes the press; its range input
// is drawn by nothing and only holds focus. The drawn ring is its `::before` at 16 px, and takes the
// focus outline from the input. UI SDK positions the thumb, so the class list sets no `position`.
const THUMB =
  'block size-6 cursor-grab transition-colors before:absolute before:top-1/2 before:left-1/2 before:size-4 before:-translate-1/2 before:rounded-full before:border-2 before:border-primary before:bg-field before:shadow-raised before:transition-colors pointer-coarse:size-11 has-focus-visible:before:outline-2 has-focus-visible:before:outline-offset-2 has-focus-visible:before:outline-brand active:cursor-grabbing data-disabled:cursor-not-allowed'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const sliderParts = { slider: 'slider' } as const

type SliderValue = number | readonly number[]

type UiProps = ComponentProps<typeof UiSlider>

/** What the value callbacks report: UI SDK's details, `reason`, `thumb` and, on a change, `cancel()`. */
export type SliderChangeDetails = Parameters<NonNullable<UiProps['onValueChange']>>[1]
export type SliderCommitDetails = Parameters<NonNullable<UiProps['onValueCommit']>>[1]

/** A lone number stays a number and a range keeps the array type it was given, a tuple too. */
type Reported<Value extends SliderValue> = Value extends number ? number : Value

export type SliderProps<Value extends SliderValue = number> = Omit<
  UiProps,
  | 'className'
  | 'children'
  | 'render'
  | 'locale'
  | 'format'
  | 'orientation'
  | 'aria-label'
  | 'aria-labelledby'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'onValueCommit'
  | 'minStepsBetweenThumbs'
  | 'controller'
> & {
  value?: Value | undefined
  defaultValue?: Value | undefined
  onValueChange?: ((value: Reported<Value>, details: SliderChangeDetails) => void) | undefined
  onValueCommitted?: ((value: Reported<Value>, details: SliderCommitDetails) => void) | undefined
  /** The fewest steps two thumbs of a range stay apart. */
  minStepsBetweenValues?: number | undefined
  /** Layout only (`max-w-xs`, `mt-2`). Height belongs to the table. */
  className?: string
  /** Intl options for the value read out to assistive tech (`{ style: 'percent' }`). */
  format?: Intl.NumberFormatOptions
  /** Names every thumb unless `thumbLabels` names them one by one. */
  'aria-label'?: string
  'aria-labelledby'?: string
  /** One name per thumb of a range (`['Minimum price', 'Maximum price']`). */
  thumbLabels?: readonly string[]
  /**
   * The neutral value of a one-thumb slider (`0` on -100..100): the ink runs from it to the thumb,
   * to either side, and none is drawn at it. Default `min`. A range ignores it.
   */
  origin?: number | undefined
  /** Prints the current value at the end of the track, formatted with `format`; a range reads `a – b`. */
  showValue?: boolean
}

// UI SDK draws one thumb's range from 0 % and publishes its length as `--slider-indicator-size`, so
// the two edges are the origin and that length, whichever is lower first. Read in CSS, the ink also
// follows a value only the primitive knows, such as after a form reset.
function originStyle(
  origin: number,
  min: number,
  max: number,
): { insetInlineStart: string; width: string } {
  const at =
    max > min ? `${((Math.min(Math.max(origin, min), max) - min) / (max - min)) * 100}%` : '0%'
  const thumb = 'var(--slider-indicator-size)'
  return {
    insetInlineStart: `min(${at}, ${thumb})`,
    width: `calc(max(${at}, ${thumb}) - min(${at}, ${thumb}))`,
  }
}

/** A thumb is its place in the range. */
const thumbKey = (place: number): string => `thumb-${place}`

function setInvalid(input: HTMLInputElement | null | undefined, invalid: boolean): void {
  if (!input) return
  if (invalid) input.setAttribute('aria-invalid', 'true')
  else input.removeAttribute('aria-invalid')
}

/**
 * A slider with one thumb (`value` is a number) or two (`value` is `[low, high]`). The
 * value read out to assistive tech is formatted in the page locale (`useFormat`): `1,5` in `de-DE`.
 * `onValueChange` fires on every step while dragging, `onValueCommitted` once on release; use it
 * for a write that is expensive. Arrow keys step by `step`, Shift or Page keys by `largeStep`.
 * In a native form it submits under `name`, a range one entry per thumb.
 * On a scale with a neutral middle (exposure, contrast, balance), set `origin` to it.
 *
 * @useWhen a number or a low-high range is picked on a bounded scale and approximate is fine
 * @neverWhen the exact value matters (use NumberField) or the choices are a few named options (use Segmented or RadioGroup)
 * @instead NumberField, Segmented, RadioGroup
 * @example
 * <Slider value={volume} onValueChange={setVolume} aria-label="Volume" />
 * <Slider min={-100} max={100} origin={0} defaultValue={-40} aria-label="Contrast" />
 * <Slider defaultValue={[20, 80]} thumbLabels={['From', 'To']} onValueCommitted={save} />
 */
export function Slider<Value extends SliderValue = number>({
  className,
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  minStepsBetweenValues,
  format: formatOptions,
  thumbLabels,
  origin,
  showValue,
  name,
  disabled,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: SliderProps<Value>): ReactElement {
  const format = useFormat()
  const initial = (defaultValue ?? props.min ?? 0) as number | number[]
  const [inner, setInner] = useState(initial)
  const current = (value as number | number[] | undefined) ?? inner
  const range = Array.isArray(current)
  const { name: submitted, disabled: off } = useFieldRoot({ name, disabled })
  useFormValue(submitted, current, off)
  // A thumb is named by its own label, else by the caller's list of ids or the field's label.
  const count = Array.isArray(current) ? current.length : 1
  // UI SDK joins a range's row to the `Field`, so each of its thumbs takes the field's words here.
  const labelId = use(FieldMemberContext)?.labelId
  const member = useFieldMember()
  const thumbName = (index: number) => {
    const own = thumbLabels?.[index] ?? ariaLabel
    const words = range ? member : {}
    if (own !== undefined) return { ...words, 'aria-label': own }
    const by = ariaLabelledBy ?? (range ? labelId : undefined)
    return by === undefined ? words : { ...words, 'aria-labelledby': by }
  }
  return (
    <UiSlider
      {...props}
      data-name="slider"
      // One thumb submits under `name` itself. A range submits one entry per thumb, below.
      {...(!range && submitted !== undefined && { name: submitted })}
      disabled={off}
      value={current}
      // A controlled slider with no default keeps its value on a form reset.
      {...((defaultValue !== undefined || value === undefined) && { defaultValue: initial })}
      {...(minStepsBetweenValues !== undefined && {
        minStepsBetweenThumbs: minStepsBetweenValues,
      })}
      format={(next) => format.number(next, formatOptions)}
      onValueChange={(next, details) => {
        onValueChange?.(next as Reported<Value>, details)
        if (value === undefined && !details.canceled) setInner(next)
      }}
      {...(onValueCommitted && {
        onValueCommit: (next: number | number[], details: SliderCommitDetails) =>
          onValueCommitted(next as Reported<Value>, details),
      })}
      {...(ariaLabelledBy !== undefined && { 'aria-labelledby': ariaLabelledBy })}
      className={cn(sliderVariants(), className)}
    >
      <UiSliderControl className="flex h-full w-full min-w-0 cursor-pointer items-center in-data-disabled:cursor-not-allowed in-data-readonly:cursor-default">
        <UiSliderTrack className="h-1 w-full rounded-full bg-input">
          <UiSliderIndicator
            className="rounded-full bg-primary"
            // A `style` prop loses to the primitive's own, so the origin is laid over its props.
            {...(origin !== undefined &&
              !range && {
                render: (own: ComponentProps<'div'>) => (
                  <div
                    {...own}
                    style={{
                      ...own.style,
                      ...originStyle(origin, props.min ?? 0, props.max ?? 100),
                    }}
                  />
                ),
              })}
          />
          {Array.from({ length: count }, (_, index) => (
            <UiSliderThumb
              key={index}
              index={index}
              data-thumb=""
              // The thumb's input takes no `aria-invalid` from UI SDK.
              {...(range && {
                ref: (el: HTMLElement | null) =>
                  setInvalid(el?.querySelector('input'), 'aria-invalid' in member),
              })}
              className={THUMB}
              {...thumbName(index)}
            />
          ))}
        </UiSliderTrack>
      </UiSliderControl>
      {showValue === true && (
        <UiSliderValue className="shrink-0 pl-3 text-sm text-muted-foreground tabular-nums">
          {(Array.isArray(current) ? current : [current])
            .map((next) => format.number(next, formatOptions))
            .join(' – ')}
        </UiSliderValue>
      )}
      {Array.isArray(current) &&
        submitted !== undefined &&
        current.map((next, index) => (
          <input
            key={thumbKey(index)}
            type="hidden"
            name={submitted}
            form={props.form}
            value={next}
            disabled={off}
          />
        ))}
    </UiSlider>
  )
}
