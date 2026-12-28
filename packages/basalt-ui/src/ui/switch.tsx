import { Switch as UiSwitch, SwitchThumb as UiSwitchThumb } from '@ui-sdk/react/switch'
import { cva } from 'class-variance-authority'
import { useState } from 'react'
import type { ComponentProps, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useFieldBridgeRoot, useToggleBridge } from './field-bridge'

/**
 * The `Switch` cva table: a 36 x 20 px track with a thumb. It keeps that size on every pointer and
 * grows only its invisible `::after` hit area, to 24 px for a fine pointer and 44 px for a coarse
 * one. No axes.
 *
 * @example
 * switchVariants() // class string for a hand-built switch
 */
export const switchVariants = cva(
  'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-input p-px focus-ring transition-colors after:absolute after:top-1/2 after:left-1/2 after:h-6 after:w-full after:min-w-6 after:-translate-1/2 pointer-coarse:after:h-11 pointer-coarse:after:min-w-11 data-checked:bg-primary data-invalid:ring-1 data-invalid:ring-bad data-disabled:opacity-50',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const switchParts = { switch: 'switch' } as const

type UiProps = ComponentProps<typeof UiSwitch>

/** What `onCheckedChange` reports: UI SDK's details, `reason`, `cancel()` and `canceled`. */
export type SwitchChangeDetails = Parameters<NonNullable<UiProps['onCheckedChange']>>[1]

export type SwitchProps = Omit<
  UiProps,
  'className' | 'children' | 'checked' | 'defaultChecked' | 'onCheckedChange' | 'controller'
> & {
  /** Layout only (`mt-1`, `shrink-0`). Size belongs to the part. */
  className?: string
  checked?: boolean | undefined
  defaultChecked?: boolean | undefined
  onCheckedChange?: ((checked: boolean, details: SwitchChangeDetails) => void) | undefined
}

/**
 * An on/off switch; Space toggles it. Works with no provider and joins a `Field` when wrapped in
 * one. Name it with a wrapping `<label>` or `aria-label`.
 *
 * @useWhen a setting turns on or off and takes effect at once
 * @neverWhen the choice is submitted with a form (use Checkbox), or there are more than two states (use RadioGroup or Select)
 * @instead Checkbox, RadioGroup, Select
 * @example
 * <label className="flex items-center gap-2 text-sm">
 *   <Switch checked={on} onCheckedChange={setOn} />Notifications
 * </label>
 */
export function Switch({
  className,
  checked,
  defaultChecked,
  onCheckedChange,
  name,
  disabled,
  ...props
}: SwitchProps): ReactElement {
  const [inner, setInner] = useState(defaultChecked ?? false)
  const on = checked ?? inner
  const root = useFieldBridgeRoot({ name, disabled })
  const bridged = useToggleBridge(props, on, root)
  return (
    <UiSwitch
      {...props}
      {...bridged}
      data-name="switch"
      {...(root.name !== undefined && { name: root.name })}
      disabled={root.disabled}
      checked={on}
      {...((defaultChecked !== undefined || checked === undefined) && {
        defaultChecked: defaultChecked ?? false,
      })}
      onCheckedChange={(next, details) => {
        onCheckedChange?.(next, details)
        if (checked === undefined && !details.canceled) setInner(next)
      }}
      className={cn(switchVariants(), className)}
    >
      <UiSwitchThumb className="pointer-events-none block size-4 rounded-full bg-field shadow-raised transition-transform motion-reduce:transition-none data-checked:translate-x-4 forced-colors:border forced-colors:border-current forced-colors:data-checked:bg-[CanvasText]" />
    </UiSwitch>
  )
}
