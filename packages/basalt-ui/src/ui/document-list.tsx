import { useRef } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import { AppLink } from '../core/link'
import { page } from '../core/messages/page'
import { useMessages } from '../core/messages/use-messages'
import type { IconComponent, LinkHref } from '../core/ports'
import { Badge } from './badge'
import { Button } from './button'

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const documentListParts = ['recent-list', 'revision-list'] as const

/** The row both lists draw: a quiet surface that lights on hover and shows the keyboard ring. */
const ROW =
  'flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-ctrl px-2 py-1.5 text-start text-sm text-foreground outline-none select-none hover:bg-accent focus-ring focus-visible:-outline-offset-2 aria-[current=true]:bg-selected pointer-coarse:min-h-11'

/** One document the reader opened lately. */
export type RecentItem = {
  id: string
  /** The document's name: the row's accessible name. */
  label: string
  /** A muted line beside the name: its folder or kind. */
  sub?: string | undefined
  icon?: IconComponent | undefined
  /** When it was opened, printed as a relative time. */
  at?: Date | number | undefined
  /** The document's page: the row is a link through the installed `LinkComponent`; without it the row is a button calling `onOpen`. */
  href?: LinkHref | undefined
}

export type RecentListProps = {
  /** The list's accessible name. The host draws the visible heading. */
  label: string
  /** The documents opened last, newest first as the host gives them. With none, nothing renders. */
  items: readonly RecentItem[]
  /** The reader opens a row that has no `href`. */
  onOpen?(id: string): void
  /** How many rows show, from the first; 8 when absent. */
  limit?: number | undefined
  /** Layout only. */
  className?: string | undefined
}

/**
 * A bare list of the documents the reader opened last: icon, name, a muted line and the time. It
 * draws no title and no frame, and nothing at all when empty, so the host's heading and its own
 * empty state stay the host's. The order is the host's, newest first.
 *
 * @useWhen the reader wants to get back to the documents they opened last (a notes reader, a drawing app, a dashboard of saved views)
 * @neverWhen the rows are a feed of events (use EventList) or a titled card of rows that select nothing (use RowList)
 * @instead EventList, RowList
 *
 * @example
 * <RecentList label="Recently opened" items={opened} onOpen={open} />
 */
export function RecentList({
  label,
  items,
  onOpen,
  limit = 8,
  className,
}: RecentListProps): ReactElement | null {
  const f = useFormat()
  const shown = items.slice(0, Math.max(0, limit))
  if (shown.length === 0) return null
  return (
    <nav aria-label={label} data-slot="recent-list" className={className}>
      <ul className="flex flex-col gap-0.5">
        {shown.map((item) => {
          const Icon = item.icon
          const body = (
            <>
              {Icon !== undefined && (
                <Icon aria-hidden size={16} className="shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 truncate font-medium">{item.label}</span>
              {item.sub !== undefined && (
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{item.sub}</span>
              )}
              {item.at !== undefined && (
                <span className="ms-auto shrink-0 text-muted-foreground tabular-nums">
                  {f.relative(item.at)}
                </span>
              )}
            </>
          )
          return (
            <li key={item.id}>
              {item.href !== undefined ? (
                <AppLink href={item.href} className={ROW}>
                  {body}
                </AppLink>
              ) : (
                <button type="button" className={ROW} onClick={() => onOpen?.(item.id)}>
                  {body}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** The date style of a revision's stamp: the day and the time, short. */
const STAMP = 'short' as const

/** One saved revision of a document. */
export type Revision = {
  id: string
  /** When it was saved. */
  at: Date | number
  author?: string | undefined
  /** What changed, in the host's words. */
  summary?: string | undefined
  /** The host's word for its kind, for example "Auto-saved": drawn as a badge. */
  tag?: string | undefined
  /** This is the revision the document holds now: Restore is off while it is selected. */
  current?: boolean | undefined
}

export type RevisionListProps = {
  /** The list's accessible name. */
  label: string
  /** The saved revisions, newest first as the host gives them. */
  revisions: readonly Revision[]
  /** The id of the revision the host previews, or `null` when none is. */
  selectedId: string | null
  onSelect(id: string): void
  /** The reader restores the selected revision. Without it no Restore button is drawn. */
  onRestore?(id: string): void
  /** Layout only. */
  className?: string | undefined
}

/**
 * A bare list of the saved revisions of one document, with one Restore button for the selected one when the host restores.
 * A row shows the date, the relative time, the author, a summary and a tag; the arrow keys move
 * the selection. It draws no preview: the host shows the selected revision beside it.
 *
 * @useWhen the reader browses the saved revisions of one document and restores one
 * @neverWhen the rows are a feed of events (use EventList) or the reader only jumps to documents (use RecentList)
 * @instead RecentList, EventList
 *
 * @example
 * <RevisionList label="Revisions" revisions={saved} selectedId={id} onSelect={setId} onRestore={restore} />
 */
export function RevisionList({
  label,
  revisions,
  selectedId,
  onSelect,
  onRestore,
  className,
}: RevisionListProps): ReactElement {
  const f = useFormat()
  const t = useMessages(page)
  const rows = useRef<(HTMLButtonElement | null)[]>([])
  const selected = revisions.find((revision) => revision.id === selectedId)
  const stop = selected === undefined ? 0 : revisions.indexOf(selected)
  const move = (event: KeyboardEvent, from: number): void => {
    const last = revisions.length - 1
    const to =
      event.key === 'ArrowDown'
        ? Math.min(from + 1, last)
        : event.key === 'ArrowUp'
          ? Math.max(from - 1, 0)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : undefined
    if (to === undefined) return
    event.preventDefault()
    const revision = revisions[to]
    if (revision === undefined) return
    rows.current[to]?.focus()
    onSelect(revision.id)
  }
  return (
    <div data-slot="revision-list" className={cn('flex min-w-0 flex-col gap-2', className)}>
      <ul aria-label={label} className="flex flex-col gap-0.5">
        {revisions.map((revision, index) => (
          <li key={revision.id}>
            <button
              type="button"
              ref={(node) => {
                rows.current[index] = node
              }}
              tabIndex={index === stop ? 0 : -1}
              aria-current={revision.id === selectedId ? 'true' : undefined}
              className={cn(ROW, 'flex-wrap items-baseline')}
              onClick={() => onSelect(revision.id)}
              onKeyDown={(event) => move(event, index)}
            >
              <span className="font-medium tabular-nums">{f.dateTime(revision.at, STAMP)}</span>
              <span className="text-muted-foreground">{f.relative(revision.at)}</span>
              {revision.tag !== undefined && <Badge className="ms-auto">{revision.tag}</Badge>}
              {(revision.author !== undefined || revision.summary !== undefined) && (
                <span className="basis-full min-w-0 truncate text-muted-foreground">
                  {[revision.author, revision.summary].filter(Boolean).join(' · ')}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {onRestore !== undefined && (
        <Button
          variant="secondary"
          disabled={selected === undefined || selected.current === true}
          onClick={() => selected !== undefined && onRestore(selected.id)}
        >
          {t('page.restore')}
        </Button>
      )}
    </div>
  )
}
