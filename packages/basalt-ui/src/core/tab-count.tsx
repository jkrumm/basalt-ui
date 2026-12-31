import type { ReactElement } from 'react'
import { cn } from './cn'
import { countText, useFormat } from './format'

/** A tab's count, shared by `TabsTrigger` and `PageBar`'s link tabs. Above `max` it reads `99+`, a screen reader still gets the number. */
export function TabCount({
  count,
  max,
  attention,
}: {
  count: number
  max?: number | undefined
  attention?: boolean | undefined
}): ReactElement {
  const numbers = useFormat()
  return (
    <span
      data-badge="count"
      data-attention={attention === true ? '' : undefined}
      className={cn(
        'text-xs font-normal tabular-nums',
        attention === true ? 'text-bad' : 'text-muted-foreground',
      )}
    >
      {max !== undefined && count > max ? (
        <>
          <span aria-hidden="true">{countText(count, numbers, max)}</span>
          <span className="sr-only">{numbers.number(count)}</span>
        </>
      ) : (
        numbers.number(count)
      )}
    </span>
  )
}
