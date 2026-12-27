import { Input as BaseInput } from '@base-ui/react/input'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { ControlScopeProvider, scopeClass, useControlScope } from '../core/control-scope'
import type { IconComponent } from '../core/ports'

/**
 * The `Input` cva table. A phone keeps the density's height and text size; the iOS focus
 * zoom is stopped in the head (`themeScript()`), never by a larger field. A touch tablet (`touch-tablet`)
 * draws a field 44 px tall: a text field owns no overlay, so its box is its hit target. A read-only field keeps its value readable: the inset surface, no border,
 * no editable affordance; it never takes the disabled opacity.
 * `heading` is a record title edited where it stands: the page title's type and no border at rest,
 * with the border on hover and the ring on focus.
 *
 * @example
 * inputVariants({ size: 'sm' })
 */
export const inputVariants = cva(
  'w-full min-w-0 rounded-ctrl border text-foreground placeholder:text-faint focus-ring transition-colors [&[readonly]]:cursor-default [&[readonly]]:bg-transparent aria-invalid:border-bad data-disabled:opacity-50',
  {
    variants: {
      size: {
        md: 'h-ctl touch-tablet:h-11 px-3 text-sm border-input bg-field [&[readonly]]:border-border',
        sm: 'h-6 touch-tablet:h-11 px-2 text-xs border-input bg-field [&[readonly]]:border-border',
        heading:
          'h-9 touch-tablet:h-11 px-2 font-head text-lg font-semibold tracking-tight word-head border-transparent bg-transparent hover:border-border [&[readonly]]:hover:border-transparent',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const inputParts = ['input'] as const

/** Pads the input by the end slot's own width, so the value stops before the slot. */
function followEndWidth(slot: HTMLSpanElement | null): (() => void) | undefined {
  const input = slot?.parentElement?.querySelector('input')
  if (!slot || !input || typeof ResizeObserver === 'undefined') return undefined
  const write = (): void => {
    // A hidden field measures 0: keep the class's padding until the slot has a box.
    if (slot.offsetWidth > 0) input.style.paddingInlineEnd = `${slot.offsetWidth}px`
  }
  write()
  const observer = new ResizeObserver(write)
  observer.observe(slot)
  return () => {
    observer.disconnect()
    input.style.paddingInlineEnd = ''
  }
}

export type InputProps = Omit<BaseInput.Props, 'className' | 'size'> &
  VariantProps<typeof inputVariants> & {
    /** Layout only (`w-full`, `max-w-xs`, `flex-1`). Height belongs to `size`. With `start` or `end` it sits on the wrapper. */
    className?: string
    /** Draw the value in the mono face: ids, hashes, paths, code. */
    mono?: boolean
    /** A non-interactive leading icon, drawn inside the field. */
    start?: IconComponent
    /**
     * A trailing unit (`ms`) or one small button, drawn inside the field. A button here acts on this
     * field only (reveal, clear, copy); one that reaches further sits beside it in a `ControlGroup`.
     */
    end?: ReactNode
  }

/**
 * A text input on Base UI. Works with no provider and joins a Base UI `Field` when wrapped in one.
 * `start` and `end` put an icon or a unit inside the field; without either prop the DOM is the bare
 * input.
 *
 * @useWhen one line of free text, a number as text, a search or an email
 * @neverWhen several lines (use Textarea), a number with steppers (use NumberField), or a choice from known values (use Select or Combobox)
 * @instead NumberField, Select, Textarea
 * @example
 * <Input value={q} onValueChange={setQ} placeholder="Search" start={SearchIcon} />
 * <Input size="sm" aria-label="Quantity" inputMode="numeric" end="pcs" />
 * <Input mono aria-label="Commit" />
 * <Input size="heading" aria-label="Title" value={title} onValueChange={setTitle} />
 */
export function Input(all: InputProps): ReactElement {
  const { size, className, mono, start: Start, end, ...props } = all
  const face = mono === true && 'font-mono'
  // The key, not the value: a unit or a button that appears while typing keeps the field mounted.
  const grouped = 'start' in all || 'end' in all
  const scope = useControlScope()
  const table = inputVariants({ size: size ?? scope?.size })
  // The unit takes the value's own size, so a field reads as one line of type.
  const unitSize = (size ?? scope?.size) === 'sm' ? 'text-xs' : 'text-sm'
  if (!grouped) {
    return (
      <BaseInput
        {...props}
        data-slot="input"
        className={cn(table, face, scopeClass(scope), className)}
      />
    )
  }
  return (
    <div
      data-input-group=""
      className={cn('relative w-full min-w-0', scopeClass(scope), className)}
    >
      <BaseInput
        {...props}
        data-slot="input"
        className={cn(
          table,
          face,
          Start !== undefined && 'ps-8',
          end !== undefined && 'pe-8 text-ellipsis focus:text-clip',
        )}
      />
      {Start !== undefined && (
        <span className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-2.5 text-muted-foreground">
          <Start className="size-icon" aria-hidden="true" />
        </span>
      )}
      {end !== undefined && (
        <span
          ref={followEndWidth}
          className={cn(
            'absolute inset-y-0 end-0 flex items-center gap-1 ps-1.5 pe-2.5 text-muted-foreground',
            unitSize,
          )}
        >
          {/* A button in the field belongs to the field, never to a group around it. */}
          <ControlScopeProvider value={null}>{end}</ControlScopeProvider>
        </span>
      )}
    </div>
  )
}
