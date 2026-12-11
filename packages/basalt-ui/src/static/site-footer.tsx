import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { pickDataAttributes } from '../common/props'
import { BLOCK_FRAME } from './blocks'
import type { SiteLink, SiteLinkGroup, Slot } from './types'

export type SiteFooterProps = {
  /** The brand block: a logo, a name, one line on what the site is. */
  brand?: Slot
  /** Link columns, each with its own title. */
  groups?: readonly SiteLinkGroup[]
  /** The fine print under the columns: copyright, legal links. */
  children?: Slot
  /** The licence the site or its code is under, at the end of the closing row. */
  license?: SiteLink
  /** Where the source lives (a repository), after the licence in the closing row. */
  source?: SiteLink
  /** The landmark's accessible name when a page has more than one `contentinfo`. */
  label?: string
  className?: string
}

function FooterLink({ link }: { link: SiteLink }): ReactElement {
  const { href, label, current, ...rest } = link
  return (
    <a
      {...pickDataAttributes(rest)}
      href={href}
      aria-current={current === true ? 'page' : undefined}
      className="focus-ring rounded-sm text-muted-foreground no-underline hover:text-foreground"
    >
      {label}
    </a>
  )
}

/**
 * The site footer: a brand block, link columns and a closing row with the fine print, the licence and
 * the source. Columns wrap by their own width, and its content shares the header's edges. Every
 * heading and label is a prop.
 *
 * @useWhen a content site needs its closing navigation and fine print
 * @neverWhen the page lives inside `AppShell`
 * @instead AppShell
 *
 * @example
 * <SiteFooter
 *   brand={<Brand />}
 *   groups={[{ title: 'Docs', links: [{ href: '/docs', label: 'Start' }] }]}
 *   license={{ href: '/license', label: 'MIT licence' }}
 *   source={{ href: 'https://github.com/jkrumm/basalt-ui', label: 'Source' }}
 * >
 *   © 2026 Basalt
 * </SiteFooter>
 */
export function SiteFooter({
  brand,
  groups = [],
  children,
  license,
  source,
  label,
  className,
}: SiteFooterProps): ReactElement {
  const closing = [license, source].filter((link) => link !== undefined)
  return (
    <footer
      data-slot="site-footer"
      aria-label={label}
      className={cn(
        '@container border-t border-border bg-inset text-sm text-muted-foreground',
        className,
      )}
    >
      <div className={cn(BLOCK_FRAME, 'flex flex-col gap-10 py-12')}>
        {(brand !== undefined || groups.length > 0) && (
          <div className="flex flex-wrap gap-x-16 gap-y-10">
            {brand !== undefined && <div className="flex max-w-xs flex-col gap-2">{brand}</div>}
            {groups.map((group) => (
              <div key={group.title} className="flex min-w-36 flex-col gap-3">
                <h2 className="font-mono text-micro tracking-wider text-faint uppercase">
                  {group.title}
                </h2>
                <ul className="flex flex-col gap-2">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <FooterLink link={link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {(children !== undefined || closing.length > 0) && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-6 text-xs">
            {children}
            {closing.length > 0 && (
              <ul className="flex flex-wrap gap-x-6 gap-y-2 @regular:ms-auto">
                {closing.map((link) => (
                  <li key={link.href}>
                    <FooterLink link={link} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </footer>
  )
}
