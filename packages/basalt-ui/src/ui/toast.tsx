import {
  Toast as SdkToast,
  ToastClose as SdkToastClose,
  ToastDescription as SdkToastDescription,
  ToastRegion as SdkToastRegion,
  ToastTitle as SdkToastTitle,
} from '@ui-sdk/react/toast'
import type { ToastData } from '@ui-sdk/react/toast'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { dialogs } from '../core/messages/dialogs'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { buttonVariants } from './button'

/**
 * The `ToastViewport` cva table: the fixed stack in the bottom-right corner (full width on a
 * phone), lifted above the shell's section bar by `--basalt-phone-bar-h` (0 without one). It sits
 * in the top layer, over every popup and dialog (`z-toast` orders it where there is no top layer).
 * `position` `bottom-center` centres it, and clears `--basalt-toast-foot`, the height `ToastHost` measures
 * for a composer at the foot.
 *
 * @example
 * toastViewportVariants({ position: 'bottom-center' })
 */
export const toastViewportVariants = cva(
  'fixed z-toast h-0 w-[calc(100%-2rem)] max-w-sm outline-none',
  {
    variants: {
      position: {
        'bottom-right': 'right-4 bottom-[calc(--spacing(4)+var(--basalt-phone-bar-h,0px))]',
        'bottom-center':
          'inset-x-0 mx-auto bottom-[max(calc(--spacing(4)+var(--basalt-phone-bar-h,0px)),calc(var(--basalt-toast-foot,0px)+--spacing(3)))]',
      },
    },
    defaultVariants: { position: 'bottom-right' },
  },
)

/**
 * The `Toast` cva table: a card on the popup surface that leads with a `tone` dot, as `Status`
 * does. A toast without a tone is `neutral` and has no dot.
 *
 * @example
 * toastVariants({ tone: 'bad' })
 */
// The toasts stack by transform on a zero-height region: UI SDK's --toast-offset is the sum of the
// heights in front, --toast-index the gap count, and --toast-swipe-x/y follow a swipe. A transform is
// not layout, so adding or replacing a toast records no layout shift; a list in flow would move the
// region and every toast in it.
export const toastVariants = cva(
  'absolute inset-x-0 bottom-0 flex items-start gap-3 rounded-card bg-popover p-3 [transform:translate(var(--toast-swipe-x,0px),calc(var(--toast-offset,0px)*-1_-_var(--toast-index,0)*var(--spacing)*2_+_var(--toast-swipe-y,0px)))] before:mt-1.5 before:size-2 before:shrink-0 before:rounded-full text-foreground shadow-overlay transition-[opacity,translate] duration-fast ease-enter data-ending-style:ease-exit data-swiping:transition-none data-starting-style:translate-y-2 data-starting-style:opacity-0 data-ending-style:translate-y-2 data-ending-style:opacity-0 motion-reduce:transition-none',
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

/** Each part by its `data-name`, to the `data-slot` UI SDK gives it. Read by the generator. */
export const toastParts = {
  'toast-viewport': 'toast-region',
  toast: 'toast',
  'toast-title': 'toast-title',
  'toast-description': 'toast-description',
  'toast-close': 'toast-close',
} as const

type Layout<P> = Omit<P, 'className'> & {
  /** Layout only (`mt-2`). Display belongs to the part. */
  className?: string
}

export type ToastViewportProps = Layout<ComponentProps<typeof SdkToastRegion>> &
  VariantProps<typeof toastViewportVariants>
export type ToastProps = Layout<ComponentProps<typeof SdkToast>> &
  VariantProps<typeof toastVariants> & {
    /** The toast the viewport's render function hands over. The viewport provides it already. */
    toast?: ToastData<ReactNode>
  }
export type ToastTitleProps = Layout<ComponentProps<typeof SdkToastTitle>>
export type ToastDescriptionProps = Layout<ComponentProps<typeof SdkToastDescription>>
export type ToastCloseProps = Layout<ComponentProps<typeof SdkToastClose>>

/**
 * The stack of toasts of one toaster (`createToaster()` from UI SDK), in the top layer and usable
 * while a modal dialog is open. Named by the `toast.viewport` message; `children` renders each
 * toast. The app-level `ToastHost` owns the toaster that `notify` feeds.
 *
 * @example
 * <ToastViewport toaster={toaster}>{(toast) => <Toast toast={toast}><ToastTitle /></Toast>}</ToastViewport>
 */
export function ToastViewport({ position, className, ...props }: ToastViewportProps): ReactElement {
  const t = useMessages(dialogs, common)
  return (
    <SdkToastRegion
      aria-label={t('toast.viewport')}
      // A modal's aria-hidden pass leaves a live region alone, and the toasts must stay reachable.
      // UI SDK announces them itself, so this one speaks no additions (`aria-relevant`).
      aria-live="polite"
      aria-relevant="removals"
      {...props}
      data-name="toast-viewport"
      // `??`: cva reads an explicit `null` as no class at all, not as the default.
      className={cn(toastViewportVariants({ position: position ?? 'bottom-right' }), className)}
    />
  )
}

/**
 * One toast: the surface with its `tone` dot, inside a `ToastViewport`'s render function.
 *
 * @useWhen a result needs a short, passing note the user can ignore (toast vs inline vs inbox)
 * @neverWhen the message must be read to continue (use `Dialog`) or belongs next to a field (use inline `FieldError`)
 * @instead Dialog, Field
 *
 * @example
 * <Toast toast={toast} tone="good"><ToastTitle /><ToastClose /></Toast>
 */
export function Toast({ tone, toast: _toast, className, ...props }: ToastProps): ReactElement {
  return (
    <SdkToast {...props} data-name="toast" className={cn(toastVariants({ tone }), className)} />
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
    <SdkToastTitle
      {...props}
      data-name="toast-title"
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
    <SdkToastDescription
      {...props}
      data-name="toast-description"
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
  if (children !== undefined) {
    return (
      <SdkToastClose {...props} data-name="toast-close" className={cn('focus-ring', className)}>
        {children}
      </SdkToastClose>
    )
  }
  return (
    <SdkToastClose
      aria-label={t('common.dismiss')}
      {...props}
      data-name="toast-close"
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
    </SdkToastClose>
  )
}
