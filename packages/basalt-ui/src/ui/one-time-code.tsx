import { OTPInput, OTPInputGroup, OTPInputSlot } from '@ui-sdk/react/otp-input'
import { cva } from 'class-variance-authority'
import { useCallback } from 'react'
import type { FocusEvent, ReactElement } from 'react'
import { cn } from '../core/cn'

/**
 * The `OneTimeCode` cva table: the row of boxes, one gap apart. No axes; display belongs to the
 * table, so a caller never re-lays the row out.
 *
 * @example
 * oneTimeCodeVariants() // class string for a hand-built row
 */
export const oneTimeCodeVariants = cva('flex items-center gap-2')

/**
 * The box table: 40 by 44 px, one character centred at 16 px. The one input lies over the row, so the
 * boxes only draw it: the box typing goes to is outlined, an invalid code turns every box red and a
 * disabled one fades.
 */
const oneTimeCodeSlotVariants = cva(
  'flex h-11 w-10 pointer-coarse:w-11 items-center justify-center rounded-ctrl border border-input bg-field text-base text-foreground tabular-nums transition-colors data-active:outline-2 data-active:outline-offset-2 data-active:outline-brand group-has-aria-invalid/code:border-bad data-disabled:opacity-50 group-has-[input[readonly]]/code:border-border group-has-[input[readonly]]/code:bg-transparent',
)

/** The blink a box draws while typing goes to it and it is empty. */
const CARET =
  'data-fake-caret:after:h-5 data-fake-caret:after:w-px data-fake-caret:after:animate-pulse data-fake-caret:after:bg-foreground'

/** Every `data-slot` this module renders, from the part's name to UI SDK's slot. */
export const oneTimeCodeParts = { 'one-time-code': 'otp-input' } as const

/** What each `validationType` accepts, in UI SDK's words. */
const PATTERN = {
  numeric: 'digits',
  alpha: 'letters',
  alphanumeric: 'alphanumeric',
  none: /./,
} as const

export type OneTimeCodeProps = {
  /** The number of boxes. Default 6. */
  length?: number
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Fires once the last box is filled, also when a complete code is pasted. */
  onComplete?: (value: string) => void
  /** `numeric` (default, opens the digit keypad), `alpha`, `alphanumeric` or `none`. */
  validationType?: 'numeric' | 'alpha' | 'alphanumeric' | 'none'
  /** Hides the characters like a password. */
  mask?: boolean
  name?: string
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  /** Focuses the input on mount. */
  autoFocus?: boolean
  /** The error state of the whole code: every box turns red and `aria-invalid`. */
  'aria-invalid'?: boolean
  /** Names the input; a surrounding `Field`'s label does too. */
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  /** Fires once when focus leaves the whole code: the validate-on-blur hook. */
  onBlur?: () => void
  /** Layout only (`justify-center`). */
  className?: string
}

/**
 * A verification code in one box per character, on UI SDK's OTP input: one native input lies over
 * the boxes, with `autocomplete="one-time-code"`, so the platform suggestion (an SMS code, a
 * password manager) and a paste fill them all at once, and the digit keypad opens on touch. Screen
 * readers hear one input. Typing moves on, Backspace moves back, the arrows move between boxes.
 * `aria-invalid` is the error state of the whole code. Works with no provider and joins a `Field`
 * when wrapped in one.
 *
 * @useWhen a short code the user receives and types: a sign-in or verification code, a PIN
 * @neverWhen the secret is long or free-form (use PasswordInput) or the digits are a quantity (use NumberField)
 * @instead Input, PasswordInput
 * @example
 * <OneTimeCode aria-label="Verification code" value={code} onValueChange={setCode}
 *   onComplete={verify} aria-invalid={wrong} />
 */
export function OneTimeCode({
  length = 6,
  value,
  defaultValue,
  onValueChange,
  onComplete,
  validationType = 'numeric',
  mask = false,
  'aria-invalid': invalid = false,
  onBlur,
  className,
  ...props
}: OneTimeCodeProps): ReactElement {
  const onFocusOut = (event: FocusEvent<HTMLDivElement>): void => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
      return
    onBlur?.()
  }
  // UI SDK has no masked input, and dots in the boxes leave the one input read aloud in the clear.
  // React writes `type="text"` back on every update of the input, so the mask watches it.
  const masked = useCallback(
    (el: HTMLDivElement | null) => {
      const input = el?.querySelector<HTMLInputElement>('input:not([type="hidden"])')
      if (!input || !mask) return
      const hide = (): void => {
        if (input.type !== 'password') input.type = 'password'
      }
      hide()
      const observer = new MutationObserver(hide)
      observer.observe(input, { attributeFilter: ['type'] })
      return () => {
        observer.disconnect()
        input.type = 'text'
      }
    },
    [mask],
  )
  return (
    <OTPInput
      {...props}
      ref={masked}
      data-name="one-time-code"
      {...(value !== undefined && { value })}
      {...(defaultValue !== undefined && { defaultValue })}
      maxLength={length}
      pattern={PATTERN[validationType]}
      {...(invalid && { 'aria-invalid': true })}
      className={cn('group/code', oneTimeCodeVariants(), className)}
      onValueChange={(next) => onValueChange?.(next)}
      onValueCommit={(next) => onComplete?.(next)}
      onBlur={onFocusOut}
    >
      <OTPInputGroup className={oneTimeCodeVariants()}>
        {Array.from({ length }, (_, index) => (
          <OTPInputSlot key={index} index={index} className={cn(oneTimeCodeSlotVariants(), CARET)}>
            {(slot) => (mask && slot.char !== null ? '•' : slot.char)}
          </OTPInputSlot>
        ))}
      </OTPInputGroup>
    </OTPInput>
  )
}
