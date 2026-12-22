import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { ErrorDot } from '../core/error-dot'
import { home } from '../core/messages/home'
import { common } from '../core/messages/common'
import { useMessages } from '../core/messages/use-messages'
import { OfflineLine } from '../core/offline-line'
import { resolveFrame, retryOf as retryOfRefetch } from '../core/phase'
import type { Empty } from '../core/phase'
import type { Phase, QueryStateLike } from '../core/ports'
import { buttonVariants } from '../ui/button'
import { Skeleton } from '../ui/skeleton'
import { EmptyState } from './empty-state'
import { errorCause, RETRY_KEY } from './error-cause'

/**
 * A TanStack query result also carries `fetchStatus`; `QueryStateLike` does not name it, so it is
 * read here as an optional extra. A `paused` fetch with no data is the offline case.
 */
type QueryResultLike = QueryStateLike & {
  fetchStatus?: 'fetching' | 'paused' | 'idle'
}

export type QueryStateProps = {
  /** A `Phase` or the app's query object, as every frame takes it. */
  phase: Phase | QueryStateLike
  /** The measured-empty state, read by the frame rule: once the query settled, `when(data)` decides; a `filtered` empty holds; array data is empty at length 0. Object data with no `when` does not hold it. */
  empty?: Empty | null
  /**
   * `page` for a route body, `section` for a region in a card or panel.
   *
   * @default 'page'
   */
  tier?: 'page' | 'section'
  /**
   * The noun the default error line names: "Could not load <label>" (a capitalised one quoted); ignored for a 403 or 404,
   * which keep their own line.
   */
  label?: string
  /** Replaces the default rows while loading: a skeleton in the loaded shape. */
  skeleton?: ReactNode
  /** Rendered when there is data worth showing. */
  children?: ReactNode
}

const ACTION = buttonVariants({ variant: 'secondary', size: 'sm' })

const isQueryResult = (phase: QueryStateProps['phase']): phase is QueryResultLike =>
  typeof phase === 'object' && 'isPending' in phase

const retryOf = (phase: QueryStateProps['phase']): (() => void) | undefined => {
  if (!isQueryResult(phase) || phase.refetch === undefined) return undefined
  return retryOfRefetch(phase.refetch)
}

/** The loading default: rows, since the wrapper cannot know the loaded shape. */
function LoadingRows({ tier, label }: { tier: 'page' | 'section'; label: string }): ReactElement {
  return (
    <output aria-label={label} aria-busy="true" className="flex min-w-0 flex-col gap-2">
      {Array.from({ length: tier === 'page' ? 6 : 3 }, (_, i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
    </output>
  )
}

function Notice({
  tier,
  alert,
  children,
}: {
  tier: 'page' | 'section'
  alert: boolean
  children: ReactNode
}): ReactElement {
  const className = cn(
    'flex min-w-0 flex-col items-center gap-2 text-center',
    tier === 'page' ? 'px-6 py-16' : 'px-5 py-8',
  )
  return alert ? (
    <div role="alert" className={className}>
      {children}
    </div>
  ) : (
    <output className={className}>{children}</output>
  )
}

/**
 * The one wrapper a page puts around an async result. It owns the branch precedence, which is the
 * point: loading, then error, then empty, then the data. A failed query never reads as "nothing
 * here", a failed refetch over saved data keeps the data and says it is old, and a fetch paused
 * for lack of a connection, with nothing to show, reads Offline instead of spinning forever.
 *
 * A 403 or 404 on the error picks the forbidden or not-found line, and forbidden offers no retry.
 *
 * @useWhen a page or region renders the result of one query and must tell loading, failure, offline and empty apart
 * @neverWhen the container is a frame that already takes `phase` (`StatCard`, `ChartCard`) or the data is synchronous
 * @instead StatCard, DataPanel, ChartCard
 *
 * @example
 * <QueryState
 *   phase={runs}
 *   empty={runs.data?.length === 0 ? { cause: 'No runs match. Widen the dates.' } : null}
 * >
 *   {runs.data !== undefined && <RunTable rows={runs.data} />}
 * </QueryState>
 */
export function QueryState({
  phase,
  empty,
  tier = 'page',
  label,
  skeleton,
  children,
}: QueryStateProps): ReactElement {
  const t = useMessages(home, common)
  const offline = isQueryResult(phase) && phase.isPending && phase.fetchStatus === 'paused'
  const resolved = offline ? null : resolveFrame({ phase, empty }, 'QueryState')
  const tag = resolved === null ? 'offline' : resolved.tag
  const retryBtn = (retry: (() => void) | undefined): ReactNode =>
    retry === undefined ? null : (
      <button type="button" data-slot="query-state-retry" className={ACTION} onClick={retry}>
        {t(RETRY_KEY)}
      </button>
    )

  let body: ReactNode
  if (resolved === null) {
    body = (
      <Notice tier={tier} alert={false}>
        <OfflineLine />
      </Notice>
    )
  } else if (resolved.tag === 'loading') {
    body = skeleton ?? <LoadingRows tier={tier} label={t('common.loading')} />
  } else if (resolved.tag === 'error') {
    const { kind, message, retry } = resolved
    const { key, detail } = errorCause(kind, message)
    const noun = label?.trim()
    const line = noun && kind === undefined ? t('common.couldNotLoad', noun) : t(key)
    body = (
      <Notice tier={tier} alert>
        <p className="m-0 flex max-w-full items-center gap-2 text-sm text-foreground">
          <ErrorDot />
          <span className="min-w-0">{line}</span>
        </p>
        {detail !== undefined && <p className="m-0 text-xs text-muted-foreground">{detail}</p>}
        {retryBtn(retry)}
      </Notice>
    )
  } else if (resolved.tag === 'empty') {
    const { cause, action, filtered } = resolved.empty
    body =
      filtered !== undefined ? (
        <EmptyState cause={cause} tier={tier} filtered={filtered} />
      ) : (
        <EmptyState cause={cause} tier={tier} {...(action !== undefined && { action })} />
      )
  } else if (resolved.tag === 'stale' && resolved.refreshFailed) {
    body = (
      <div className="flex min-w-0 flex-col gap-3">
        <output
          data-slot="query-state-banner"
          className="flex items-center justify-between gap-3 rounded-inset bg-warn-tint px-3 py-2 text-sm text-foreground"
        >
          <span>{t('home.refreshFailed')}</span>
          {retryBtn(retryOf(phase))}
        </output>
        {children}
      </div>
    )
  } else {
    body = children
  }

  return (
    <div data-slot="query-state" data-phase={tag} className="min-w-0">
      {body}
    </div>
  )
}
