/**
 * A bar's breadcrumb claim, as a shell reads it.
 */
import type { MouseEvent, ReactElement } from 'react'
import { requestMainFocus } from '../common/focus'
import { isPlainClick } from '../common/plain-click'
import { AppLink } from '../core/link'
import type { LinkHref } from '../core/ports'
import type { PageBarProps } from './contract'

type Parent = { label: string; href: LinkHref }

/** A click the browser would follow in this document: main takes focus once the page it opens is in. */
function handOffOnPlainClick(event: MouseEvent<HTMLAnchorElement>): void {
  if (isPlainClick(event)) requestMainFocus()
}

/** `parent` as a list, nearest last. */
export function parentList(parent: PageBarProps['parent']): Parent[] {
  return [parent ?? []].flat()
}

/**
 * The breadcrumb a bar claims for a shell's header: the parents, then the leaf. Internal:
 * the shell draws this element as is, and the parent is a link through the provider's `link` for a
 * path string and a `NavTarget` alike, so a click navigates in the router and keeps the document.
 * The parent is the way up, never the current page (the adapter marks a link current only on an
 * exact match), and the leaf it replaces takes focus with it, so a click asks the shell to hand
 * focus to main.
 */
export function PageCrumb({
  title,
  parent,
}: {
  title: string
  parent?: PageBarProps['parent'] | undefined
  /** Read off this element by a shell that draws its own trail; the element draws the same either way. */
  parentOnly?: boolean | undefined
}): ReactElement {
  return (
    <>
      {parentList(parent).map((up, i) => (
        <AppLink
          key={i}
          href={up.href}
          data-slot="page-breadcrumb-parent"
          data-basalt-hit=""
          className="focus-ring hover:text-foreground"
          onClick={handOffOnPlainClick}
        >
          {up.label}
        </AppLink>
      ))}
      <span data-slot="page-breadcrumb-leaf">{title}</span>
    </>
  )
}
