/**
 * The "nothing to draw" placeholders: pending → error → empty, in that precedence. One renderer for
 * the chart chrome and `ChartCard`, so a pending card and a pending chart read the same.
 */
import type { CSSProperties, ReactElement, ReactNode } from 'react'
import { splitEmptyCopy } from '../common/empty-copy'
import { common } from '../core/messages/common'
import { useMessages } from '../core/messages/use-messages'
import { toErrorMessage } from '../common/errors'
import { RetryButton } from '../common/retry-button'
import { useRetryLabel } from '../core/retry-label'
import { BASALT } from '../tokens'
import { CV } from './core/theme'
import { ChartBox, growClass, stateClass } from './box'
import boxClasses from './chart-box.module.css'
import type { ChartBoxHeight } from './box'
import type { ChartState } from './types'
import { charts } from '../core/messages/charts'

export type ResolvedChartState = 'pending' | 'error' | 'empty' | null

export function resolveChartState(state: ChartState | undefined): ResolvedChartState {
  if (!state) return null
  if (state.pending) return 'pending'
  if (state.error) return 'error'
  if (state.empty) return 'empty'
  return null
}

const boxStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  color: CV.axis,
  fontSize: BASALT.text.xs,
  textAlign: 'center',
}

const pendingStyle: CSSProperties = {
  ...boxStyle,
  borderRadius: BASALT.radiusCtrl,
  background: `linear-gradient(90deg, transparent, ${CV.inset}, transparent)`,
}

/** Bar ghost heights (% of the plot) of a pending plot: a mild rise, not data. */
const GHOST_BARS = [38, 52, 44, 66, 58, 74, 62, 48] as const

/**
 * The shape a pending plot draws: `'bars'` (default), `'line'` for a line or area chart, `'band'`
 * for a `BandStrip` (one row), or a bar count when the loaded chart's data length is known (a 6-month chart loads 6 bars).
 */
export type PlotGhostShape = 'bars' | 'line' | 'band' | 'grid' | number

/** The pending grid's cells (a `Heatmap`): quiet tiles, not data. */
const GHOST_GRID = { rows: 4, cols: 12 } as const

/** A mild rise across the width, in a 100 x 40 box stretched to the plot. */
const GHOST_LINE = '0,30 12,26 25,28 38,18 50,22 62,12 75,16 88,8 100,12'

/** The loaded shape of a plot, drawn in neutral tone (`chart-box.module.css` `.ghost`). */
function PlotGhost({ shape = 'bars' }: { shape?: PlotGhostShape }): ReactElement {
  if (shape === 'line')
    return (
      <div aria-hidden="true" data-basalt-plot-ghost="line" className={boxClasses.ghost}>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={boxClasses.ghostLine}>
          <polyline points={GHOST_LINE} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    )
  if (shape === 'band')
    return (
      <div aria-hidden="true" data-basalt-plot-ghost="band" className={boxClasses.ghost}>
        <span className={boxClasses.ghostBand} />
      </div>
    )
  if (shape === 'grid')
    return (
      <div aria-hidden="true" data-basalt-plot-ghost="grid" className={boxClasses.ghostGrid}>
        {Array.from({ length: GHOST_GRID.rows * GHOST_GRID.cols }, (_, i) => (
          <span key={i} className={boxClasses.ghostCell} />
        ))}
      </div>
    )
  const count =
    typeof shape === 'number' ? Math.max(1, Math.min(Math.floor(shape), 60)) : GHOST_BARS.length
  return (
    <div aria-hidden="true" data-basalt-plot-ghost="bars" className={boxClasses.ghost}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={boxClasses.ghostBar}
          style={{ height: `${GHOST_BARS[i % GHOST_BARS.length]}%` }}
        />
      ))}
    </div>
  )
}

// The error idiom (D28, SPEC § 6.12): a status dot + a word + the message + the action, on the
// neutral surface. The dot is drawn from `--basalt-*` tokens here — `src/charts/**` imports no UI layer.
const dotStyle: CSSProperties = {
  display: 'inline-block',
  flex: 'none',
  width: 6,
  height: 6,
  borderRadius: '50%',
  background: CV.bad,
}
// StatCard's error anatomy (`ErrorState` at the section tier): a left-aligned stack, never centred.
const errorStyle: CSSProperties = {
  ...boxStyle,
  alignItems: 'flex-start',
  justifyContent: 'flex-start',
  paddingBottom: 6,
  textAlign: 'start',
  fontSize: BASALT.text.sm,
  gap: 6,
}
// The empty tile's one ring: an inset shadow, never a border, as `EmptyState`'s section tier draws it.
const tileStyle: CSSProperties = {
  boxShadow: `var(--basalt-state-ring, inset 0 0 0 1px ${CV.hairline})`,
}
const errorHeadStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  color: BASALT.ink,
  fontWeight: 500,
}

const errorMessageStyle: CSSProperties = { color: CV.inkMuted }

const emptyLabel = (state: ChartState | undefined, nothing: string): string =>
  typeof state?.empty === 'string' ? state.empty : nothing

/** Fills the same {@link ChartBox} the chart will, so a pending, failed or empty chart (and a
 * `<Suspense>` fallback built from one) occupies the final chart's height. */
export function ChartPlaceholder(props: {
  state: ChartState | undefined
  /** `'content'`: error and empty end at their content (a list or Meter body, no chart to keep the
   * frame for); the chart height law and a stated height keep D37's box. Pending always keeps a box. */
  height?: ChartBoxHeight | 'content'
  /** Error only: the shared Retry button, the same one `ErrorState` renders. */
  onRetry?: () => void
  /** A refetch is in flight: Retry is inert and marked busy. */
  retrying?: boolean
  /** Any other action (a "clear filters" link), after Retry. */
  action?: ReactNode
  /** For a box too small to hold a sentence (a sparkline): error and empty show a `—` and carry the
   * label as the accessible name and the hover title. */
  compact?: boolean
  /** Error only: what failed to load, "Could not load {noun}" (see `common.couldNotLoad`). Default: bare. */
  noun?: string
  /** Pending only: the ghost's shape. Default `'bars'`. */
  ghost?: PlotGhostShape
}): ReactElement | null {
  const kind = resolveChartState(props.state)
  const retryLabel = useRetryLabel()
  const t = useMessages(common, charts)
  if (kind === null) return null
  const style = kind === 'pending' ? pendingStyle : kind === 'error' ? errorStyle : boxStyle
  // An error keeps the chart's height as a floor (the frame does not jump, `ssr-contract`) and may
  // grow past it rather than clip its action; its anatomy is top-aligned, so the room is plain
  // card below the content, not a block of text floating mid-card.
  const { height } = props
  const fit = (node: ReactElement): ReactElement =>
    height === 'content' && kind !== 'pending' ? (
      node
    ) : (
      <ChartBox
        height={height === 'content' ? undefined : height}
        {...(kind === 'error' && { className: growClass })}
      >
        {node}
      </ChartBox>
    )
  if (kind === 'pending')
    return fit(
      <output
        aria-label={t('charts.loadingChart')}
        aria-busy="true"
        className={stateClass}
        style={style}
      >
        {/* A sparkline's box is too small for bars: it ghosts a line, in the same tone as every ghost. */}
        <PlotGhost shape={props.ghost ?? (props.compact ? 'line' : 'bars')} />
      </output>,
    )
  const label =
    kind === 'error'
      ? toErrorMessage(props.state?.error, t('common.requestFailed'))
      : emptyLabel(props.state, t('charts.nothingPlotted'))
  const body = props.compact ? (
    <span aria-hidden="true">—</span>
  ) : (
    <>
      {kind === 'error' && (
        <span style={errorHeadStyle}>
          <span aria-hidden="true" data-basalt-status-dot="" style={dotStyle} />
          {t('common.couldNotLoad', props.noun ?? '')}
        </span>
      )}
      <span style={errorMessageStyle}>{label}</span>
      {kind === 'error' && props.onRetry !== undefined && (
        <RetryButton
          onClick={props.onRetry}
          retrying={props.retrying ?? false}
          label={retryLabel}
        />
      )}
      {props.action}
    </>
  )
  const name = props.compact ? { 'aria-label': label, title: label } : {}
  if (kind === 'error')
    return fit(
      <div
        role="alert"
        data-basalt-chart-state={kind}
        className={stateClass}
        style={style}
        {...name}
      >
        {body}
      </div>,
    )
  if (props.compact)
    return fit(
      <output data-basalt-chart-state={kind} className={stateClass} style={style} {...name}>
        {body}
      </output>,
    )
  // The § 6.11 empty tile inside the chart's own box: one ring, card radius, the title at `sm` 500
  // and a muted line, centred; the anatomy is plain HTML here, not `EmptyState`.
  // The live region holds the copy only; the action is its sibling, so a button is not announced.
  const { title, description } = splitEmptyCopy(label)
  return fit(
    <div data-basalt-chart-state={kind} className={stateClass} style={boxStyle}>
      <div data-basalt-empty-tile="" className={boxClasses.emptyTile} style={tileStyle}>
        <output className={boxClasses.emptyCopy}>
          <span className={boxClasses.emptyTitle}>{title}</span>
          {description !== undefined && <span className={boxClasses.emptyText}>{description}</span>}
        </output>
        {props.action !== undefined && <div>{props.action}</div>}
      </div>
    </div>,
  )
}
