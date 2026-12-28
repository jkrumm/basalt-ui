import {
  PasswordInput as UiPasswordInput,
  PasswordInputControl,
  PasswordInputToggle,
} from '@ui-sdk/react/password-input'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { scopeClass, useControlScope } from '../core/control-scope'
import { base as baseMessages } from '../core/messages/base'
import { useMessages } from '../core/messages/use-messages'
import { buttonVariants } from './button'
import { inputVariants } from './input'
import type { InputProps } from './input'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const passwordInputParts = { 'password-input': 'password-input' } as const

export type PasswordInputProps = Omit<InputProps, 'type' | 'start' | 'end'>

function EyeGlyph({ open }: { open: boolean }): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
      <path
        d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2" stroke="currentColor" />
      {!open && <path d="M2.5 13.5l11-11" stroke="currentColor" strokeLinecap="round" />}
    </svg>
  )
}

/**
 * A password field with a reveal button at its end. The button shows the text and flips its own
 * name ("Show password", "Hide password") and `aria-pressed`; it acts on this field only. Name the
 * field's `autoComplete`: `current-password` to sign in, `new-password` to set one.
 *
 * @useWhen a password to sign in with or to set
 * @neverWhen a secret the user copies rather than types (use Input readOnly with a CopyButton at its end)
 * @instead Input, OneTimeCode
 * @example
 * <PasswordInput autoComplete="current-password" aria-label="Password" />
 */
export function PasswordInput({
  size,
  className,
  mono,
  value,
  defaultValue,
  onValueChange,
  name,
  form,
  disabled,
  readOnly,
  required,
  autoComplete,
  ...props
}: PasswordInputProps): ReactElement {
  const t = useMessages(baseMessages)
  const scope = useControlScope()
  const [shown, setShown] = useState(false)
  return (
    <UiPasswordInput
      data-input-group=""
      data-name="password-input"
      visible={shown}
      onVisibleChange={(next) => setShown(next)}
      className={cn(
        // a press around the field focuses it
        'relative w-full min-w-0 cursor-text data-disabled:cursor-not-allowed',
        scopeClass(scope),
        className,
      )}
      {...(value !== undefined && { value: String(value) })}
      {...(defaultValue !== undefined && { defaultValue: String(defaultValue) })}
      {...(onValueChange !== undefined && { onValueChange })}
      {...(name !== undefined && { name })}
      {...(form !== undefined && { form })}
      {...(disabled !== undefined && { disabled })}
      {...(readOnly !== undefined && { readOnly })}
      {...(required !== undefined && { required })}
      {...(autoComplete !== undefined && { autoComplete })}
    >
      <PasswordInputControl
        {...props}
        className={cn(
          inputVariants({ size: size ?? scope?.size }),
          mono === true && 'font-mono',
          'pe-8',
        )}
      />
      <span className="absolute inset-y-0 end-0 flex items-center pe-2.5 text-muted-foreground">
        <PasswordInputToggle
          data-disabled={disabled === true ? '' : undefined}
          aria-label={shown ? t('base.password.hide') : t('base.password.show')}
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' }),
            '-me-1.5 text-muted-foreground',
          )}
        >
          <EyeGlyph open={shown} />
        </PasswordInputToggle>
      </span>
    </UiPasswordInput>
  )
}
