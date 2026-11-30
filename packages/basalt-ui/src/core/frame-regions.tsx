/**
 * The typed regions of a frame, under its head: counted tabs, a stat strip, a footer of two facts or a
 * status line (that may carry the legend), and the legend row itself. Base-UI-free, so `./charts`
 * draws them too, and data only: no region takes a class, a style or a node from the page.
 *
 * Every region declares its slot in every phase: while the frame loads a value is a bar, once it
 * failed or came back empty a value is a muted dash, and the labels and the row heights stay, so the
 * frame never moves between phases.
 */
import { useId, useRef } from 'react'
import type { CSSProperties, KeyboardEvent, ReactElement, ReactNode } from 'react'
import { DeltaBadge } from '../ui/badge'
import { cn } from './cn'
import { formatValue } from './frame-figure'
import { Facts } from './frame-head'
import { cards } from './messages/cards'
import { useMessages } from './messages/use-messages'
import type { Fact, FootFacts, FrameFooter, FrameStrip, FrameTabs, LegendEntry } from './phase'
import type { ControlHandle } from './ports'

/** What a region draws in place of its values. `other` is ready or stale. */
export type RegionPhase = 'loading' | 'error' | 'empty' | 'other'

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
const show = (value: string | number): string => formatValue(value) ?? '–'

/** A value in a region: a bar while loading, a muted dash once failed or empty, else the value. */
function Value({
  value,
  phase,
  bar = 'h-3 w-10',
}: {
  value: string | number
  phase: RegionPhase
  bar?: string
}): ReactNode {
  if (phase === 'loading')
    return <span aria-hidden="true" className={cn(BAR, 'inline-block align-middle', bar)} />
  if (phase === 'error' || phase === 'empty') return '–'
  return show(value)
}

// ── Legend ──────────────────────────────────────────────────────────────────────────────────────

const FILL = 'bg-(--swatch-light) dark:bg-(--swatch-dark)'
const EDGE = 'border-[1.5px] border-(color:--swatch-light) dark:border-(color:--swatch-dark)'

/** The swatch per entry shape, the chart legend's: a line key, a dot, a ring, a square or an open square. */
const SWATCH: Readonly<Record<NonNullable<LegendEntry['swatch']>, string>> = {
  solid: cn('size-2 rounded-xs', FILL),
  dashed:
    'h-0 w-3 border-t-2 border-dashed border-(color:--swatch-light) dark:border-(color:--swatch-dark)',
  dot: cn('size-2 rounded-full', FILL),
  ring: cn('size-2 rounded-full', EDGE),
  bar: cn('size-2 rounded-xs', FILL),
  hollow: cn('size-2 rounded-xs', EDGE),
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
  const t = useMessages(cards)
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
                '--swatch-light': entry.color.light,
                '--swatch-dark': entry.color.dark,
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
            {entry.failed === true ? `${entry.label} (${t('cards.unavailable')})` : entry.label}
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
  const dashed = phase === 'error' || phase === 'empty'
  return (
    <dl className="m-0 flex min-w-0 items-baseline gap-2">
      <dt className="truncate text-muted-foreground">{fact.label}</dt>
      <dd
        data-state={phase === 'other' ? undefined : phase}
        data-monospace={fact.mono === true ? '' : undefined}
        className={cn(
          'm-0 text-md font-semibold tabular-nums',
          fact.mono === true && 'font-mono',
          dashed ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {phase === 'loading' ? (
          <span aria-hidden="true" className={cn(BAR, 'block h-3 w-10')} />
        ) : dashed ? (
          '–'
        ) : (
          show(fact.value)
        )}
      </dd>
    </dl>
  )
}

/**
 * The footer on the card shell: two facts spread across the width, or a status line with one fact at
 * its end; a legend, when the frame puts it here, leads on the start side. While the frame loads a
 * value or the status line is a bar, once it failed or is empty a value is a dash and the line is
 * held blank; the labels stay and the row keeps its height. Below `regular` a footer with a legend
 * wraps the legend over the facts.
 */
export function FrameFooterRow({
  footer,
  legend,
  phase = 'other',
  slot,
}: {
  footer: FrameFooter | undefined
  /** The legend the frame moved here (`legendAt: 'foot'`), drawn first. */
  legend?: ReactNode
  phase?: RegionPhase
  slot: string
}): ReactElement | null {
  const t = useMessages(cards)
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
        'mt-auto flex h-10 items-center justify-between gap-x-4 px-(--basalt-card-edge) text-xs',
        // Below `regular` a legend or a status line stacks its parts in rows of one height, so no
        // phase (a bar for a value, a held line) wraps differently from the ready frame.
        stacked &&
          '@max-regular:h-auto @max-regular:flex-col @max-regular:items-stretch @max-regular:justify-start @max-regular:py-2',
      )}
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
            ) : phase === 'error' || phase === 'empty' ? null : (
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

/**
 * A frame's stat strip: one cell per stat, hairline-divided, edge to edge inside the inset. From the
 * regular class up the stats share one row; narrower they take two columns. Each cell holds a label,
 * the figure with its unit and delta, and a sub line when any stat has one.
 */
export function FrameStripRow({
  stats,
  phase = 'other',
}: {
  stats: FrameStrip
  phase?: RegionPhase
}): ReactElement {
  const subs = stats.some((stat) => stat.sub !== undefined)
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
          <dd className="m-0 flex h-7 min-w-0 items-center gap-2">
            <span
              className={cn(
                'min-w-0 truncate text-lg font-semibold tabular-nums',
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
            {ready && stat.delta !== undefined && (
              <DeltaBadge
                value={stat.delta.value}
                polarity={stat.delta.polarity}
                {...(stat.delta.label !== undefined && { label: stat.delta.label })}
                className="h-5"
              />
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
        </div>
      ))}
    </dl>
  )
}

// ── Tabs ────────────────────────────────────────────────────────────────────────────────────────

/** A handle whose options name the tabs: an enum field (`field.enum`), page or widget scope. */
export type TabsHandle<T extends string> = Pick<ControlHandle<T>, 'key' | 'use'> & {
  readonly options: readonly { readonly value: T; readonly label: string }[]
}

/**
 * Counted tabs for a frame's `tabs` region: the handle's options as line tabs, each with its count.
 * The handle keeps the state (URL first, as every control); `counts` is read per option, absent for
 * an option it does not name.
 *
 * @useWhen a card's body is one list split by a status the reader switches between (All, Exhausted, At risk)
 * @neverWhen the tabs switch the page (`ViewTabs`) or filter by several fields (the toolbar)
 * @example
 * tabs={frameTabs(slos.field.status, { label: 'Status', counts: { all: 18, exhausted: 5 } })}
 */
export function frameTabs<T extends string>(
  handle: TabsHandle<T>,
  { label, counts }: { label: string; counts?: Partial<Record<T, number>> | undefined },
): FrameTabs {
  return {
    kind: 'frame-tabs',
    label,
    options: handle.options.map((option) => ({
      value: option.value,
      label: option.label,
      count: counts?.[option.value],
    })),
    use: () => {
      const [value, set] = handle.use()
      return [value, (next: string) => set(next as T)] as const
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
  const [value, set] = tabs.use()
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
      {tabs.options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            id={`${id}-${option.value}`}
            type="button"
            role="tab"
            data-value={option.value}
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={selected ? 0 : -1}
            onClick={() => set(option.value)}
            className={cn(
              // The ring sits inside the tab: the row scrolls, so an outer ring would be clipped by it.
              'relative inline-flex shrink-0 items-center gap-1.5 rounded-ctrl border-0 bg-transparent p-0 text-sm whitespace-nowrap focus-ring focus-visible:-outline-offset-2',
              'before:absolute before:inset-x-0 before:bottom-0 before:h-0.5 before:rounded-full',
              // The hit area, as TabsTrigger draws it: 44 px tall on a coarse pointer (the hit floor reads ::after), the tab 44 px wide.
              'after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11 pointer-coarse:min-w-11 justify-center',
              selected
                ? 'font-medium text-foreground before:bg-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
            {option.count !== undefined && phase !== 'error' && phase !== 'empty' && (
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
