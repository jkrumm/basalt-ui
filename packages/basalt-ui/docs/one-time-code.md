---
name: OneTimeCode
use when: 'a short code the user receives and types: a sign-in or verification code, a PIN'
never when: 'the secret is long or free-form (use PasswordInput) or the digits are a quantity (use NumberField)'
instead: [Input, PasswordInput]
subpath: basalt-ui/ui/one-time-code
peers: []
slots: [otp-input]
---

# OneTimeCode

A verification code in one box per character, on UI SDK's OTP input: one native input lies over
the boxes, with `autocomplete="one-time-code"`, so the platform suggestion (an SMS code, a
password manager) and a paste fill them all at once, and the digit keypad opens on touch. Screen
readers hear one input. Typing moves on, Backspace moves back, the arrows move between boxes.
`aria-invalid` is the error state of the whole code. Works with no provider and joins a `Field`
when wrapped in one.

## Props

### `OneTimeCode`

```ts
OneTimeCode({ length, value, defaultValue, onValueChange, onComplete, validationType, mask, "aria-invalid": invalid, onBlur, className, ...props }: OneTimeCodeProps): ReactElement
  length?: number  // The number of boxes
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  onComplete?: (value: string) => void  // Fires once the last box is filled, also when a complete code is pasted
  validationType?: "none" | "numeric" | "alpha" | "alphanumeric"  // `numeric` (default, opens the digit keypad), `alpha`, `alphanumeric` or `none`
  mask?: boolean  // Hides the characters like a password
  name?: string
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  autoFocus?: boolean  // Focuses the input on mount
  aria-invalid?: boolean
  aria-label?: string
  aria-labelledby?: string
  aria-describedby?: string
  onBlur?: () => void  // Fires once when focus leaves the whole code: the validate-on-blur hook
  className?: string  // Layout only (`justify-center`)
```

## `oneTimeCodeVariants`

Part `one-time-code`.

No variant axes.

## Slots

- `otp-input`, `data-name="one-time-code"`
