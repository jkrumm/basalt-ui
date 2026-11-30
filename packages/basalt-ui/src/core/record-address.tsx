/**
 * The address of a record on a surface that draws no link of it (a gallery or board card): a hidden
 * anchor the context menu reads, so the app's router resolves the URL.
 */
import type { ReactElement } from 'react'
import { AppLink } from './link'
import type { NavTarget } from './ports'
import { elementTarget } from './standard-actions'

export function RecordAddress({
  href,
  name,
}: {
  href: string | NavTarget | undefined
  name: string
}): ReactElement | null {
  if (href === undefined) return null
  return (
    <span hidden data-record-address="">
      <AppLink href={href}>{name}</AppLink>
    </span>
  )
}

/**
 * The address in the hidden anchor of this record's own surface. Direct children only: a scope may
 * be a container that holds other records' links.
 */
export function recordUrl(scope: Element | null | undefined): string | undefined {
  return elementTarget(scope?.querySelector(':scope > [data-record-address] > a') ?? null).url
}
