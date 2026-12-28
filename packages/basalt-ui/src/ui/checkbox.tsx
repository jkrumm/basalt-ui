import { Checkbox as UiCheckbox, CheckboxGroup as UiCheckboxGroup } from '@ui-sdk/react/checkbox'
import { cva } from 'class-variance-authority'
import { createContext, useContext, useId, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { drawCheckbox } from './checkbox-box'
import { ChoiceCard } from './choice-card'
import {
  useBridged,
  useFieldBridge,
  useFieldBridgeRoot,
  useFieldMember,
  useToggleBridge,
} from './field-bridge'
import type { ChoiceOption, ChoiceOrientation, ChoiceVariant } from './radio-group'

/**
 * The `CheckboxGroup` cva table. `list` stacks the options with one gap, wide enough on a coarse
 * pointer that no two 44 px hit areas overlap; `card` stacks choice cards; `tile` lays them in a
 * wrapping grid for options with a preview. `orientation: 'horizontal'` puts cards and tiles in one
 * row of equal columns in a `@wide` box, and in two or three columns below it. Display belongs
 * to the table, so a caller never re-lays the group out.
 *
 * @example
 * checkboxGroupVariants({ variant: 'card' }) // class string for a hand-built wrapper
 */
export const checkboxGroupVariants = cva('', {
  variants: {
    variant: {
      list: 'flex flex-col gap-2 pointer-coarse:gap-7',
      card: '',
      tile: '',
    },
    orientation: { vertical: '', horizontal: '' },
  },
  compoundVariants: [
    { variant: 'card', orientation: 'vertical', className: 'flex flex-col gap-2' },
    {
      variant: 'tile',
      orientation: 'vertical',
      className:
        'grid grid-cols-1 gap-2 @narrow:grid-cols-2 @regular:grid-cols-3 @wide:grid-cols-4',
    },
    {
      variant: ['card', 'tile'],
      orientation: 'horizontal',
      className:
        'grid grid-cols-1 gap-2 @narrow:grid-cols-2 @regular:grid-cols-3 @wide:grid-flow-col @wide:auto-cols-fr @wide:grid-cols-none',
    },
  ],
  defaultVariants: { variant: 'list', orientation: 'vertical' },
})

/**
 * The `Checkbox` cva table: a 16 px box with a check (or a dash when indeterminate). The root is a
 * `<button type="button">`. It stays 16 px on every pointer and grows only its invisible `::after`
 * hit area, to 24 px for a fine pointer and 44 px for a coarse one. A read-only box keeps its state
 * on the inset surface with a muted check, no border and no hover; it never takes the disabled
 * opacity. No axes.
 *
 * @example
 * checkboxVariants() // class string for a hand-built checkbox
 */
export const checkboxVariants = cva(
  'group relative inline-flex size-4 shrink-0 items-center justify-center rounded-chip border border-input bg-field text-primary-foreground focus-ring transition-colors after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2 pointer-coarse:after:size-11 data-checked:border-primary data-checked:bg-primary data-indeterminate:border-primary data-indeterminate:bg-primary data-invalid:border-bad data-readonly:cursor-default data-readonly:border-border data-readonly:bg-transparent data-readonly:text-muted-foreground data-readonly:data-checked:border-border data-readonly:data-checked:bg-transparent data-readonly:data-checked:text-muted-foreground data-readonly:data-indeterminate:border-border data-readonly:data-indeterminate:bg-transparent data-readonly:data-indeterminate:text-muted-foreground data-disabled:opacity-50',
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const checkboxParts = { 'checkbox-group': 'checkbox-group', checkbox: 'checkbox' } as const

type Layout = {
  /** Layout only (`w-full`, `max-w-sm`, `mt-2`). Display belongs to the part. */
  className?: string
}

type UiGroupProps = ComponentProps<typeof UiCheckboxGroup>
type UiProps = ComponentProps<typeof UiCheckbox>

/** What `onValueChange` reports: UI SDK's details, `reason`, `cancel()` and `canceled`. */
export type CheckboxGroupChangeDetails = Parameters<NonNullable<UiGroupProps['onValueChange']>>[1]
/** What `onCheckedChange` reports: the same shape, with the checkbox's reasons. */
export type CheckboxChangeDetails = Parameters<NonNullable<UiProps['onCheckedChange']>>[1]

export type CheckboxGroupProps = Omit<
  UiGroupProps,
  'className' | 'value' | 'defaultValue' | 'onValueChange' | 'controller'
> &
  Layout & {
    /** The `value`s of the checked options. */
    value?: string[] | undefined
    defaultValue?: string[] | undefined
    onValueChange?: ((value: string[], details: CheckboxGroupChangeDetails) => void) | undefined
    /** The choices, each a row with its label and description. When given, it replaces `children`. */
    options?: readonly ChoiceOption[]
    /** `list` (default) is plain rows; `card` and `tile` draw each option as a `ChoiceCard`. Needs `options`. */
    variant?: ChoiceVariant
    /** `horizontal` lays cards and tiles in one row of equal columns, two or three below `@wide`. No effect on `list`. */
    orientation?: ChoiceOrientation
  }

export type CheckboxProps = Omit<
  UiProps,
  'className' | 'children' | 'checked' | 'defaultChecked' | 'onCheckedChange' | 'controller'
> &
  Layout & {
    checked?: boolean | undefined
    defaultChecked?: boolean | undefined
    /**
     * Shows a dash and `aria-checked="mixed"`; for a box that stands for a partly checked set. Inside
     * a `CheckboxGroup` the group holds every box's state, so this and `checked` are ignored there: a
     * select-all is a box with `parent`, and `allValues` on the group.
     */
    indeterminate?: boolean | undefined
    onCheckedChange?: ((checked: boolean, details: CheckboxChangeDetails) => void) | undefined
  }

/** The part's name on the box `drawCheckbox` draws. */
const ROOT_MARK = { 'data-name': 'checkbox' } as const

/** Whether the checkbox is a member of a `CheckboxGroup`, which then owns its value and field. */
const InGroup = createContext(false)

const sameList = (a: unknown, b: unknown): boolean =>
  Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i])

const groupInput = (group: HTMLElement): HTMLInputElement | null =>
  group.querySelector<HTMLInputElement>(':scope > input')

/**
 * A group of checkboxes: the value is the list of checked options' `value`s. Works with
 * no provider and joins a `Field` when wrapped in one. Name each checkbox with a wrapping
 * `<label>`, or give `options` and each row is labelled and described for you. `variant="card"` or
 * `"tile"` draws the options as selectable cards, and `orientation="horizontal"` puts them side by
 * side.
 *
 * @example
 * <CheckboxGroup value={tags} onValueChange={setTags} aria-label="Tags"
 *   options={[{ value: 'ops', label: 'Ops', description: 'Pages the on-call' }]} />
 * <CheckboxGroup value={tags} onValueChange={setTags} aria-label="Tags">
 *   <label className="flex items-center gap-2 text-sm"><Checkbox value="ops" />Ops</label>
 *   <label className="flex items-center gap-2 text-sm"><Checkbox value="dev" />Dev</label>
 * </CheckboxGroup>
 */
export function CheckboxGroup({
  className,
  variant = 'list',
  orientation = 'vertical',
  options,
  children,
  value,
  defaultValue,
  onValueChange,
  name,
  disabled,
  ...props
}: CheckboxGroupProps): ReactElement {
  const [inner, setInner] = useState<string[]>(defaultValue ?? [])
  const checked = value ?? inner
  const root = useFieldBridgeRoot({ name, disabled })
  const bridge = useFieldBridge({
    input: groupInput,
    id: props.id,
    value: checked,
    formValue: checked,
    serialized: checked.join(','),
    name: root.name,
    disabled: root.disabled,
    isEqual: sameList,
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': props['aria-describedby'],
  })
  const bridged = useBridged(bridge, props)
  // A tile grid and a horizontal row key their columns on the width their box is given, so they
  // sit in a size container. That box takes `className`, so a caller's width is the one measured.
  const contained = variant === 'tile' || (variant === 'card' && orientation === 'horizontal')
  const group = (
    <InGroup value>
      <UiCheckboxGroup
        {...props}
        {...bridged}
        data-name="checkbox-group"
        {...(root.name !== undefined && { name: root.name })}
        disabled={root.disabled}
        value={checked}
        // Only a default the caller gave or an uncontrolled group's own: a controlled group with
        // none keeps its value on a form reset.
        {...((defaultValue !== undefined || value === undefined) && {
          defaultValue: defaultValue ?? [],
        })}
        onValueChange={(next, details) => {
          onValueChange?.(next, details)
          if (value === undefined && !details.canceled) setInner(next)
        }}
        data-variant={variant}
        className={cn(checkboxGroupVariants({ variant, orientation }), !contained && className)}
      >
        {options === undefined
          ? (children as ReactNode)
          : options.map((option) => (
              <CheckboxOption key={String(option.value)} option={option} variant={variant} />
            ))}
      </UiCheckboxGroup>
    </InGroup>
  )
  return contained ? <div className={cn('@container min-w-0', className)}>{group}</div> : group
}

/**
 * One checkbox, alone or inside a `CheckboxGroup`. Space toggles it; `indeterminate` shows a dash.
 * Its root is a `<button role="checkbox">`, so find it by role `checkbox`, never `button`. The check is
 * drawn by the part; children are not accepted.
 *
 * @useWhen a yes or no the user sets, or several independent choices in a `CheckboxGroup`
 * @neverWhen a setting that applies at once (use Switch), or exactly one of several (use RadioGroup)
 * @instead Switch, RadioGroup
 * @example
 * <label className="flex items-center gap-2 text-sm">
 *   <Checkbox checked={agreed} onCheckedChange={setAgreed} />I agree
 * </label>
 */
export function Checkbox(props: CheckboxProps): ReactElement {
  return useContext(InGroup) ? <MemberCheckbox {...props} /> : <LoneCheckbox {...props} />
}

/** A checkbox of a group: the group holds its value, the field its state. */
function MemberCheckbox({
  indeterminate: _indeterminate,
  checked: _checked,
  defaultChecked: _defaultChecked,
  onCheckedChange,
  'aria-describedby': describedBy,
  ...props
}: CheckboxProps): ReactElement {
  const member = useFieldMember(props.disabled === true, describedBy)
  return drawCheckbox({
    ...props,
    ...member,
    className: cn(checkboxVariants(), props.className),
    ...ROOT_MARK,
    // A member named only by `name` is that entry of the group's list.
    ...(props.value === undefined &&
      props.name !== undefined &&
      props.parent !== true && { value: props.name }),
    ...(onCheckedChange && {
      onCheckedChange: (next, details) => onCheckedChange(next === true, details),
    }),
  })
}

function LoneCheckbox({
  checked,
  defaultChecked,
  indeterminate,
  onCheckedChange,
  name,
  disabled,
  ...props
}: CheckboxProps): ReactElement {
  const [inner, setInner] = useState(defaultChecked ?? false)
  const on = checked ?? inner
  const root = useFieldBridgeRoot({ name, disabled })
  const bridged = useToggleBridge(props, on, root)
  return drawCheckbox({
    ...props,
    ...bridged,
    className: cn(checkboxVariants(), props.className),
    ...ROOT_MARK,
    ...(root.name !== undefined && { name: root.name }),
    disabled: root.disabled,
    checked: indeterminate === true ? 'indeterminate' : on,
    ...((defaultChecked !== undefined || checked === undefined) && {
      defaultChecked: defaultChecked ?? false,
    }),
    onCheckedChange: (next, details) => {
      onCheckedChange?.(next === true, details)
      if (checked === undefined && !details.canceled) setInner(next === true)
    },
  })
}

/**
 * One `options` row: the checkbox on the first text line, then the label and the description. The
 * label names the checkbox; the description describes it. The row is a `<label>`.
 */
function CheckboxOption({
  option,
  variant,
}: {
  option: ChoiceOption
  variant: ChoiceVariant
}): ReactElement {
  const labelId = useId()
  const descriptionId = useId()
  const hasDescription = option.description !== undefined
  if (variant !== 'list') {
    return (
      <ChoiceCard
        control={<Checkbox value={option.value} disabled={option.disabled ?? false} />}
        label={option.label}
        {...(option.description !== undefined && { description: option.description })}
        {...(option.trailing !== undefined && { trailing: option.trailing })}
        {...(option.preview !== undefined && { preview: option.preview })}
      />
    )
  }
  return (
    <label className="flex items-start gap-2">
      <Checkbox
        value={option.value}
        disabled={option.disabled ?? false}
        className="mt-0.5"
        aria-labelledby={labelId}
        aria-describedby={hasDescription ? descriptionId : undefined}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={labelId} className="text-sm text-foreground">
          {option.label}
        </span>
        {hasDescription && (
          <span id={descriptionId} className="text-xs text-muted-foreground">
            {option.description}
          </span>
        )}
      </span>
    </label>
  )
}
