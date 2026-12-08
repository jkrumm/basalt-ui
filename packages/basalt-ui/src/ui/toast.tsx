import { Toast as BaseToast } from '@base-ui/react/toast'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { dialogs } from '../core/messages/dialogs'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { buttonVariants } from './button'

/**
 * The `ToastViewport` cva table: the fixed stack in the bottom-right corner (full width on a
 * phone), lifted above the shell's section bar by `--basalt-phone-bar-h` (0 without one), portalled
 * and above every popup (`z-toast`; popups are `z-overlay`). No axes.
 *
 * @example
 * toastViewportVariants()
 */
export const toastViewportVariants = cva(
  'fixed right-4 bottom-[calc(--spacing(4)+var(--basalt-phone-bar-h,0px))] z-toast h-0 w-[calc(100%-2rem)] max-w-sm outline-none',
)

/**
 * The `Toast` cva table: a card on the popup surface that leads with a `tone` dot, as `Status`
 * does. A toast without a tone is `neutral` and has no dot.
 *
 * @example
 * toastVariants({ tone: 'bad' })
 */
// The toasts stack by transform on a zero-height viewport: Base UI's --toast-offset-y is the sum of the
// heights above, --toast-index the gap count. A transform is not layout, so adding or replacing a toast
// records no layout shift; a list in flow would move the viewport and every toast in it.
export const toastVariants = cva(
  'absolute inset-x-0 bottom-0 flex items-start gap-3 rounded-card bg-popover p-3 [transform:translateY(calc(var(--toast-offset-y)*-1_-_var(--toast-index)*var(--spacing)*2))] before:mt-1.5 before:size-2 before:shrink-0 before:rounded-full text-foreground shadow-overlay transition-[opacity,translate] duration-fast ease-enter data-ending-style:ease-exit data-starting-style:translate-y-2 data-starting-style:opacity-0 data-ending-style:translate-y-2 data-ending-style:opacity-0 motion-reduce:transition-none',
  {
    variants: {
      tone: {
        neutral: 'before:hidden',
        good: 'before:bg-good',
        warn: 'before:bg-warn',
        bad: 'before:bg-bad',
        info: 'before:bg-info',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const toastParts = [
  'toast-viewport',
  'toast',
  'toast-title',
  'toast-description',
  'toast-close',
] as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`mt-2`). Display belongs to the part. */
  className?: string
}

export type ToastViewportProps = Layout<BaseToast.Viewport.Props>
export type ToastProps = Layout<BaseToast.Root.Props> & VariantProps<typeof toastVariants>
export type ToastTitleProps = Layout<BaseToast.Title.Props>
export type ToastDescriptionProps = Layout<BaseToast.Description.Props>
export type ToastCloseProps = Layout<BaseToast.Close.Props>

/**
 * The live region that holds the toasts, portalled to the page edge above every popup. Named by
 * the `toast.viewport` message. It reads a Base UI toast manager, so it renders inside a Base UI
 * `Toast.Provider`; the app-level `ToastHost` that owns the provider and feeds the queue lands with
 * `notify`.
 *
 * @example
 * <ToastViewport>{toasts.map((toast) => <Toast key={toast.id} toast={toast}>...</Toast>)}</ToastViewport>
 */
export function ToastViewport({ className, ...props }: ToastViewportProps): ReactElement {
  const t = useMessages(dialogs, common)
  return (
    <BaseToast.Portal>
      <BaseToast.Viewport
        aria-label={t('toast.viewport')}
        {...props}
        data-slot="toast-viewport"
        className={cn(toastViewportVariants(), className)}
      />
    </BaseToast.Portal>
  )
}

/**
 * One toast: the surface with its `tone` dot. Pass the queue's toast object as `toast`.
 *
 * @useWhen a result needs a short, passing note the user can ignore (toast vs inline vs inbox)
 * @neverWhen the message must be read to continue (use `Dialog`) or belongs next to a field (use inline `FieldError`)
 * @instead Dialog, Field
 *
 * @example
 * <Toast toast={toast} tone="good"><ToastTitle /><ToastClose /></Toast>
 */
export function Toast({ tone, className, ...props }: ToastProps): ReactElement {
  // Base UI hides an urgent toast that is not focused (`aria-hidden`), because the viewport already
  // mirrors it into a `role=alert`, but leaves it focusable: axe's serious `aria-hidden-focus`. It
  // stays exposed here, and `aria-live="off"` keeps the polite viewport from announcing it twice.
  const urgent =
    props.toast.priority === 'high'
      ? ({ 'aria-hidden': undefined, 'aria-live': 'off' } as const)
      : undefined
  return (
    <BaseToast.Root
      {...urgent}
      {...props}
      data-slot="toast"
      className={cn(toastVariants({ tone }), className)}
    />
  )
}

/**
 * The toast's headline; it renders the toast's own title when given no children.
 *
 * @example
 * <ToastTitle />
 */
export function ToastTitle({ className, ...props }: ToastTitleProps): ReactElement {
  return (
    <BaseToast.Title
      {...props}
      data-slot="toast-title"
      className={cn('min-w-0 flex-1 text-sm font-medium', className)}
    />
  )
}

/**
 * The toast's detail line; it renders the toast's own description when given no children.
 *
 * @example
 * <ToastDescription />
 */
export function ToastDescription({ className, ...props }: ToastDescriptionProps): ReactElement {
  return (
    <BaseToast.Description
      {...props}
      data-slot="toast-description"
      className={cn('text-sm text-muted-foreground', className)}
    />
  )
}

/**
 * Dismisses the toast. With no children it is the corner glyph, named by the `common.dismiss`
 * message.
 *
 * @example
 * <ToastClose />
 */
export function ToastClose({ className, children, ...props }: ToastCloseProps): ReactElement {
  const t = useMessages(dialogs, common)
  // Base UI sets `aria-hidden` on the close button of a stack that is not hovered or focused. This
  // stack always shows the button and it stays focusable, so it is never hidden.
  if (children !== undefined) {
    return (
      <BaseToast.Close
        aria-hidden={undefined}
        {...props}
        data-slot="toast-close"
        className={cn('focus-ring', className)}
      >
        {children}
      </BaseToast.Close>
    )
  }
  return (
    <BaseToast.Close
      aria-label={t('common.dismiss')}
      aria-hidden={undefined}
      {...props}
      data-slot="toast-close"
      className={cn(buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' }), className)}
    >
      <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
        <path
          d="M4 4l8 8M12 4l-8 8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </BaseToast.Close>
  )
}
