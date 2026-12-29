/**
 * The header actions a head draws: a button or link, a toggle, a check menu. Apart from
 * `frame-head`, so a `CardBand` with no actions loads none of them.
 */
import { useId } from 'react'
import type { ReactElement } from 'react'
import type { Action } from './action'
import { actionEnabled, actionReason } from './action'
import { useActionRun } from './action-run-context'
import { cn } from './cn'
import { readLabel } from './label'
import { AppLink } from './link'
import type { HeadAction, HeadButton, HeadChecks, HeadToggle } from './phase'
import type { IconComponent } from './ports'
import { useLocale } from './use-locale'

const TOOL =
  'relative inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-ctrl border-0 text-xs font-medium whitespace-nowrap no-underline focus-ring forced-colors:border forced-colors:border-current after:absolute after:inset-0 pointer-coarse:after:-inset-2 disabled:pointer-events-none disabled:opacity-50'
const WHY =
  'pointer-events-none invisible absolute end-0 top-full z-3 mt-1 w-max max-w-56 rounded-ctrl border border-border bg-popover px-2 py-1 text-xs font-normal whitespace-normal text-foreground shadow-raised peer-hover:visible peer-focus-visible:visible'
const SECONDARY = 'bg-secondary text-foreground shadow-raised hover:bg-accent'
const PRIMARY = 'bg-primary text-primary-foreground hover:bg-primary/90'
const PRESSED = 'aria-pressed:bg-selected aria-pressed:text-foreground aria-pressed:shadow-none'

/** A tool's box: a square for an icon alone, a padded pill with a label (icon-only below `regular`). */
const toolBox = (iconOnly: boolean, hasIcon: boolean): string =>
  iconOnly ? 'size-7 p-0' : hasIcon ? 'px-2.5 @max-regular:size-7 @max-regular:px-0' : 'px-2.5'

function ToolContent({
  icon: Icon,
  label,
  iconOnly,
}: {
  icon: IconComponent | undefined
  label: string
  iconOnly: boolean
}): ReactElement {
  return (
    <>
      {Icon !== undefined && <Icon className="size-icon shrink-0" aria-hidden="true" />}
      {!iconOnly && (
        <span className={cn(Icon !== undefined && '@max-regular:sr-only')}>{label}</span>
      )}
    </>
  )
}

function ButtonTool({ action }: { action: HeadButton }): ReactElement {
  const run = useActionRun()
  const iconOnly = action.display === 'icon' && action.icon !== undefined
  const live = actionEnabled(action as Action, undefined)
  const className = cn(
    TOOL,
    action.primary === true ? PRIMARY : SECONDARY,
    toolBox(iconOnly, action.icon !== undefined),
    action.destructive === true && 'text-bad',
  )
  const text = readLabel(action.label, useLocale())
  const content = <ToolContent icon={action.icon} label={text} iconOnly={iconOnly} />
  const label = iconOnly ? text : undefined
  const reason = actionReason(action as Action, undefined)
  const whyId = useId()
  // A link that is not live is the disabled button: an anchor would still follow.
  if (action.href !== undefined && live)
    return (
      <AppLink
        data-slot="card-action"
        href={action.href}
        {...(label !== undefined && { 'aria-label': label })}
        className={className}
      >
        {content}
      </AppLink>
    )
  const button = (
    <button
      type="button"
      data-slot="card-action"
      aria-label={label}
      title={reason === undefined ? label : undefined}
      aria-busy={action.loading?.() === true || undefined}
      {...(reason === undefined
        ? { disabled: !live }
        : { 'aria-disabled': true, 'aria-describedby': whyId })}
      className={cn(className, reason !== undefined && 'peer aria-disabled:opacity-50')}
      onClick={() => {
        if (reason === undefined) run(action as Action, undefined)
      }}
    >
      {content}
    </button>
  )
  if (reason === undefined) return button
  // A reason keeps the button in the tab order, its tip shown on hover and on focus. Drawn by style
  // alone: a card head carries no tooltip code.
  return (
    <span className="relative inline-flex">
      {button}
      <span id={whyId} role="tooltip" className={WHY}>
        {reason}
      </span>
    </span>
  )
}

function ToggleTool({ action }: { action: HeadToggle }): ReactElement {
  const [pressed, set] = action.handle.useValue()
  const iconOnly = action.icon !== undefined
  return (
    <button
      type="button"
      data-slot="card-action"
      data-kind="toggle"
      aria-pressed={pressed}
      aria-label={iconOnly ? action.label : undefined}
      title={iconOnly ? action.label : undefined}
      className={cn(TOOL, SECONDARY, PRESSED, toolBox(iconOnly, iconOnly))}
      onClick={() => set(!pressed)}
    >
      <ToolContent icon={action.icon} label={action.label} iconOnly={iconOnly} />
    </button>
  )
}

const identOf = (id: string): string => id.replace(/[^\w-]/g, '')

function CheckRow({ label, handle }: HeadChecks['items'][number]): ReactElement {
  const [checked, set] = handle.useValue()
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      className="flex h-8 w-full items-center gap-2 rounded-ctrl border-0 bg-transparent px-2 text-left text-sm text-foreground hover:bg-accent focus-ring pointer-coarse:min-h-11"
      onClick={() => set(!checked)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex size-4 shrink-0 items-center justify-center rounded-chip border border-border',
          checked && 'border-transparent bg-primary text-primary-foreground',
        )}
      >
        {checked && (
          <svg viewBox="0 0 16 16" className="size-3" fill="none" aria-hidden="true">
            <path
              d="M3.5 8.5 6.5 11.5 12.5 4.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  )
}

function ChecksTool({ action }: { action: HeadChecks }): ReactElement {
  const id = useId()
  const anchor = `--card-checks-${identOf(id)}`
  return (
    <>
      <button
        type="button"
        data-slot="card-action"
        data-kind="checks"
        aria-haspopup="menu"
        popoverTarget={id}
        style={{ anchorName: anchor }}
        className={cn(TOOL, SECONDARY, toolBox(false, action.icon !== undefined))}
      >
        <ToolContent icon={action.icon} label={action.label} iconOnly={false} />
        <svg
          viewBox="0 0 16 16"
          className="size-3 shrink-0 @max-regular:hidden"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="m4.5 6.5 3.5 3.5 3.5-3.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div
        id={id}
        popover="auto"
        role="menu"
        aria-label={action.label}
        style={{ positionAnchor: anchor }}
        className="m-0 min-w-44 rounded-inset border-0 bg-popover p-1 text-foreground shadow-overlay supports-[position-area:bottom]:m-2 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-block]"
      >
        {action.items.map((item) => (
          <CheckRow key={item.handle.key} label={item.label} handle={item.handle} />
        ))}
      </div>
    </>
  )
}

/** One header action: a button or link, a toggle, or a check menu. */
export function HeadTool({ action }: { action: HeadAction }): ReactElement {
  if (action.kind === 'toggle') return <ToggleTool action={action} />
  if (action.kind === 'checks') return <ChecksTool action={action} />
  return <ButtonTool action={action} />
}
