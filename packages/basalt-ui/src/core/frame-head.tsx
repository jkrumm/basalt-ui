/**
 * The one frame head: the header row of `StatCard`, `ChartCard`, `DataPanel` and the hand-built card
 * (`CardBand`). It is Base-UI-free (`cn`, `Badge`, native popovers), so `./charts`
 * draws it too. `CardBand` draws it with the glyph, the menu and the actions in a chunk of their own
 * (`CardHeadBand`).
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
import { useEffect } from 'react'
import type { ComponentType, ReactElement, ReactNode } from 'react'
import { Badge } from '../ui/badge'
import type { Action } from './action'
import { cn } from './cn'
import { lazyPart } from './use-chunk'
import { HeadInfo, HeadMenu, HeadTool } from './head-parts'
import type { HeadInfoProps, HeadMenuProps } from './head-parts'
import { AppLink } from './link'
import { KeptNote } from './kept-note'
import type { FrameBadge, FrameFacts, FrameHead, HeadAction, Kept } from './phase'
import type { ControlsSlot, LinkHref } from './ports'

export { HeadTool }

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

/** Dev only: a head with a second toggle, a second check menu or a second primary is told once. */
const warnedHeads = new Set<string>()

/** Dev only, once per head title: a head holds at most one toggle, one check menu and one primary. */
function ActionCheck({
  title,
  actions,
}: {
  title: string | undefined
  actions: readonly HeadAction[]
}): null {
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
  return null
}

const TITLE = 'm-0 min-w-0 text-md font-semibold tracking-tight text-foreground'
const TITLE_ONE_LINE = 'truncate'
const TITLE_WRAPPED = 'leading-5 [overflow-wrap:anywhere]'
/** A linked title truncates on the link, not the heading, so its coarse-pointer padding is not clipped; the negative margin keeps the row's height. */
const TITLE_LINK =
  'block min-w-0 rounded-ctrl focus-ring hover:underline pointer-coarse:-my-3 pointer-coarse:py-3'

/** The title: a heading of the given level, `h3` without one; with `href` the words are a link. */
function Title({
  level,
  wrap,
  href,
  children,
}: {
  level: FrameHead['headingLevel']
  wrap: boolean
  href?: LinkHref | undefined
  children: ReactNode
}): ReactElement {
  const fit = wrap ? TITLE_WRAPPED : TITLE_ONE_LINE
  const className = cn(TITLE, href === undefined && fit)
  const content =
    href === undefined ? (
      children
    ) : (
      <AppLink href={href} className={cn(TITLE_LINK, fit)}>
        {children}
      </AppLink>
    )
  if (level === 2) return <h2 className={className}>{content}</h2>
  if (level === 4) return <h4 className={className}>{content}</h4>
  return <h3 className={className}>{content}</h3>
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
  /** The title is a link to this target; the words stay the title. */
  titleHref?: LinkHref | undefined
  /** The data-slot prefix of the controls and menu boxes (`chart`, `data-panel`, `stat`, `card`). */
  slot: string
  /** The frame's own tools after the actions (a chart card's expand). */
  tools?: ReactNode
  /** Stale data's age and cause, at the end of the title row. */
  kept?: Kept | undefined
  /** Raises the head's controls over a stretched target (`StatCard` with `href`). */
  raised?: boolean
}

type HeadParts = {
  Info: ComponentType<HeadInfoProps>
  Menu: ComponentType<HeadMenuProps>
  Tool: ComponentType<{ action: HeadAction }>
  /** Absent on a card head, which holds no kept data. */
  Kept?: ComponentType<{ kept: Kept; className: string }>
}

/** A part of `head-deferred`, its own box held while the chunk loads, so the head keeps its size. */
function deferred<N extends keyof typeof import('./head-deferred')>(
  name: N,
  box: string,
): (typeof import('./head-deferred'))[N] {
  return lazyPart(
    async () => (await import('./head-deferred'))[name] as ComponentType<object>,
    <span aria-hidden="true" className={box} />,
  ) as (typeof import('./head-deferred'))[N]
}

const DEFERRED: HeadParts = {
  Info: /* @__PURE__ */ deferred('HeadInfo', '-my-0.5 -ml-1 size-6 shrink-0'),
  Menu: /* @__PURE__ */ deferred('HeadMenu', 'size-7 shrink-0'),
  Tool: /* @__PURE__ */ deferred('HeadTool', 'size-7 shrink-0'),
}

/**
 * The head every frame draws. See the module comment for the fold.
 *
 * @example
 * <FrameHeadBand slot="card" title="Floor price" badge={{ label: 'Alert 2.30 ETH', icon: Bell }} subtitle={['Lumen Keys', '8,888 items']} />
 */
export function FrameHeadBand(props: FrameHeadBandProps): ReactElement {
  const { kept, raised } = props
  return (
    <Head
      {...props}
      parts={{ Info: HeadInfo, Menu: HeadMenu, Tool: HeadTool }}
      note={kept !== undefined && <KeptNote kept={kept} className={raised ? 'z-2' : 'z-1'} />}
    />
  )
}

/** `CardBand`'s head: the same, with the glyph, menu and actions loaded once a card passes them. */
export function CardHeadBand(props: FrameHeadBandProps): ReactElement {
  return <Head {...props} parts={DEFERRED} />
}

function Head({
  parts,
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
  note,
  raised = false,
  wrap = false,
  titleHref,
}: FrameHeadBandProps & { parts: HeadParts; note?: ReactNode }): ReactElement {
  const actions = given.filter((action): action is HeadAction => action !== undefined)
  const hasTools = controls !== undefined
  const z = raised ? 'z-2' : 'z-1'
  return (
    <div
      data-slot="card-band"
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-(--basalt-card-edge) pt-3 pb-2"
    >
      {/* The test drops it, hook and all, from a production build. */}
      {process.env.NODE_ENV !== 'production' && <ActionCheck title={title} actions={actions} />}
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
            <Title level={headingLevel} wrap={wrap} href={titleHref}>
              {title}
            </Title>
          )}
          {title !== undefined && info !== undefined && info.length > 0 && (
            <parts.Info title={title} info={info} className={cn(z, '-my-0.5 -ml-1')} />
          )}
          {/* An empty label is the slot a frame keeps while it has no word: it draws no pill. */}
          {badge !== undefined && badge.label !== '' && <BadgeChip badge={badge} />}
          {note}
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
            <parts.Tool key={action.id} action={action} />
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
          <parts.Menu
            title={title}
            menu={menu}
            contextMenu={contextMenu !== false}
            standard={standard}
          />
        </div>
      )}
    </div>
  )
}
