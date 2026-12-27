/**
 * The breadcrumb strip's trail, drawn from `buildCrumbs`: the section as text, every ancestor a link,
 * the leaf last and not a link, one separator between each two. An ancestor in the nav is the nav's
 * own anchor (the router's `Link`); any other goes through the provider's `link`, a path string and
 * a `NavTarget` alike, so a click keeps the document. An ancestor is the way up, never the current
 * page: it carries no `aria-current`, and a plain click hands focus to main once the page it opens is in.
 * On a compact screen the one ancestor is a back chevron named by its label, so the leaf (the page's
 * title) takes the strip.
 */
import { Fragment } from 'react'
import type { MouseEvent, ReactElement, ReactNode } from 'react'
import { requestMainFocus } from '../../common/focus'
import { cn } from '../../core/cn'
import { AppLink } from '../../core/link'
import { navAnchor } from '../../router/nav/anchor'
import type { CrumbAncestor, CrumbTrail } from '../core/crumbs'

/** The crumb's own box is the target: `truncate` on the strip clips an overlay, so a coarse pointer gets padding its margin takes back. */
const LINK = 'focus-ring hover:text-foreground pointer-coarse:-m-3 pointer-coarse:p-3'

function handOffOnPlainClick(event: MouseEvent<HTMLAnchorElement>): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  requestMainFocus()
}

const BACK =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-ctrl pointer-coarse:-m-2.5 pointer-coarse:size-11'

function BackGlyph(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
      <path d="M10 4L6 8l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function Ancestor({ crumb, back }: { crumb: CrumbAncestor; back: boolean }): ReactElement {
  const className = cn(LINK, back && BACK)
  const content = back ? (
    <>
      <BackGlyph />
      <span className="sr-only">{crumb.label}</span>
    </>
  ) : (
    crumb.label
  )
  if (crumb.kind === 'nav') {
    const Anchor = navAnchor(crumb.item)
    return (
      // oxlint-disable-next-line react/static-components -- `navAnchor` is cached per item object: one stable component type
      <Anchor
        data-slot="page-breadcrumb-parent"
        data-basalt-hit=""
        className={className}
        onClick={handOffOnPlainClick}
      >
        {content}
      </Anchor>
    )
  }
  return (
    <AppLink
      href={crumb.href}
      data-slot="page-breadcrumb-parent"
      data-basalt-hit=""
      className={className}
      onClick={handOffOnPlainClick}
    >
      {content}
    </AppLink>
  )
}

const Separator = (): ReactElement => (
  <span aria-hidden="true" data-slot="page-breadcrumb-separator" className="shrink-0 text-faint">
    /
  </span>
)

export function Crumbs({
  trail,
  compact = false,
}: {
  trail: CrumbTrail
  compact?: boolean
}): ReactNode {
  const parts: ReactElement[] = []
  if (trail.section !== undefined) {
    parts.push(
      <span key="section" data-slot="page-breadcrumb-section">
        {trail.section}
      </span>,
    )
  }
  trail.ancestors.forEach((crumb, i) => {
    parts.push(<Ancestor key={`a${i}`} crumb={crumb} back={compact} />)
  })
  if (trail.leaf !== undefined) {
    parts.push(
      <span key="leaf" data-slot="page-breadcrumb-leaf">
        {trail.leaf}
      </span>,
    )
  }
  return parts.map((part, i) => (
    <Fragment key={part.key}>
      {/* A compact trail is the chevron and the leaf: the chevron needs no slash. */}
      {i > 0 && !compact && <Separator />}
      {part}
    </Fragment>
  ))
}
