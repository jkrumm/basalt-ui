/**
 * The head's word on kept data: how old it is and why no newer one came, one line in the title row, so
 * the card keeps its height. A native popover holds the whole cause (`./charts` draws this too).
 */
import { useId } from 'react'
import type { ReactElement } from 'react'
import { cn } from './cn'
import { useFormat } from './format'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'
import type { Kept } from './phase'
import { useNow } from './use-now'

const AGE_MS = 30_000

export function KeptNote({ kept, className }: { kept: Kept; className?: string }): ReactElement {
  const t = useMessages(common)
  const f = useFormat()
  const now = useNow(AGE_MS)
  const id = useId()
  const anchor = `--kept-note-${id.replace(/[^\w-]/g, '')}`
  const { dataAt, message } = kept
  const age = dataAt === undefined ? undefined : f.relative(dataAt, now, { style: 'short' })
  const said = t(kept.refreshFailed ? 'common.refreshFailed' : 'common.updating')
  return (
    <span
      data-slot="card-kept"
      className={cn('relative ml-auto flex min-w-20 shrink-[999]', className)}
    >
      <output className="sr-only">{said}</output>
      <button
        type="button"
        popoverTarget={id}
        style={{ anchorName: anchor }}
        className="relative flex h-4 min-w-0 flex-1 items-center gap-1.5 rounded-chip border-0 bg-transparent p-0 text-xs leading-4 text-muted-foreground focus-ring after:absolute after:inset-0 pointer-coarse:after:-inset-y-3"
      >
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-warn" />
        <span className="sr-only">{said}</span>
        {age !== undefined && (
          // The server's clock and the browser's differ by the time the page took.
          <span suppressHydrationWarning className="shrink-0 whitespace-nowrap tabular-nums">
            {age}
          </span>
        )}
        {age !== undefined && message !== undefined && <span aria-hidden="true">·</span>}
        {message !== undefined && <span className="min-w-0 truncate">{message}</span>}
      </button>
      <span
        id={id}
        popover="auto"
        style={{ positionAnchor: anchor }}
        className="w-max max-w-[min(20rem,calc(100vw-2rem))] rounded-ctrl border border-border bg-popover p-3 text-start text-sm font-normal whitespace-normal text-muted-foreground shadow-overlay [overflow-wrap:anywhere] supports-[position-area:bottom]:m-2 supports-[position-area:bottom]:[position-area:bottom_span-left] supports-[position-area:bottom]:[position-try-fallbacks:flip-inline,flip-block,bottom]"
      >
        <span className="block text-foreground">{said}</span>
        {dataAt !== undefined && (
          <span suppressHydrationWarning className="mt-1 block tabular-nums">
            {f.dateTime(dataAt)}
          </span>
        )}
        {message !== undefined && <span className="mt-1 block">{message}</span>}
      </span>
    </span>
  )
}
