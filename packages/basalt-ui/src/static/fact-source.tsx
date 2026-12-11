import type { ReactElement } from 'react'
import type { SiteLink } from './types'

/** Where a published number comes from: one small line under it, a link unless `plain`. */
export function FactSource({
  source,
  plain = false,
}: {
  source: SiteLink | undefined
  plain?: boolean
}): ReactElement | null {
  if (source === undefined) return null
  if (plain) return <p className="text-sm text-muted-foreground">{source.label}</p>
  return (
    <p className="text-sm">
      <a
        href={source.href}
        className="focus-ring rounded-chip text-muted-foreground underline underline-offset-2 hover:text-foreground"
      >
        {source.label}
      </a>
    </p>
  )
}
