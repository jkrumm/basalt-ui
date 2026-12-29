/**
 * The frame `ChartCard` is drawn on: the card surface, the header band, the inset, the phase arms
 * and the footer, with the classes of `ui/card` and `StatCard` so the two read as one family.
 *
 * It is written here, not imported, because `ui/card` pulls `@base-ui/react/use-render` (the `Card`
 * polymorphism) and `./charts` reaches no Base UI (`check-dist-layering`). Everything else it needs
 * is Base-UI-free: `cn`, `resolvePhase`, `PhaseBoundary`, `DeltaBadge`.
 */
import type { ReactElement, ReactNode } from 'react'
import { common } from '../../core/messages/common'
import { useMessages } from '../../core/messages/use-messages'
import { cn } from '../../core/cn'
import { AppLink } from '../../core/link'
import { OfflineLine } from '../../core/offline-line'
import { keptOf } from '../../core/phase'
import type { Empty, ResolvedPhase } from '../../core/phase'
import { PhaseBoundary } from '../../core/phase-boundary'
import { useRetryLabel } from '../../core/retry-label'
import type { BoxSlot } from '../../core/ports'
import { ErrorDot } from '../../core/error-dot'

/** The card surface (`cardVariants({ flush: true })` of `ui/card`, which this closure cannot import). */
export const SURFACE =
  'flex flex-col overflow-clip rounded-card bg-card-face p-0 text-foreground shadow-card data-open:bg-accent [--basalt-card-edge:1rem] @max-regular:[--basalt-card-edge:0.75rem] [--basalt-card-gutter:calc(var(--radius-card)_-_var(--radius-inset))] [--basalt-card-inset-x:calc(var(--basalt-card-edge)_-_var(--basalt-card-gutter))] [--basalt-card-region-x:var(--basalt-card-inset-x)]'

const ACTION =
  'relative inline-flex h-6 items-center rounded-ctrl bg-secondary px-2 text-xs font-medium text-foreground shadow-raised hover:bg-accent focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11'

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

const ERROR_KEY = {
  forbidden: 'common.error.forbidden',
  'not-found': 'common.error.notFound',
  default: 'common.error.default',
} as const

function ErrorArm({
  resolved,
  retry,
  caught = false,
  title,
}: {
  resolved?: Extract<ResolvedPhase, { tag: 'error' }>
  retry?: (() => void) | undefined
  caught?: boolean
  /** The card's title: the default text names it ("Could not load “Revenue”."). */
  title?: string | undefined
}): ReactElement {
  const t = useMessages(common)
  const kind = resolved?.kind
  const message = resolved?.message
  // A card is read alone, in its own shot and in its own corner of the page: it holds its own Retry
  // even when a group beside it runs the same `refetch`.
  const run = retry ?? resolved?.retry
  const retryLabel = useRetryLabel()
  return (
    <div
      role="alert"
      data-phase={caught ? 'error' : undefined}
      className="flex h-full min-h-24 flex-col items-center justify-start gap-2 px-(--basalt-card-edge) py-3 text-center"
    >
      <p className="text-sm text-foreground">
        <span className="inline-flex max-w-full items-center gap-1.5">
          <ErrorDot />
          {kind === undefined && title?.trim()
            ? t('common.couldNotLoad', title)
            : t(ERROR_KEY[kind ?? 'default'])}
        </span>
      </p>
      {message !== undefined && kind === undefined && (
        <p className="text-xs text-muted-foreground">{message}</p>
      )}
      {run !== undefined && (
        <button type="button" className={ACTION} onClick={run}>
          {retryLabel}
        </button>
      )}
    </div>
  )
}

function OfflineArm(): ReactElement {
  return (
    <output
      data-slot="chart-offline"
      className="flex h-full min-h-24 flex-col items-center justify-center px-(--basalt-card-edge) py-3 text-center"
    >
      <OfflineLine />
    </output>
  )
}

function EmptyArm({ empty }: { empty: Empty }): ReactElement {
  const t = useMessages(common)
  const { cause, action, filtered } = empty
  return (
    <div className="flex h-full min-h-24 flex-col items-center justify-start gap-2 px-(--basalt-card-edge) py-3 text-center">
      <p className="text-sm text-muted-foreground">{cause}</p>
      {filtered !== undefined ? (
        <button type="button" className={ACTION} onClick={filtered.reset}>
          {t('common.clearFilters')}
        </button>
      ) : (
        action !== undefined &&
        ('href' in action ? (
          <AppLink href={action.href} className={ACTION}>
            {action.label}
          </AppLink>
        ) : (
          <button type="button" className={ACTION} onClick={action.onClick}>
            {action.label}
          </button>
        ))
      )}
    </div>
  )
}

/** The loading plot: one block over a label row, in the box the chart will fill. */
export function PlotSkeleton(): ReactElement {
  return (
    <div data-slot="chart-skeleton" aria-hidden="true" className="flex h-full flex-col gap-1">
      <div className={cn(BAR, 'flex-1')} />
      <div className="flex h-3 shrink-0 justify-between">
        <div className={cn(BAR, 'w-10')} />
        <div className={cn(BAR, 'w-10')} />
        <div className={cn(BAR, 'w-10')} />
      </div>
    </div>
  )
}

/** Calls the box slot as a component, so a throw lands in `SlotBoundary` and a hook in the slot is the slot's own. */
export function Slot({ chart, phase }: { chart: BoxSlot; phase: 'ready' | 'stale' }): ReactNode {
  return chart({ height: 'fill', phase })
}

/** Catches a throwing slot where it is drawn: the error arm, whose Retry runs the slot again. */
export function SlotBoundary({
  title,
  children,
}: {
  title: string | undefined
  children: ReactNode
}): ReactElement {
  return (
    <PhaseBoundary fallback={({ reset }) => <ErrorArm retry={reset} caught title={title} />}>
      {children}
    </PhaseBoundary>
  )
}

export type PhaseBoxProps = {
  /** The card's title: a failed card's default text names it. */
  title?: string | undefined
  resolved: ResolvedPhase
  /** `undefined` when the card is a Suspense fallback: there is no chart to call. */
  chart: BoxSlot | undefined
  className: string
  /** A floor over the box's height class: stacked panes grow the box to hold each pane's floor. */
  minHeight?: string | undefined
  /** The caller passed a `phase`: a ready box then prints `data-phase` too, since only a phase takes a forced state. */
  phased: boolean
}

/**
 * The chart box: one clipping box whose height the card chose (grown to a stretched grid row), holding the skeleton, the
 * offline line, the error arm, the empty arm or the chart. The slot is called only in `ready` and `stale`; whatever it
 * draws is clipped, so a taller chart cannot move the card.
 */
export function PhaseBox({
  resolved,
  chart,
  className,
  title,
  minHeight,
  phased,
}: PhaseBoxProps): ReactElement {
  const t = useMessages(common)
  const phase = resolved.tag === 'stale' ? 'stale' : 'ready'
  return (
    <div
      data-slot="chart-box"
      data-phase={phased || resolved.tag !== 'ready' ? resolved.tag : undefined}
      aria-busy={resolved.tag === 'loading' || undefined}
      className={cn('relative flex min-h-0 min-w-0 flex-col overflow-clip', className)}
      style={minHeight === undefined ? undefined : { minHeight }}
    >
      {resolved.tag === 'loading' && <PlotSkeleton />}
      {resolved.tag === 'offline' && <OfflineArm />}
      {resolved.tag === 'error' && <ErrorArm resolved={resolved} title={title} />}
      {resolved.tag === 'empty' && <EmptyArm empty={resolved.empty} />}
      {resolved.body && chart !== undefined && (
        <>
          <SlotBoundary title={title}>
            <div className="min-h-0 flex-1 [&>[data-basalt-chart]]:h-full">
              <Slot chart={chart} phase={phase} />
            </div>
          </SlotBoundary>
          {resolved.tag === 'stale' && keptOf(resolved) === undefined && (
            <output className="absolute top-0 right-0 rounded-chip bg-card-face px-1.5 text-micro text-muted-foreground">
              {resolved.refreshFailed ? t('common.refreshFailed') : t('common.updating')}
            </output>
          )}
        </>
      )}
    </div>
  )
}
