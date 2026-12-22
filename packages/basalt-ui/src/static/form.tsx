import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import type { Slot } from './types'

export type SiteFormProps = {
  /** Where the browser sends the form: a URL on your site or a form service. */
  action: string
  /** Default `post`. */
  method?: 'post' | 'get'
  children: Slot
  className?: string
}

export type SiteFieldProps = {
  /** The visible label. */
  label: string
  /** The submitted name; also the id the label points at. */
  name: string
  /** Default `text`. `textarea` renders a multi-line field. */
  type?: 'text' | 'email' | 'url' | 'tel' | 'search' | 'number' | 'textarea'
  /** The autofill token (`email`, `name`, `off`): every field names one. */
  autoComplete: string
  required?: boolean
  /** A hint under the field, linked to it for a screen reader. */
  description?: string
  /**
   * An error the page already knows (a server answer, island state): shown under the control, which
   * is marked invalid and described by it. Wins over `invalidMessage`.
   */
  error?: string
  /**
   * Shown under the control while the browser marks it `:user-invalid` (after the reader leaves it
   * or presses submit). No script: the browser decides, you give the words.
   */
  invalidMessage?: string
  placeholder?: string
  /** The on-screen keyboard (`numeric`, `email`) for a field whose `type` is not enough. */
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url' | 'search'
  /** The longest value the browser accepts, in characters. A `number` field ignores it. */
  maxLength?: number
  /** The shortest value the browser accepts before the form submits. A `number` field ignores it. */
  minLength?: number
  /** Rows of a `textarea`. Default 4. */
  rows?: number
  className?: string
}

/** The same look as `Input` and `Button`, restated because `basalt-ui/ui` pulls in Base UI and this subpath needs react alone. */
const CONTROL =
  'w-full min-w-0 rounded-ctrl border border-input bg-field px-3 text-sm text-foreground placeholder:text-faint focus-ring transition-colors user-invalid:border-bad'

/**
 * A native form: it posts to `action` with no client JavaScript. The browser validates `required` and
 * `type`, and `:user-invalid` marks a field after the reader leaves it, never on the first key.
 *
 * @useWhen a content page collects a few fields and a server or form service takes the post
 * @neverWhen the form needs a live error summary, async checks or a multi-step flow (use `Form` from `basalt-ui/form` in an app)
 * @instead useAppForm
 *
 * @example
 * <SiteForm action="/subscribe">
 *   <SiteField label="Email" name="email" type="email" autoComplete="email" required />
 *   <SiteSubmit>Subscribe</SiteSubmit>
 * </SiteForm>
 */
export function SiteForm({
  action,
  method = 'post',
  children,
  className,
}: SiteFormProps): ReactElement {
  return (
    <form
      data-slot="form"
      action={action}
      method={method}
      className={cn('flex flex-col gap-4 in-[.basalt-prose]:mt-(--basalt-rhythm-2)', className)}
    >
      {children}
    </form>
  )
}

/**
 * A label, a native input or textarea, an optional hint and an optional error line. The hint sits
 * above the control's autofill popover, the error below the control; both are read with the field.
 *
 * @useWhen a `SiteForm` needs one labelled text, email, number or multi-line field
 * @neverWhen the choice is a select, a date or a file (write the native element in the form, or use `basalt-ui/form` in an app)
 * @instead SiteForm, useAppForm
 *
 * @example
 * <SiteField label="Message" name="message" type="textarea" autoComplete="off" required />
 *
 * @example
 * <SiteField label="Email" name="email" type="email" autoComplete="email" required invalidMessage="Enter your email address." />
 */
export function SiteField({
  label,
  name,
  type = 'text',
  autoComplete,
  required,
  description,
  error,
  invalidMessage,
  placeholder,
  inputMode,
  maxLength,
  minLength,
  rows = 4,
  className,
}: SiteFieldProps): ReactElement {
  const id = `field-${name}`
  const hint = description === undefined ? undefined : `${id}-hint`
  // An empty string is no message: `errors.email ?? ''` must not mark a valid field.
  const problem = error || undefined
  const message = problem ?? (invalidMessage || undefined)
  const messageId = message === undefined ? undefined : `${id}-error`
  const shared = {
    id,
    name,
    required,
    autoComplete,
    placeholder,
    inputMode,
    maxLength,
    minLength,
    'aria-describedby': [hint, messageId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': problem === undefined ? undefined : true,
  }
  const look = cn(CONTROL, message !== undefined && 'peer', problem !== undefined && 'border-bad')
  const control =
    type === 'textarea' ? (
      <textarea {...shared} rows={rows} className={cn(look, 'py-2')} />
    ) : (
      <input {...shared} type={type} className={cn(look, 'h-ctl')} />
    )
  return (
    <div data-slot="field" className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {description !== undefined && (
        <p id={hint} className="m-0 text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {message === undefined ? (
        control
      ) : (
        <div className="flex flex-col">
          {control}
          {/* The described element stays rendered and its child is hidden: a hidden element named by
              aria-describedby is still read out, a hidden child of a rendered one is not. */}
          <div
            id={messageId}
            className={problem === undefined ? 'peer-user-invalid:*:block *:hidden' : undefined}
          >
            <p data-slot="field-error" className="m-0 mt-1.5 text-xs text-bad">
              {message}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

/** The two looks of `SiteSubmit`: the same names and colors as `buttonVariants`, restated for the same reason as `CONTROL`. */
const SUBMIT_LOOK = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary/90',
  secondary: 'bg-secondary text-foreground shadow-raised hover:bg-accent',
} as const

/**
 * The submit button. `primary` (the default) is the one call to action of a page; `secondary` sits
 * beside it when the page has a second form to offer, without a second primary.
 *
 * @useWhen a `SiteForm` needs its one submit button
 * @neverWhen the button does not submit (use `Button` from `basalt-ui/ui/button` in an island)
 * @instead Button
 *
 * @example
 * <SiteSubmit>Send</SiteSubmit>
 *
 * @example
 * <SiteSubmit variant="secondary">Join</SiteSubmit>
 */
export function SiteSubmit({
  children,
  className,
  variant = 'primary',
}: {
  children: Slot
  className?: string
  /** Default `primary`. `secondary` is the look of `Button` variant `secondary`. */
  variant?: 'primary' | 'secondary'
}): ReactElement {
  return (
    <button
      type="submit"
      data-slot="button"
      className={cn(
        'inline-flex h-ctl shrink-0 items-center justify-center gap-1.5 self-start rounded-ctrl px-3 text-sm font-medium whitespace-nowrap select-none focus-ring transition-colors',
        SUBMIT_LOOK[variant],
        className,
      )}
    >
      {children}
    </button>
  )
}
