import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef, ReactElement } from 'react'
import { Chevron } from '../core/chevron'
import { cn } from '../core/cn'
import { scopeClass, useControlScope } from '../core/control-scope'
import type { ListOption } from '../core/list/options'

// A module of its own, with no Base UI import: a bundler splits by module, so an app whose entry
// draws only the native control never loads `Select` and its overlay code with it.

/**
 * The `NativeSelect` cva table: the platform `<select>` drawn like `Input`, for a row-level choice
 * or the OS picker on a phone. It strips the platform chrome (`appearance-none`) and draws its own
 * chevron. A coarse pointer keeps the density's height and text size.
 *
 * @example
 * nativeSelectVariants({ size: 'sm' })
 */
export const nativeSelectVariants = cva(
  'relative block w-full min-w-0 [&_select]:w-full [&_select]:min-w-0 [&_select]:appearance-none [&_select]:rounded-ctrl [&_select]:border [&_select]:border-input [&_select]:bg-field [&_select]:text-foreground [&_select]:focus-ring [&_select]:transition-colors [&_select]:aria-invalid:border-bad [&_select]:disabled:opacity-50',
  {
    variants: {
      size: {
        md: '[&_select]:h-ctl [&_select]:pr-8 [&_select]:pl-3 [&_select]:text-sm',
        sm: '[&_select]:h-6 [&_select]:pr-6 [&_select]:pl-2 [&_select]:text-xs',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const nativeSelectParts = ['native-select'] as const

export type NativeSelectProps = Omit<ComponentPropsWithoutRef<'select'>, 'className' | 'size'> &
  VariantProps<typeof nativeSelectVariants> & {
    /** Layout only (`w-full`, `w-40`, `flex-1`). Height belongs to `size`. */
    className?: string
    /** The choices; omit it to write `<option>` children. */
    options?: readonly ListOption<string>[]
    /** Fires with the picked value, so a form field's value writer takes it. `onChange` still fires. */
    onValueChange?: (value: string) => void
  }

/**
 * The platform `<select>` with the design's box and chevron: appearance stripped, height from
 * `size`, focus ring, the field's text size on every pointer. Use it for a row-level choice or where the OS
 * picker is the better phone UI. Name it with a wrapping `<label>` or `aria-label`.
 *
 * @useWhen a row-level choice, or the OS picker beats a popup on a phone
 * @neverWhen options need their own layout (Select)
 * @instead Select, Combobox
 *
 * @example
 * <NativeSelect aria-label="Status" value={v} onChange={(e) => setV(e.target.value)} options={options} />
 */
export function NativeSelect({
  size,
  className,
  options,
  onValueChange,
  onChange,
  children,
  ...props
}: NativeSelectProps): ReactElement {
  const scope = useControlScope()
  return (
    <div
      data-slot="native-select"
      className={cn(
        nativeSelectVariants({ size: size ?? scope?.size }),
        scopeClass(scope),
        className,
      )}
    >
      <select
        {...props}
        onChange={(event) => {
          onChange?.(event)
          onValueChange?.(event.target.value)
        }}
      >
        {options === undefined
          ? children
          : options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled ?? false}>
                {o.label}
              </option>
            ))}
      </select>
      <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
        <Chevron />
      </span>
    </div>
  )
}
