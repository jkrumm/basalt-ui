/**
 * The typed regions of a frame, under its head: counted tabs (and the builders of counted tiles, drawn by
 * `frame-tiles.tsx`, which needs the meter), a stat strip, a footer of two facts or a
 * status line (that may carry the legend), and the legend row itself. Base-UI-free, so `./charts`
 * draws them too, and data only: no region takes a class, a style or a node from the page.
 *
 * Every region declares its slot in every phase: while the frame loads a value is a bar, once it
 * failed, came back empty or waits offline a value is a muted dash, and the labels and the row heights stay, so the
 * frame never moves between phases.
 */
import { useId, useRef } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement, ReactNode } from 'react'
import { DeltaBadge } from '../ui/badge'
import { cn } from './cn'
import { useFormat } from './format'
import { useLocale } from './use-locale'
import { formatValue } from './frame-figure'
import { InfoGlyph } from './info-hint'
import { PhaseBoundary } from './phase-boundary'
import { Facts } from './frame-head'
import { cards } from './messages/cards'
import { useMessages } from './messages/use-messages'
import { common } from './messages/common'
import type { FilterSpec } from '../controls/contract'
import type {
  Fact,
  FootFacts,
  FrameFooter,
  FrameStrip,
  FrameTabs,
  FrameTiles,
  LegendEntry,
  ResolvedPhase,
  StripStat,
} from './phase'
import { legendColor } from './phase'
import type { Tone } from './ports'

/** What a region draws in place of its values. `other` is ready or stale. */
export type RegionPhase = 'loading' | 'offline' | 'error' | 'empty' | 'other'

/** The phase a frame's regions draw: `other` exactly while the frame shows its data. */
export const regionPhaseOf = (resolved: ResolvedPhase): RegionPhase =>
  resolved.body ? 'other' : resolved.tag

/** A region with nothing to state and nothing on its way: its values are dashes. */
export const isDashed = (phase: RegionPhase): boolean => phase !== 'other' && phase !== 'loading'

export const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

/** A value in a region: a bar while loading, a muted dash once failed, empty or offline, else the value. */
export function Value({
  value,
  phase,
  bar = 'h-3 w-10',
}: {
  value: string | number
  phase: RegionPhase
  bar?: string
}): ReactNode {
  const format = useFormat()
  if (phase === 'loading')
    return <span aria-hidden="true" className={cn(BAR, 'inline-block align-middle', bar)} />
  if (isDashed(phase)) return '–'
  return formatValue(value, format) ?? '–'
}

// ── Legend ──────────────────────────────────────────────────────────────────────────────────────

const FILL = 'bg-(--swatch-light) dark:bg-(--swatch-dark)'
const EDGE = 'border-[1.5px] border-(color:--swatch-light) dark:border-(color:--swatch-dark)'

/** The swatch per entry shape, the chart legend's: a line key, a dot, a ring, a square or an open square. */
const SWATCH: Readonly<Record<NonNullable<LegendEntry['swatch']>, string>> = {
  solid: cn('size-2 rounded-chip', FILL),
  dashed:
    'h-0 w-3 border-t-2 border-dashed border-(color:--swatch-light) dark:border-(color:--swatch-dark)',
  dot: cn('size-2 rounded-full', FILL),
  ring: cn('size-2 rounded-full', EDGE),
  bar: cn('size-2 rounded-chip', FILL),
  hollow: cn('size-2 rounded-chip', EDGE),
}

/**
 * A static legend: one swatch, label and optional value per entry. The legend of a data panel, a pane
 * and a hand-built card; a chart card's legend toggles its series and is the chart's own.
 *
 * @example
 * <FrameLegend entries={[{ key: 'ok', label: 'Healthy', value: 10, color: SERIES.ok, swatch: 'dot' }]} />
 */
export function FrameLegend({
  entries,
  phase = 'other',
  inline = false,
}: {
  entries: readonly LegendEntry[]
  phase?: RegionPhase
  /** Drawn inside a row (a footer): no edge padding of its own. */
  inline?: boolean
}): ReactElement {
  const t = useMessages(cards, common)
  return (
    <ul
      data-slot="data-panel-legend"
      // The explicit role is deliberate: `list-style: none` makes Safari drop the implicit one.
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles
      role="list"
      className={cn(
        'm-0 flex min-w-0 list-none flex-wrap items-center gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground',
        !inline && 'px-(--basalt-card-edge) pb-2',
      )}
    >
      {entries.map((entry) => (
        <li key={entry.key} className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            style={
              {
                '--swatch-light': legendColor(entry).light,
                '--swatch-dark': legendColor(entry).dark,
              } as CSSProperties
            }
            data-swatch={entry.swatch ?? 'solid'}
            className={cn(
              'shrink-0',
              SWATCH[entry.swatch ?? 'solid'],
              entry.failed === true && 'opacity-40',
            )}
          />
          <span className="truncate">
            {entry.failed === true ? `${entry.label} (${t('common.unavailable')})` : entry.label}
          </span>
          {entry.value !== undefined && entry.failed !== true && (
            <span data-slot="legend-value" className="font-semibold text-foreground tabular-nums">
              <Value value={entry.value} phase={phase} bar="h-3 w-5" />
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

// ── Footer ──────────────────────────────────────────────────────────────────────────────────────

const isLine = (footer: FrameFooter): footer is Extract<FrameFooter, { line: unknown }> =>
  !Array.isArray(footer) && typeof footer === 'object' && footer !== null && 'line' in footer

/** The facts a footer draws: its holes (`undefined`, `false`) dropped. */
export const factsIn = (facts: FootFacts): Fact[] => facts.flatMap((fact) => (fact ? [fact] : []))

function FactItem({ fact, phase }: { fact: Fact; phase: RegionPhase }): ReactElement {
  const format = useFormat()
  const dashed = isDashed(phase)
  const shown = formatValue(fact.value, format)
  return (
    <dl className="m-0 flex min-w-0 items-center gap-2">
      <dt className="flex min-w-0 items-center text-muted-foreground">
        <span>{fact.label}</span>
        {fact.info !== undefined && (
          // Above a stretched target (`StatCard` with `href`, `CardLink`), as a raised head's glyph is.
          <InfoGlyph title={fact.label} className="z-2">
            {fact.info}
          </InfoGlyph>
        )}
      </dt>
      <dd
        data-state={phase === 'other' ? undefined : phase}
        data-monospace={fact.mono === true ? '' : undefined}
        className={cn(
          'm-0 flex items-center text-md font-semibold tabular-nums',
          fact.mono === true && 'font-mono',
          dashed || shown === null ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {phase === 'loading' ? (
          <span aria-hidden="true" className={cn(BAR, 'block h-3 w-10')} />
        ) : dashed ? (
          '–'
        ) : (
          (shown ?? '–')
        )}
        {phase === 'other' && shown === null && fact.reason !== undefined && (
          <InfoGlyph title={fact.label} className="z-2">
            {fact.reason}
          </InfoGlyph>
        )}
      </dd>
    </dl>
  )
}

/**
 * The footer on the card shell: two facts spread across the width, or a status line with one fact at
 * its end; a legend, when the frame puts it here, leads on the start side. While the frame loads a
 * value or the status line is a bar, once it failed, is empty or offline a value is a dash and the line is
 * drawn as the page gave it (the page gates its own words); the labels stay and a row holds its height unless its facts wrap onto a second row. Below `regular` a footer with a legend
 * wraps the legend over the facts.
 */
export function FrameFooterRow({
  footer,
  legend,
  phase = 'other',
  slot,
  enter,
}: {
  footer: FrameFooter | undefined
  /** The legend the frame moved here (`legendAt: 'foot'`), drawn first. */
  legend?: ReactNode
  phase?: RegionPhase
  slot: string
  /** The class and delay of a row that arrives on the app's clock (`enterOf`); absent, it is there at once. */
  enter?: { className: string; style: CSSProperties } | undefined
}): ReactElement | null {
  const t = useMessages(cards, common)
  const line = footer !== undefined && isLine(footer) ? footer : undefined
  const facts = footer !== undefined && line === undefined ? factsIn(footer as FootFacts) : []
  if (line === undefined && facts.length === 0 && legend === undefined) return null
  const end = line?.end
  const stacked = legend !== undefined || line !== undefined
  // Each fact and the status line is its own `dl`, so the legend beside them sits outside any list.
  return (
    <div
      data-slot={`${slot}-footer`}
      className={cn(
        'mt-auto flex items-center justify-between gap-x-4 px-(--basalt-card-edge) text-xs',
        // Parts that do not fit one row stack, each label whole.
        'min-h-10 flex-wrap gap-y-1 py-1.5',
        // Below `regular` a legend or a status line stacks its parts in rows of one height, so no
        // phase (a bar for a value, a held line) wraps differently from the ready frame.
        stacked &&
          '@max-regular:flex-col @max-regular:flex-nowrap @max-regular:items-stretch @max-regular:justify-start @max-regular:py-2',
        enter?.className,
      )}
      style={enter?.style}
    >
      {legend !== undefined && <div className="flex min-h-6 min-w-0 items-center">{legend}</div>}
      {line !== undefined && (
        <dl
          data-slot="footer-line"
          className="m-0 flex min-h-6 min-w-0 flex-1 items-center text-muted-foreground"
        >
          <dt className="sr-only">{t('cards.status')}</dt>
          <dd className="m-0 flex min-w-0">
            {phase === 'loading' ? (
              <span aria-hidden="true" className={cn(BAR, 'block h-3 w-40')} />
            ) : (
              // The line is the page's words, gated by the page: an empty or failed frame keeps it (a key to the legend, a count of zero).
              <Facts facts={line.line} />
            )}
          </dd>
        </dl>
      )}
      {end !== undefined && (
        <div className="flex min-h-6 min-w-0 items-center">
          <FactItem fact={end} phase={phase} />
        </div>
      )}
      {legend === undefined
        ? facts.map((fact) => <FactItem key={fact.label} fact={fact} phase={phase} />)
        : facts.length > 0 && (
            <div className="flex min-h-6 min-w-0 items-center gap-4">
              {facts.map((fact) => (
                <FactItem key={fact.label} fact={fact} phase={phase} />
              ))}
            </div>
          )}
    </div>
  )
}

// ── Strip ───────────────────────────────────────────────────────────────────────────────────────

/** The chart box of a strip stat, px. */
const STRIP_CHART = 24

/** Calls a strip stat's chart slot as a component, so a throw lands in the boundary and not in the frame. */
function StripChart({ chart }: { chart: NonNullable<StripStat['chart']> }): ReactNode {
  return chart({ height: STRIP_CHART, phase: 'ready' })
}

/**
 * A frame's stat strip: one cell per stat, hairline-divided, edge to edge inside the inset. From the
 * regular class up the stats share one row; narrower they take two columns. Each cell holds a label,
 * the figure with its unit and delta, a sub line when any stat has one and a 24 px chart box when any
 * stat has a `chart`. The figure is never cut: from `regular` up the delta pill gives way first, and
 * narrower a delta takes the line under the figure, held in every phase once any stat declares one, so
 * a loading strip is as tall as a ready one. The chart is called only while the frame shows its data.
 */
export function FrameStripRow({
  stats,
  phase = 'other',
}: {
  stats: FrameStrip
  phase?: RegionPhase
}): ReactElement {
  const subs = stats.some((stat) => stat.sub !== undefined)
  const deltas = stats.some((stat) => stat.delta !== undefined)
  const charts = stats.some((stat) => stat.chart !== undefined)
  const ready = phase === 'other'
  return (
    <dl
      data-slot="card-strip"
      data-phase={phase === 'other' ? undefined : phase}
      className="m-0 grid grid-cols-2 @regular:auto-cols-fr @regular:grid-flow-col @regular:grid-cols-none"
    >
      {stats.map((stat, i) => (
        <div
          key={`${stat.label}-${i}`}
          data-slot="card-strip-stat"
          className={cn(
            'flex min-w-0 flex-col px-(--basalt-card-region-x) py-2.5',
            'border-border @regular:not-first:border-l @max-regular:even:border-l @max-regular:nth-[n+3]:border-t',
          )}
        >
          <dt className="h-4 truncate text-xs text-muted-foreground">{stat.label}</dt>
          <dd
            className={cn(
              'm-0 flex min-w-0 flex-wrap items-center gap-x-2',
              deltas ? 'h-7 @max-regular:h-12 @max-regular:content-start' : 'h-7',
            )}
          >
            <span
              data-basalt-figure=""
              className={cn(
                'max-w-full shrink-0 truncate text-lg leading-7 font-semibold tabular-nums',
                (!ready || stat.value === null) && 'text-muted-foreground',
              )}
            >
              {stat.value === null && ready ? (
                '–'
              ) : (
                <Value value={stat.value ?? '–'} phase={phase} bar="h-5 w-16" />
              )}
              {ready && stat.value !== null && stat.unit !== undefined && (
                <span className="ml-1 text-xs font-normal text-muted-foreground">{stat.unit}</span>
              )}
            </span>
            {deltas && (
              <span
                data-slot="card-strip-delta"
                className="flex h-5 min-w-0 flex-1 items-center overflow-clip @max-regular:basis-full"
              >
                {ready && stat.delta !== undefined && (
                  <DeltaBadge
                    value={stat.delta.value}
                    polarity={stat.delta.polarity}
                    {...(stat.delta.label !== undefined && { label: stat.delta.label })}
                    className="h-5 max-w-full truncate"
                  />
                )}
              </span>
            )}
          </dd>
          {subs && (
            <dd
              data-monospace={stat.subMono === true ? '' : undefined}
              className={cn(
                'm-0 h-4 truncate text-xs text-muted-foreground',
                stat.subMono === true && 'font-mono tabular-nums',
              )}
            >
              {ready ? stat.sub : null}
            </dd>
          )}
          {charts && (
            <dd
              data-slot="card-strip-chart"
              className="m-0 mt-1.5 min-w-0 shrink-0 overflow-clip"
              style={{ height: STRIP_CHART }}
            >
              {phase === 'loading' && stat.chart !== undefined ? (
                <span aria-hidden="true" className={cn(BAR, 'block h-2 w-full translate-y-2')} />
              ) : ready && stat.chart !== undefined ? (
                <PhaseBoundary fallback={() => null}>
                  <StripChart chart={stat.chart} />
                </PhaseBoundary>
              ) : null}
            </dd>
          )}
        </div>
      ))}
    </dl>
  )
}

// ── Tabs ────────────────────────────────────────────────────────────────────────────────────────

/** A field handle's lazy-aware option label, when the spec draws the handle's options. */
function labelAtOf(spec: {
  options?: unknown
  handle: unknown
}): ((value: string, locale: string) => string) | undefined {
  if (spec.options !== undefined) return undefined
  const handle = spec.handle as { label?: unknown }
  if (typeof handle.label !== 'function') return undefined
  const label = handle.label as (value: string, locale: string) => string
  return (value, locale) => label.call(handle, value, locale)
}

/** The options a spec offers: its own `options`, else the handle's. */
const optionsOf = <T,>(spec: FilterSpec<T>): readonly { value: T; label: string }[] =>
  spec.options ?? spec.handle.options ?? []

/**
 * The count per option from a spec's `facets`: an option the facets do not name has no row, so it
 * counts 0; a spec without facets has no counts at all.
 */
function countsOf(
  facets: readonly { value: string; count: number }[] | undefined,
): (value: string) => number | undefined {
  if (facets === undefined) return () => undefined
  const counts = new Map(facets.map((facet) => [facet.value, facet.count]))
  return (value) => counts.get(value) ?? 0
}

/**
 * Counted tabs for a frame's `tabs` region: the spec's options as line tabs, each with its count from
 * the spec's `facets` (`facetCounts` over the rows the other filters keep, so a count follows the
 * filtered rows). The spec's handle keeps the state (URL first, as every control) and its label names
 * the tab list; the handle is an enum, never a multi.
 *
 * @useWhen a card's body is one list split by a status the reader switches between (All, Exhausted, At risk)
 * @neverWhen the tabs switch the page (`ViewTabs`), filter by several fields (the toolbar) or the options are tiles with a share (`frameTiles`)
 * @instead ViewTabs, frameTiles
 * @example
 * tabs={frameTabs(filter(slos.field.status, 'Status', { facets: facetCounts(rows, (row) => row.status) }))}
 */
export function frameTabs<T extends string>(spec: FilterSpec<T>): FrameTabs {
  const count = countsOf(spec.facets)
  return {
    kind: 'frame-tabs',
    label: spec.label,
    labelAt: labelAtOf(spec),
    options: optionsOf(spec).map((option) => ({
      value: option.value,
      label: option.label,
      count: count(option.value),
    })),
    useValue: () => {
      const [value, set] = spec.handle.useValue()
      return [value, (next: string) => set(next as T)] as const
    },
  }
}

/** The tone and the note per option of a tile row; an option without a tone is neutral. */
type TileOptions<V extends string> = {
  tones?: Partial<Record<V, Tone>>
  notes?: Partial<Record<V, string>>
}

/**
 * Counted tiles for a frame's `tiles` region: one tile per option of the spec, each a toned badge
 * with its count, its share of the counted total (a number and a meter) and an optional note at the
 * top end. A tile is a toggle bound to the spec's handle: pressing it filters to that option, pressing
 * the pressed tile clears the handle. An enum handle presses one tile; a multi presses several and
 * toggles membership. Counts come from the spec's `facets` (`facetCounts` over the rows the other
 * filters keep), so tiles follow the filtered rows.
 *
 * @useWhen a table's rows split by a status or stage and the reader should see the split, its share and filter by it (Hot, Warm, Cold leads)
 * @neverWhen the options are only a switch with counts (`frameTabs`), the figures are not the options of one filter (`strip`) or the page needs a chart of the split
 * @instead frameTabs, StatGroup
 * @example
 * tiles={frameTiles(filter(leads.field.intent, 'Intent', { facets }), { tones: { high: 'good', low: 'neutral' }, notes: { high: '1 unassigned' } })}
 */
export function frameTiles<V extends string>(
  spec: FilterSpec<V>,
  options?: TileOptions<V>,
): FrameTiles
export function frameTiles<V extends string>(
  spec: FilterSpec<readonly V[]>,
  options?: TileOptions<V>,
): FrameTiles
export function frameTiles(
  spec: FilterSpec<string> | FilterSpec<readonly string[]>,
  { tones, notes }: TileOptions<string> = {},
): FrameTiles {
  const count = countsOf(spec.facets as readonly { value: string; count: number }[] | undefined)
  const handle = spec.handle as {
    options?: readonly { value: string; label: string }[]
    useValue(): [unknown, (value: unknown) => void]
    clear(): void
  }
  const options: readonly { value: string; label: string }[] =
    (spec.options as readonly { value: string; label: string }[] | undefined) ??
    handle.options ??
    []
  return {
    kind: 'frame-tiles',
    label: spec.label,
    labelAt: labelAtOf(spec),
    options: options.map((option) => ({
      value: option.value,
      label: option.label,
      tone: tones?.[option.value] ?? 'neutral',
      count: count(option.value),
      note: notes?.[option.value],
    })),
    useValue: () => {
      const [value, set] = handle.useValue()
      const multi = Array.isArray(value)
      const pressed: readonly string[] = multi
        ? (value as readonly string[])
        : typeof value === 'string' && value !== ''
          ? [value]
          : []
      const toggle = (next: string): void => {
        if (!pressed.includes(next)) return set(multi ? [...pressed, next] : next)
        const rest = pressed.filter((member) => member !== next)
        if (multi && rest.length > 0) return set(rest)
        handle.clear()
      }
      return [pressed, toggle] as const
    },
  }
}

/**
 * The tabs region: line tabs with counts, a roving tab stop (arrow keys, Home, End) that selects as
 * it moves. While the frame loads a count is a bar; once it failed or is empty the counts drop and the
 * labels stay.
 */
export function FrameTabsRow({
  tabs,
  phase = 'other',
  controls,
}: {
  tabs: FrameTabs
  phase?: RegionPhase
  /** The id of the region the tabs switch. */
  controls?: string | undefined
}): ReactElement {
  const [value, set] = tabs.useValue()
  const locale = useLocale()
  const list = useRef<HTMLDivElement>(null)
  const id = useId()
  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const at = tabs.options.findIndex((option) => option.value === value)
    const last = tabs.options.length - 1
    const to =
      event.key === 'ArrowRight'
        ? at >= last
          ? 0
          : at + 1
        : event.key === 'ArrowLeft'
          ? at <= 0
            ? last
            : at - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : undefined
    if (to === undefined) return
    event.preventDefault()
    const next = tabs.options[to]
    if (next === undefined) return
    set(next.value)
    list.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus()
  }
  return (
    <div
      ref={list}
      role="tablist"
      tabIndex={-1}
      aria-label={tabs.label}
      data-slot="card-tabs"
      onKeyDown={move}
      className="flex h-10 min-w-0 items-stretch gap-4 overflow-x-auto px-(--basalt-card-region-x) [scrollbar-width:none]"
    >
      {tabs.options.map((option, index) => {
        const selected = option.value === value
        // With no tab selected the first one takes Tab, so the list stays reachable.
        const entry = selected || (index === 0 && !tabs.options.some((o) => o.value === value))
        return (
          <button
            key={option.value}
            id={`${id}-${option.value}`}
            type="button"
            role="tab"
            data-value={option.value}
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={entry ? 0 : -1}
            onClick={() => set(option.value)}
            className={cn(
              // The ring sits inside the tab: the row scrolls, so an outer ring would be clipped by it.
              'relative inline-flex shrink-0 items-center gap-1.5 rounded-ctrl border-0 bg-transparent p-0 text-sm whitespace-nowrap focus-ring focus-visible:-outline-offset-2',
              'before:absolute before:inset-x-0 before:bottom-0 before:h-0.5 before:rounded-full',
              // The hit area, as TabsTrigger draws it: 44 px tall on a coarse pointer (the hit floor reads ::after), the tab 44 px wide.
              'after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11 min-w-6 pointer-coarse:min-w-11 justify-center',
              selected
                ? 'font-medium text-foreground before:bg-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tabs.labelAt === undefined ? option.label : tabs.labelAt(option.value, locale)}
            {option.count !== undefined && !isDashed(phase) && (
              <span
                data-slot="tab-count"
                className="text-xs font-normal text-muted-foreground tabular-nums"
              >
                <Value value={option.count} phase={phase} bar="h-2 w-3" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
