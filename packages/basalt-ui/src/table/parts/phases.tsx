/**
 * The phase arms of the table body (docs/v3/concepts/data-table.md sections 3 and 6; I20): every
 * phase draws inside the same table, so the head, the column widths and the root stay put. A
 * loading table is skeleton rows sized by kind, an error with no rows is one row inside `tbody`
 * with Retry, and an empty table is one row with its cause.
 */
/* oxlint-disable jsx-a11y/prefer-tag-over-role -- explicit roles keep the table a table under CSS projection (concept section 6, Roselli) */
import { useContext } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../../core/cn'
import { HostTitleContext } from '../../core/could-not-load'
import type { FrameArm } from '../../core/frame-arm'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { OfflineLine } from '../../core/offline-line'
import { RetryElsewhere, useRetryRole } from '../../core/retry-owner'
import { table } from '../../core/messages/table'
import { AppLink } from '../../core/link'
import type { CardAction, ResolvedPhase } from '../../core/phase'
import { Button, buttonVariants } from '../../ui/button'
import { Skeleton } from '../../ui/skeleton'
import { TableCell, TableRow } from '../../ui/table'
import type { TableModel } from '../use-data-table'
import { TickSkeleton } from './tick-column'
import { alignProps, pinEdge, pinStyle, tierAttributes, visibleColumns } from './head'
import { RowNumberCell } from './row-number'
import { ErrorDot } from '../../core/error-dot'

/** Skeleton rows of a table that has shown none yet; once it has, the loading arm keeps the last height. */
export const SKELETON_ROWS = 6

/** The bar width of a kind: text runs long, figures and badges short, `actions` nothing. */
const BAR: Record<string, string> = {
  entity: 'w-2/3',
  text: 'w-3/4',
  status: 'w-16',
  spark: 'w-full',
  actions: 'hidden',
}

export function barClass(kind: string): string {
  return BAR[kind] ?? 'w-12'
}

/**
 * Columns the phase rows span: every column the narrowest table tier draws, plus the tick column. A
 * priority 3 column is `display: none` below its tier and so is no column of the grid there; a cell
 * spanning past the real columns opens phantom auto columns that take width from the flexible one
 * and move the head. A wider tier leaves the priority 3 columns past the row's end, empty.
 */
function span<T>(model: TableModel<T>): number {
  const narrow = visibleColumns(model.specs, model.plan.columns).filter(
    ({ planned }) => planned.priority !== 3,
  )
  return narrow.length + model.lead.cols
}

/** The priority 3 columns a wider tier draws past the narrow ones: the message row's filler spans them. */
const wideSpan = <T,>(model: TableModel<T>): number =>
  visibleColumns(model.specs, model.plan.columns).filter(({ planned }) => planned.priority === 3)
    .length

export function LoadingRows<T>({ model }: { model: TableModel<T> }): ReactElement {
  const columns = visibleColumns(model.specs, model.plan.columns)
  const offset = model.lead.cols + 1
  return (
    <>
      {Array.from({ length: model.skeletonRows ?? SKELETON_ROWS }, (_, row) => (
        <TableRow key={row} role="row" data-slot="table-row" data-skeleton="">
          {model.selection !== undefined && <TickSkeleton />}
          <RowNumberCell model={model} />
          {columns.map(({ spec, planned }, index) => {
            const { numeric, className } = alignProps(spec)
            return (
              <TableCell
                key={spec.id}
                role="cell"
                aria-colindex={index + offset}
                data-kind={spec.kind}
                data-align={spec.align}
                {...tierAttributes(planned, model.detailListed)}
                {...pinEdge(planned)}
                style={pinStyle(planned)}
                numeric={numeric}
                className={className}
              >
                <Skeleton className={`${barClass(spec.kind)} ${numeric ? 'ml-auto' : ''}`} />
              </TableCell>
            )
          })}
        </TableRow>
      ))}
    </>
  )
}

/** The inset above a framed message: a body under 192 px has no room for the deep one above a Retry. */
export const framedInset = (fit: number): 'pt-2' | 'pt-8' => (fit < 192 ? 'pt-2' : 'pt-8')

/** One full-width row carrying a message and an optional button; the body of every non-row arm. */
function MessageRow<T>({
  model,
  slot,
  fit,
  children,
}: {
  model: TableModel<T>
  slot: 'table-error' | 'table-empty' | 'table-offline'
  /** A frame's body height: the row fills what the head leaves of it, instead of its own 96 px. */
  fit?: number | undefined
  children: ReactNode
}): ReactElement {
  const wide = wideSpan(model)
  return (
    <TableRow role="row" data-slot="table-row">
      <TableCell
        role="cell"
        aria-colindex={1}
        data-message=""
        colSpan={span(model)}
        style={
          fit === undefined
            ? undefined
            : { height: `calc(${fit}px - var(--basalt-table-row-h, var(--basalt-row-h)))` }
        }
        // A frame's body is tall (its rows' worth), so the message sits near the head, in view, not at the
        // middle of a box that can fall under the fold; a table of its own centres in its short row.
        // As a phone card the cell is a block, where `height` would hold it under its message: `min-h-max` does not.
        className={cn(
          'h-24 text-center whitespace-normal text-muted-foreground',
          fit !== undefined && 'min-h-max align-top',
        )}
      >
        {/* The row is as wide as the table: the message is centred across every column the tier draws, not across
            the narrow ones the cell spans (-ms-4 undoes the first cell's start padding). */}
        <div
          data-slot={slot}
          role={slot === 'table-error' ? 'alert' : undefined}
          className={cn(
            'flex w-[100cqw] max-w-[100cqw] -ms-4 flex-col items-center gap-2 px-4',
            fit !== undefined && framedInset(fit),
          )}
        >
          {children}
        </div>
      </TableCell>
      {wide > 0 && <TableCell aria-hidden="true" colSpan={wide} data-priority="3" />}
    </TableRow>
  )
}

type ErrorPhase = Extract<ResolvedPhase, { tag: 'error' }>

/** The error arm's words and its Retry, drawn alike inside the table's row and a board or gallery's own frame. */
export function ErrorContent<T>({
  model,
  phase,
  retry,
}: {
  model: TableModel<T>
  phase?: ErrorPhase
  /** A caught render error resets through here when the phase has no retry of its own. */
  retry?: () => void
}): ReactElement {
  const t = useMessages(table, common)
  const run = phase?.retry ?? retry
  const host = useContext(HostTitleContext)
  const name = host?.trim() || model.label.trim()
  const { owner: showRetry, ownerName } = useRetryRole(run, name)
  const text =
    phase?.kind === 'forbidden'
      ? t('table.forbidden')
      : phase?.kind === 'not-found'
        ? t('table.notFound')
        : model.errorTitle?.trim() ||
          (name ? t('common.couldNotLoad', name) : t('common.error.default'))
  return (
    <>
      <span className="inline-flex max-w-full items-center gap-1.5">
        <ErrorDot />
        <span className="text-foreground">{text}</span>
      </span>
      {phase?.message !== undefined && phase.kind === undefined && <span>{phase.message}</span>}
      {run !== undefined &&
        (showRetry ? (
          <Button size="sm" onClick={run}>
            {t('common.retry')}
          </Button>
        ) : (
          <RetryElsewhere ownerName={ownerName} />
        ))}
    </>
  )
}

export function ErrorRow<T>({
  model,
  phase,
  retry,
  fit,
}: {
  model: TableModel<T>
  phase?: ErrorPhase
  retry?: () => void
  fit?: number
}): ReactElement {
  return (
    <MessageRow model={model} slot="table-error" fit={fit}>
      <ErrorContent
        model={model}
        {...(phase !== undefined && { phase })}
        {...(retry !== undefined && { retry })}
      />
    </MessageRow>
  )
}

/** A query paused for lack of a connection, with no rows: the shared Offline line, not skeletons. */
export function OfflineRow<T>({ model }: { model: TableModel<T> }): ReactElement {
  return (
    <MessageRow model={model} slot="table-offline">
      <OfflineLine />
    </MessageRow>
  )
}

/** The empty arm's cause and its one action, drawn alike inside the table's row and a board or gallery's own frame. */
export function EmptyContent({
  cause,
  action,
  reset,
}: {
  cause: string
  action?: CardAction
  reset?: () => void
}): ReactElement {
  const t = useMessages(table, common)
  return (
    <>
      <span>{cause}</span>
      {reset !== undefined && (
        <Button size="sm" onClick={reset}>
          {t('common.clearFilters')}
        </Button>
      )}
      {reset === undefined &&
        action !== undefined &&
        ('href' in action ? (
          <AppLink
            href={action.href}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            {action.label}
          </AppLink>
        ) : (
          <Button size="sm" onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
    </>
  )
}

export function EmptyRow<T>({
  model,
  cause,
  action,
  reset,
  fit,
}: {
  model: TableModel<T>
  cause: string
  action?: CardAction
  reset?: () => void
  fit?: number
}): ReactElement {
  return (
    <MessageRow model={model} slot="table-empty" fit={fit}>
      <EmptyContent
        cause={cause}
        {...(action !== undefined && { action })}
        {...(reset !== undefined && { reset })}
      />
    </MessageRow>
  )
}

/** The arm a frame hands its table (`core/frame-arm`): the same error or empty row the table draws for itself. */
export function FrameArmRow<T>({
  model,
  frame,
}: {
  model: TableModel<T>
  frame: FrameArm
}): ReactElement {
  const { arm, height } = frame
  if (arm.tag === 'error') return <ErrorRow model={model} phase={arm} fit={height} />
  return (
    <EmptyRow
      model={model}
      cause={arm.empty.cause}
      fit={height}
      {...(arm.empty.action !== undefined && { action: arm.empty.action })}
      {...(arm.empty.filtered !== undefined && { reset: arm.empty.filtered.reset })}
    />
  )
}
