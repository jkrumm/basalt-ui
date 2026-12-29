/**
 * The one frame head: the header row of `StatCard`, `ChartCard`, `DataPanel` and the hand-built card
 * (`CardBand`). It is Base-UI-free (`cn`, `Badge`, native popovers), so `./charts` draws it too.
 *
 * Its content is typed data: the title, a badge beside it, a subtitle of facts joined by the separator
 * dot, the icon tile and the definition glyph; up to three actions; up to two controls; the menu.
 *
 * The fold: from the regular class up it is one row (icon, title block, controls, actions, menu).
 * Narrower, the icon, the title block, the actions and the menu keep the first row; a head with
 * controls moves them and the actions to a second row, rendered once so a bound control is never a
 * CSS twin of itself. A labelled action with an icon draws the icon alone there, its label its
 * accessible name.
 */
import { useEffect, useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Badge } from '../ui/badge'
import type { Action } from './action'
import { actionEnabled, actionReason } from './action'
import { useActionRun } from './action-run-context'
import { readLabel } from './label'
import { useLocale } from './use-locale'
import { CardMenu } from './card-menu'
import { cn } from './cn'
import { InfoGlyph, InfoText } from './info-hint'
import { KeptNote } from './kept-note'
import { AppLink } from './link'
import type {
  FrameBadge,
  FrameFacts,
  FrameHead,
  HeadAction,
  HeadButton,
  HeadChecks,
  HeadToggle,
  Kept,
} from './phase'
import type { ControlsSlot, IconComponent } from './ports'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'

/** The neutral tile behind a frame's icon: the head's and `IconTile`'s one class string. */
export const ICON_TILE =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-ctrl bg-selected text-muted-foreground'

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

/** The facts of a line, dropping blanks, so a conditional fact leaves no stray dot. */
export const factsOf = (facts: FrameFacts): string[] =>
  (typeof facts === 'string' ? [facts] : [...facts]).filter((fact) => fact.trim() !== '')

/**
 * A line of facts joined by the separator dot. The dot is drawn, not read: a screen reader hears the
 * facts as a list.
 *
 * @example
 * <Facts facts={['18 SLOs', '5 exhausted', '1 paging']} />
 */
export function Facts({
  facts,
  mono = false,
}: {
  facts: FrameFacts
  mono?: boolean
}): ReactElement | null {
  const shown = factsOf(facts)
  if (shown.length === 0) return null
  return (
    <span
      data-slot="facts"
      className={cn('flex min-w-0 items-center gap-1.5', mono && 'font-mono tabular-nums')}
    >
      {shown.map((fact, i) => (
        <span
          key={i}
          className={cn('flex min-w-0 items-center gap-1.5', i === 0 ? 'shrink' : 'shrink-[2]')}
        >
          {i > 0 && (
            <span
              aria-hidden="true"
              className="size-1 shrink-0 rounded-full bg-current opacity-60"
            />
          )}
          <span className="truncate">{fact}</span>
        </span>
      ))}
    </span>
  )
}

/** The badge beside a title: a `Badge` with its tone, dot or icon. */
export function BadgeChip({ badge }: { badge: FrameBadge }): ReactElement {
  return (
    <Badge
      tone={badge.tone ?? 'neutral'}
      {...(badge.icon !== undefined && { icon: badge.icon })}
      {...(badge.dot === true && { dot: true })}
      className="min-w-0 shrink"
    >
      {badge.label}
    </Badge>
  )
}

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

/** Dev only: a head with a second toggle, a second check menu or a second primary is told once. */
const warnedHeads = new Set<string>()

/** Dev only, once per head title: a head holds at most one toggle, one check menu and one primary. */
function useActionAssertions(title: string | undefined, actions: readonly HeadAction[]): void {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || warnedHeads.has(title ?? '')) return
    const count = (test: (a: HeadAction) => boolean): number => actions.filter(test).length
    const toggles = count((a) => a.kind === 'toggle')
    const checks = count((a) => a.kind === 'checks')
    const primaries = count((a) => a.kind !== 'toggle' && a.kind !== 'checks' && a.primary === true)
    if (toggles > 1 || checks > 1 || primaries > 1) {
      warnedHeads.add(title ?? '')
      console.warn(
        `The head of "${title ?? ''}" has ${toggles} toggles, ${checks} check menus and ${primaries} primary actions; a head holds at most one of each.`,
      )
    }
  })
}

/** One header action: a button or link, a toggle, or a check menu. */
export function HeadTool({ action }: { action: HeadAction }): ReactElement {
  if (action.kind === 'toggle') return <ToggleTool action={action} />
  if (action.kind === 'checks') return <ChecksTool action={action} />
  return <ButtonTool action={action} />
}

const TITLE = 'm-0 min-w-0 text-md font-semibold tracking-tight text-foreground'
const TITLE_ONE_LINE = 'truncate'
const TITLE_WRAPPED = 'leading-5 [overflow-wrap:anywhere]'

/** The title: a heading of the given level, `h3` without one. */
function Title({
  level,
  wrap,
  children,
}: {
  level: FrameHead['headingLevel']
  wrap: boolean
  children: ReactNode
}): ReactElement {
  const className = cn(TITLE, wrap ? TITLE_WRAPPED : TITLE_ONE_LINE)
  if (level === 2) return <h2 className={className}>{children}</h2>
  if (level === 4) return <h4 className={className}>{children}</h4>
  return <h3 className={className}>{children}</h3>
}

export type FrameHeadBandProps = Omit<FrameHead, 'title'> & {
  /** `undefined` only in a Suspense fallback: the title is a bar. */
  title: string | undefined
  actions?: readonly (HeadAction | undefined)[] | undefined
  controls?: ControlsSlot | undefined
  menu?: readonly Action[] | undefined
  contextMenu?: boolean | undefined
  /** The standard items a right click lists under `menu`. */
  standard?: ((card: HTMLElement) => readonly Action[]) | undefined
  /** The title wraps onto further lines instead of ending in an ellipsis: a card whose title is a sentence. */
  wrap?: boolean | undefined
  /** The data-slot prefix of the controls and menu boxes (`chart`, `data-panel`, `stat`, `card`). */
  slot: string
  /** The frame's own tools after the actions (a chart card's expand). */
  tools?: ReactNode
  /** Stale data's age and cause, at the end of the title row. */
  kept?: Kept | undefined
  /** Raises the head's controls over a stretched target (`StatCard` with `href`). */
  raised?: boolean
}

/**
 * The head every frame draws. See the module comment for the fold.
 *
 * @example
 * <FrameHeadBand slot="card" title="Floor price" badge={{ label: 'Alert 2.30 ETH', icon: Bell }} subtitle={['Lumen Keys', '8,888 items']} />
 */
export function FrameHeadBand({
  title,
  subtitle,
  icon: Icon,
  info,
  headingLevel,
  badge,
  actions: given = [],
  controls,
  menu,
  contextMenu,
  standard,
  slot,
  tools,
  kept,
  raised = false,
  wrap = false,
}: FrameHeadBandProps): ReactElement {
  const t = useMessages(common)
  const actions = given.filter((action): action is HeadAction => action !== undefined)
  useActionAssertions(title, actions)
  const hasTools = controls !== undefined
  const z = raised ? 'z-2' : 'z-1'
  return (
    <div
      data-slot="card-band"
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-(--basalt-card-edge) pt-3 pb-2"
    >
      {Icon !== undefined && (
        <span aria-hidden="true" data-slot="icon-tile" className={ICON_TILE}>
          <Icon className="size-icon" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div
          className={cn('flex min-w-0 gap-1.5', wrap ? 'min-h-5 items-start' : 'h-5 items-center')}
        >
          {title === undefined ? (
            <div aria-hidden="true" className={cn(BAR, 'h-4 w-32')} />
          ) : (
            <Title level={headingLevel} wrap={wrap}>
              {title}
            </Title>
          )}
          {title !== undefined && info !== undefined && info.length > 0 && (
            <InfoGlyph title={title} className={cn(z, '-my-0.5 -ml-1')}>
              <InfoText info={info} />
            </InfoGlyph>
          )}
          {/* An empty label is the slot a frame keeps while it has no word: it draws no pill. */}
          {badge !== undefined && badge.label !== '' && <BadgeChip badge={badge} />}
          {kept !== undefined && <KeptNote kept={kept} className={z} />}
        </div>
        {subtitle !== undefined && (
          <p data-slot="card-subtitle" className="m-0 flex min-w-0 text-xs text-muted-foreground">
            <Facts facts={subtitle} />
          </p>
        )}
      </div>
      {hasTools && <span aria-hidden="true" className="order-1 h-0 basis-full @regular:hidden" />}
      {controls !== undefined && (
        <div
          data-slot={`${slot}-controls`}
          className={cn(
            'relative order-1 flex min-w-0 flex-wrap items-center gap-2 @regular:order-none @regular:shrink-0',
            z,
          )}
        >
          {controls.render()}
        </div>
      )}
      {(actions.length > 0 || tools !== undefined) && (
        <div
          data-slot={`${slot}-actions`}
          className={cn(
            'relative flex shrink-0 items-center gap-1.5',
            // With controls the actions take the second row beside them below `regular`; without, they keep the first.
            hasTools && 'order-1 @max-regular:ml-auto @regular:order-none',
            z,
          )}
        >
          {actions.map((action) => (
            <HeadTool key={action.id} action={action} />
          ))}
          {tools}
        </div>
      )}
      {menu !== undefined && title !== undefined && (
        <div
          // The menu trigger itself is `stat-menu`; a StatCard head names no wrapper over it.
          data-slot={slot === 'stat' ? undefined : `${slot}-menu`}
          className={cn('relative flex shrink-0 items-center', z)}
        >
          <CardMenu
            menu={menu}
            label={t('common.actionsFor', title)}
            contextMenu={contextMenu !== false}
            standard={standard}
          />
        </div>
      )}
    </div>
  )
}
