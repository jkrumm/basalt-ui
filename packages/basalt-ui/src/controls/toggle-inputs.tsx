/**
 * The two light inputs, segmented and switch: one home for how a kind renderer and `toggleSlot`
 * draw them.
 */
import type { ReactElement } from 'react'
import { Segmented } from '../ui/segmented'
import { Switch } from '../ui/switch'
import { withHint } from './option-text'
import type { Option } from './option-text'
import type { ControlSize } from './contract'

export function SegmentedPick({
  label,
  options,
  value,
  onChange,
  size,
  className,
}: {
  label: string
  options: readonly Option[]
  value: string
  onChange(next: string): void
  size: ControlSize
  className: string
}): ReactElement {
  return withHint(
    <Segmented
      aria-label={label}
      size={size}
      className={className}
      options={options}
      value={value}
      onValueChange={onChange}
    />,
    label,
    options,
  )
}

export function SwitchInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange(next: boolean): void
}): ReactElement {
  return <Switch aria-label={label} checked={value} onCheckedChange={onChange} />
}
