import type { CSSProperties, MouseEvent, ReactElement } from 'react'
import { ActionRunScope } from '../core/action-run'
import { cn } from '../core/cn'
import { AppLink } from '../core/link'
import { LIST_POPUP } from '../core/list-popup'
import { useFormat } from '../core/format'
import { TargetMenu } from '../core/card-menu'
import { useStandardActions } from '../core/use-standard-actions'
import { elementTarget } from '../core/standard-actions'
import { HostTitleContext } from '../core/could-not-load'
import { keptOf, resolveFrame } from '../core/phase'
import type { Box, LinkHref } from '../core/ports'
import { seriesInk } from '../core/series-ink'
import { markStatCard } from '../core/stat-row'
import { DeltaBadge } from '../ui/badge'
import { Card, CardPhase, Inset } from '../ui/card'
import type { StatCardProps } from './contract'
import { FrameHeadBand } from '../core/frame-head'
import { formatValue, isLongFigure } from '../core/frame-figure'
import { FrameFooterRow, FrameLegend, regionPhaseOf } from '../core/frame-regions'
import { StatSkeleton, StatusMark, useStaleText } from './stat-card-parts'

/** The chart box with no label row: the plot, 72 px. The slot draws inside it and cannot grow it. */
const CHART_HEIGHT = 72
/** The label row the card draws itself under the plot (`axisLabels`), px. */
const LABEL_ROW = 16
/** One sub line, px: the row the card reserves for each line the sub may take. */
const SUB_LINE = 20
const SUB_CLAMP = { 1: 'truncate', 2: 'line-clamp-2', 3: 'line-clamp-3' } as const
/** A text figure that holds a word (a name, a state) steps down too; a number written as text (`98.2%`, `1.2k`) keeps the display size. */
const WORD = /\p{L}{2}/u

/** The label row: start, middle and end under the plot, in the box's 16 px. */
function AxisLabels({
  labels,
}: {
  labels: NonNullable<StatCardProps['axisLabels']>
}): ReactElement {
  return (
    <div
      data-slot="stat-x-labels"
      className="flex h-4 items-end justify-between text-xs tabular-nums text-muted-foreground"
    >
      {labels.map((label, i) => (
        <span key={i} className="truncate">
          {label}
        </span>
      ))}
    </div>
  )
}

/**
 * The inset is at least as tall as its anatomy, so a loading, empty or error card is as tall as a
 * ready one and nothing leaves an empty band under the figure: figure row 36, sub rows of 20 (`subLines`,
 * one by default; hidden below `@narrow`, and their height with them; a one-line sub takes none from
 * `@regular`, where it sits on the figure row), an 8 px gap and the chart box (`height`, 72 by default), plus the
 * inset's 24 px of padding. With no chart the phase arms are one row, so they fit a box one figure row tall.
 */
const BODY_HEIGHT = {
  none: { inset: 'min-h-15', chart: 'min-h-[calc(var(--chart-h)+68px)]' },
  // A one-line sub sits on the figure row from `@regular`, so it takes a row only below it.
  line: {
    inset: 'min-h-[calc(60px+var(--sub-h))] @max-narrow:min-h-15 @regular:min-h-15',
    chart:
      'min-h-[calc(var(--chart-h)+68px+var(--sub-h))] @max-narrow:min-h-[calc(var(--chart-h)+68px)] @regular:min-h-[calc(var(--chart-h)+68px)]',
  },
  block: {
    inset: 'min-h-[calc(60px+var(--sub-h))] @max-narrow:min-h-15',
    chart:
      'min-h-[calc(var(--chart-h)+68px+var(--sub-h))] @max-narrow:min-h-[calc(var(--chart-h)+68px)]',
  },
} as const

/** A one-line sub is part of the figure row; a wrapping one is a block under it. */
type SubShape = keyof typeof BODY_HEIGHT

/**
 * Between `@narrow` and `@regular` a one-line sub leaves the figure no room beside it, so the row
 * breaks into two lines: the figure with its status and stale note, then the delta pill and the sub.
 * The two lines keep the height of a figure row and a sub row (56 px).
 */
const WRAPPED_ROW =
  '@narrow:@max-regular:min-h-14 @narrow:@max-regular:content-between @narrow:@max-regular:gap-y-0'
const SECOND_LINE = '@narrow:@max-regular:order-2'
const LINE_BREAK = 'order-1 hidden basis-full @narrow:@max-regular:block'

/**
 * The signature stat card: one shell holding a header and a footer of at most two facts, and an
 * inset one surface step down inside a 4 px gutter with the figure, its delta pill and verdict, a
 * sub line and a chart box, all on one left edge (`--basalt-card-edge`). A one-line sub sits beside the
 * figure on one baseline from `@regular`, follows the delta pill on a second line below it and is hidden
 * under `@narrow`; `subLines` above 1 draws it as a block under the figure. The inset is at least as tall as the rows
 * the card declares, the same at every phase unless the figure row wraps, and its loading skeleton draws those rows; `chart`
 * is called only in `ready` and `stale`, in a fixed box. A stale card says so at the end of the
 * figure row; with an age or a cause (`{ tag: 'stale', dataAt, message }`, or a failed refetch of a query) the
 * head says it at the end of the title row instead.
 * Context menu: a right click or a long press on a card with a `menu` or a target lists the `menu`,
 * then Open for a card with `href` or `onClick`, Open in new tab and Copy link for one with `href`,
 * and Copy value for the figure it shows.
 * Type scale: three text sizes, 12 px (`text-xs`: the axis labels, a stale note, a footer label), 13 px
 * (`text-sm`: the sub line and the unit) and 15 px (`text-md`: the title and a footer value), and one figure size,
 * 30 px (`text-display`; 18 px below `regular` for a long figure or a word). A spark plot's own label (a threshold name) is the chart's.
 * `shot detect` holds a frame to three text sizes and two figure sizes (rubric Craft 2).
 *
 * @useWhen a page shows one headline figure with its change, verdict and trend as a card
 * @neverWhen the content is a list of rows (use a row list) or a chart with a legend (use a chart card)
 * @instead RowList, ChartCard, DataPanel
 *
 * @example
 * <StatCard
 *   icon={GitMerge}
 *   title="Shipped"
 *   subtitle="vs last week"
 *   info="Merged pull requests."
 *   value={388}
 *   delta={{ value: '+12%', polarity: 'up-good' }}
 *   phase={query}
 *   chart={(box) => <Sparkline points={perDay} height={box.height} sentence="Shipped per day" />}
 *   axisLabels={["Mon", "Thu", "Sun"]}
 *   footer={[{ label: 'Open', value: 12 }, { label: 'Merged', value: 4 }]}
 * />
 */
export function StatCard(props: StatCardProps): ReactElement {
  const {
    title,
    value,
    unit,
    series,
    delta,
    status,
    sub,
    subLines = 1,
    subMono,
    chart,
    axisLabels,
    footer,
    legend,
    href,
    onClick,
  } = props
  // `height` is the plot; the label row adds its 16 px under it. The default box is 72 px either way.
  const plotHeight =
    props.height ?? (axisLabels === undefined ? CHART_HEIGHT : CHART_HEIGHT - LABEL_ROW)
  const chartHeight = plotHeight + (axisLabels === undefined ? 0 : LABEL_ROW)
  const {
    phase,
    empty,
    subtitle,
    icon,
    info,
    headingLevel,
    badge,
    controls,
    actions,
    menu,
    contextMenu,
  } = props
  const numbers = useFormat()
  const figure = formatValue(value, numbers)
  const standardOf = useStandardActions()
  const linked = href !== undefined || onClick !== undefined
  /** Open, the link items and Copy value for the figure the card shows. */
  const standard = (host: Element): ReturnType<typeof standardOf> =>
    standardOf({
      ...elementTarget(host.querySelector('[data-slot="stat-target"]')),
      // Only a figure the card draws: a loading, failed or empty card shows none.
      value:
        figure === null || !resolved.body
          ? undefined
          : [figure, unit].filter((part) => part !== undefined).join(' '),
    })
  const resolved = resolveFrame({ phase, empty }, 'StatCard')
  const subShape: SubShape = sub === undefined ? 'none' : subLines === 1 ? 'line' : 'block'
  const subText =
    sub === undefined ? null : (
      <p
        data-slot="stat-sub"
        data-monospace={subMono === true ? '' : undefined}
        className={cn(
          'm-0 text-sm leading-5 text-muted-foreground @max-narrow:hidden',
          subShape === 'line' ? cn('min-w-0 flex-1 basis-0', SECOND_LINE) : 'h-(--sub-h) shrink-0',
          SUB_CLAMP[subLines],
          subMono === true && 'font-mono tabular-nums',
        )}
      >
        {sub}
      </p>
    )
  const regionPhase = regionPhaseOf(resolved)
  const kept = keptOf(resolved)
  // With an age or a cause the head says it; the figure row keeps the bare line.
  const stale = resolved.tag === 'stale' && kept === undefined ? resolved : null
  const staleText = useStaleText(stale?.refreshFailed === true)
  // With a `menu` the card's "..." menu answers a right click; without one a linked card does.
  const targetOnly = menu === undefined && linked && contextMenu !== false
  return (
    <div
      data-slot="stat-card"
      className="@container h-full w-full min-w-0 in-[.basalt-prose]:mt-(--basalt-rhythm-2)"
    >
      {/* `isolate`: the raised parts (`z-1`, `z-2`) stack inside the card, never over a sticky page bar. */}
      <Card
        flush
        className="relative isolate h-full"
        {...(targetOnly && { 'data-context-trigger': '' })}
      >
        {targetOnly && (
          <ActionRunScope>
            <TargetMenu enabled standard={standard} />
          </ActionRunScope>
        )}
        {href !== undefined && <Target label={title} href={href} />}
        {onClick !== undefined && <Target label={title} onClick={onClick} />}
        <ActionRunScope>
          <FrameHeadBand
            slot="stat"
            raised
            title={title}
            subtitle={subtitle}
            icon={icon}
            info={info}
            headingLevel={headingLevel}
            badge={badge}
            actions={actions}
            controls={controls}
            menu={menu}
            contextMenu={contextMenu}
            standard={standard}
            kept={kept}
          />
        </ActionRunScope>
        <Inset
          className={cn(
            // A stretched card's extra height goes into the well; the footer follows it.
            'flex flex-1 flex-col',
            BODY_HEIGHT[subShape][chart === undefined ? 'inset' : 'chart'],
          )}
          style={
            {
              ...(chart !== undefined && { '--chart-h': `${chartHeight}px` }),
              ...(sub !== undefined && { '--sub-h': `${subLines * SUB_LINE}px` }),
            } as CSSProperties
          }
        >
          <HostTitleContext.Provider value={title}>
            <CardPhase
              phase={phase}
              empty={empty}
              skeleton={
                <StatSkeleton
                  sub={sub !== undefined ? subLines : 0}
                  chart={chart !== undefined}
                  wrapped={
                    subShape === 'line'
                      ? { row: WRAPPED_ROW, second: SECOND_LINE, lineBreak: LINE_BREAK }
                      : null
                  }
                />
              }
              arms={chart === undefined ? 'line' : 'stack'}
              staleLine="body"
              className="flex flex-1 flex-col"
            >
              {(box: Box) => (
                <>
                  <div
                    data-slot="stat-figure"
                    className={cn(
                      'flex min-h-9 min-w-0 shrink-0 flex-wrap items-baseline gap-2',
                      subShape === 'line' && WRAPPED_ROW,
                    )}
                  >
                    <span
                      data-basalt-figure=""
                      className={cn(
                        // The answer is never cut: the figure keeps its width and the delta beside it gives way.
                        'shrink-0 text-display font-semibold whitespace-nowrap tabular-nums',
                        ((typeof value === 'string' && WORD.test(value)) ||
                          isLongFigure(figure, unit)) &&
                          '@max-regular:text-lg',
                        figure === null && 'text-muted-foreground',
                      )}
                      style={
                        series !== undefined && figure !== null
                          ? { color: seriesInk(series) }
                          : undefined
                      }
                    >
                      {figure ?? '–'}
                      {figure !== null && unit !== undefined && (
                        <span className="ml-1 text-sm font-normal text-muted-foreground">
                          {unit}
                        </span>
                      )}
                    </span>
                    {delta !== undefined && (
                      <DeltaBadge
                        // The pill's text shares the row's baseline, not its arrow's bottom edge.
                        className={cn(
                          'min-w-0 shrink items-baseline leading-6 [&>svg]:self-center',
                          subShape === 'line' && SECOND_LINE,
                        )}
                        value={delta.value}
                        polarity={delta.polarity}
                        {...labelOf(delta)}
                      />
                    )}
                    {status !== undefined && (
                      // The word shares the row's baseline, not the dot's bottom edge.
                      <StatusMark status={status} className="items-baseline [&>span]:self-center" />
                    )}
                    {subShape === 'line' && (
                      <>
                        <span aria-hidden="true" className={LINE_BREAK} />
                        {subText}
                      </>
                    )}
                    {stale !== null && (
                      <output
                        data-slot="stat-stale"
                        title={staleText}
                        className="relative z-2 ml-auto min-w-0 shrink-[4] truncate text-xs text-muted-foreground"
                      >
                        {staleText}
                      </output>
                    )}
                  </div>
                  {subShape === 'block' && subText}
                  {chart !== undefined && (
                    <div
                      data-slot="stat-chart"
                      className="relative z-2 in-[[data-slot=stat-card]:has([data-slot=stat-target]:focus-visible)]:z-0 mt-2 h-(--chart-h) shrink-0 overflow-clip"
                      role="presentation"
                      onClick={linked ? pressTarget : undefined}
                    >
                      {chart({ height: plotHeight, phase: box.phase })}
                      {axisLabels !== undefined && <AxisLabels labels={axisLabels} />}
                    </div>
                  )}
                </>
              )}
            </CardPhase>
          </HostTitleContext.Provider>
        </Inset>
        <FrameFooterRow
          slot="stat"
          footer={footer}
          phase={regionPhase}
          legend={
            legend !== undefined && legend.length > 0 ? (
              <FrameLegend entries={legend} phase={regionPhase} inline />
            ) : undefined
          }
        />
      </Card>
    </div>
  )
}

markStatCard(StatCard)

const labelOf = (delta: NonNullable<StatCardProps['delta']>): { label?: string } =>
  delta.label === undefined ? {} : { label: delta.label }

type TargetProps = { label: string } & ({ href: LinkHref } | { onClick: () => void })

/**
 * The chart sits above the stretched target (`z-2` over `z-1`) so its hover reading works, which
 * leaves a click on its bars with nothing to press. It presses the target beneath instead, unless the
 * click lands on a control the chart draws itself.
 */
function pressTarget(event: MouseEvent<HTMLElement>): void {
  const control = event.target instanceof Element ? event.target.closest(CONTROL) : null
  if (control !== null && event.currentTarget.contains(control)) return
  event.currentTarget
    .closest<HTMLElement>('[data-slot="stat-card"]')
    ?.querySelector<HTMLElement>('[data-slot="stat-target"]')
    ?.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      }),
    )
}
const CONTROL = `a, button, input, select, textarea, [role="button"], ${LIST_POPUP}`

/**
 * The stretched target: one transparent link or button over the whole card, the header band and the
 * inset included, so a click on the figure, the sub line or the blank inset takes it. The info
 * glyph, the controls, the menu and the chart box (it owns focus and a tooltip) sit above it (`z-2`) and keep their own hit areas, except that a click on the chart presses this target. Under keyboard focus the chart drops below it (`z-0`), so the focused link is never covered. Its focus
 * ring is drawn inside the card, because the card clips its own overflow.
 */
function Target(props: TargetProps): ReactElement {
  const className =
    'absolute inset-0 z-1 rounded-card border-0 bg-transparent p-0 focus-ring focus-visible:-outline-offset-2'
  if ('href' in props) {
    return (
      <AppLink
        data-slot="stat-target"
        href={props.href}
        aria-label={props.label}
        className={className}
      />
    )
  }
  return (
    <button
      data-slot="stat-target"
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      className={className}
    />
  )
}
