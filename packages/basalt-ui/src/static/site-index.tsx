import { Fragment } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { pickDataAttributes } from '../common/props'
import type { DataAttributes } from '../common/props'
import type { Slot } from './types'

export type SiteIndexProps = {
  /** The `SiteIndexGroup`s. The preview of the first group's first row is open at rest. */
  children: Slot
  /** The row whose preview is open at rest is also highlighted and marked `data-active`, once the list scrolls into view. */
  markResting?: boolean
  className?: string
}

export type SiteIndexGroupProps = {
  /** The group's heading. */
  label: Slot
  /** The `SiteIndexRow`s. */
  children: Slot
  /** The heading level of the label: 2 under the page's `h1`, 3 under a section heading. Default 3. */
  headingLevel?: 2 | 3
  className?: string
}

export type SiteIndexRowProps = DataAttributes & {
  /** Where the row goes. It also makes the preview's id, so give each row its own. */
  href: string
  title: string
  /** One line under the title. */
  line?: Slot
  /** One short fact on the right: a state, a version, a number. */
  fact?: Slot
  /** A nested row, indented under the one before it. */
  child?: boolean
  /** Sets the title as a heading of this level; without it the title is a link alone. */
  headingLevel?: 3 | 4 | 5
  /** A picture or a clip at the head of the preview, edge to edge. */
  media?: Slot
  /** The preview: it is in the HTML from the start. Without it the row is a link alone. */
  children?: Slot
  className?: string
}

/**
 * A dense list whose rows open a preview: beside the list, level with the row and one at a time,
 * where the list is at least 56rem wide and the pointer is fine; otherwise under the row, by a button.
 * Every preview is in the HTML, so a reader without script and a search engine get it. `siteScript()`
 * opens a preview by hover or focus and runs the buttons; without it the first preview shows and each
 * row still links. `markResting` highlights the row open at rest and marks it `data-active`, for a
 * preview that moves; a row takes `headingLevel`, `media` and `data-*` keys.
 *
 * @useWhen a page lists projects or products and a reader should look into one without leaving the list
 * @neverWhen the entries are dated posts (use `SitePostList`) or the rows are app records (use `DataTable`)
 * @instead SitePostList
 *
 * @example
 * <SiteIndex>
 *   <SiteIndexGroup label="Products">
 *     <SiteIndexRow href="/projects/alpha" title="Alpha" line="A queue for agents." fact="v2.1">
 *       <p>What Alpha is, a picture, its links.</p>
 *     </SiteIndexRow>
 *   </SiteIndexGroup>
 * </SiteIndex>
 */
export function SiteIndex({ children, markResting, className }: SiteIndexProps): ReactElement {
  return (
    <div
      data-slot="site-index"
      data-basalt-index=""
      data-basalt-index-rest={markResting === true ? '' : undefined}
      className={cn('site-index', className)}
    >
      {children}
    </div>
  )
}

/**
 * A named group of rows in a `SiteIndex`.
 *
 * @useWhen a `SiteIndex` lists its entries under headings, one or more
 * @neverWhen outside a `SiteIndex`
 * @instead SiteIndex
 */
export function SiteIndexGroup({
  label,
  children,
  headingLevel = 3,
  className,
}: SiteIndexGroupProps): ReactElement {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div data-slot="site-index-group" className={cn('flex flex-col gap-1', className)}>
      <Heading className="m-0 text-xs font-medium text-faint">{label}</Heading>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{children}</ul>
    </div>
  )
}

/**
 * One entry of a `SiteIndex`: its title with the link, one line, one fact and, as children, its preview.
 *
 * @useWhen a `SiteIndexGroup` lists an entry
 * @neverWhen outside a `SiteIndexGroup`
 * @instead SiteIndex
 */
export function SiteIndexRow({
  href,
  title,
  line,
  fact,
  child,
  headingLevel,
  media,
  children,
  className,
  ...rest
}: SiteIndexRowProps): ReactElement {
  const id = `basalt-index-${href.replace(/[^\p{L}\p{N}]+/gu, '-')}`
  const pictured = media !== undefined && media !== null && media !== false
  const preview = pictured || (children !== undefined && children !== null && children !== false)
  const Title = headingLevel === undefined ? Fragment : (`h${headingLevel}` as const)
  const link = (
    <a
      id={`${id}-title`}
      href={href}
      className={cn(
        'min-w-0 font-head font-medium text-foreground no-underline outline-none after:absolute after:inset-0 after:rounded-ctrl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand',
        child === true ? 'text-sm' : 'text-md',
      )}
    >
      {title}
    </a>
  )
  return (
    <li
      {...pickDataAttributes(rest)}
      data-slot="site-index-row"
      data-child={child === true ? '' : undefined}
      className={className}
    >
      <div
        data-slot="site-index-cell"
        className={cn(
          'relative -mx-3 rounded-ctrl px-3 py-2 hover:bg-accent',
          child === true && 'ms-1',
        )}
      >
        <div className="flex items-baseline justify-between gap-4">
          {Title === Fragment ? link : <Title className="m-0 flex min-w-0">{link}</Title>}
          {fact !== undefined && (
            <span className="font-mono text-xs whitespace-nowrap text-faint">{fact}</span>
          )}
        </div>
        {line !== undefined && <p className="m-0 text-sm text-muted-foreground">{line}</p>}
        {preview && (
          <button
            type="button"
            data-slot="site-index-toggle"
            data-basalt-index-toggle=""
            aria-expanded={false}
            aria-controls={id}
            aria-labelledby={`${id}-title`}
            className="focus-ring"
          >
            <span aria-hidden="true">+</span>
          </button>
        )}
      </div>
      {preview && (
        <div
          id={id}
          data-slot="site-index-preview"
          className="gap-3 rounded-card bg-card-face p-4 text-sm shadow-card"
        >
          {pictured && (
            <div
              data-slot="site-index-media"
              className="-mx-4 -mt-4 shrink-0 overflow-hidden rounded-t-card *:block *:w-full"
            >
              {media}
            </div>
          )}
          {children}
        </div>
      )}
    </li>
  )
}
