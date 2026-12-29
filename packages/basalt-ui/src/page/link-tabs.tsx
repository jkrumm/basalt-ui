import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { AppLink } from '../core/link'
import { MARK_FULL } from '../core/mark-tone'
import { revealFocused } from '../core/reveal-in-strip'
import { TabCount } from '../core/tab-count'
import { Tooltip } from '../ui/tooltip'
import type { PageLinkTabs } from './contract'

/**
 * Tabs that are addresses: a `nav` of links in the look of the bar's `pill` tabs, the open one
 * carrying `aria-current="page"`. Not a `tablist`: a link leads to a page, it switches no panel.
 * It takes the `tabs-list` slot, so `TabsScroller` scrolls, fades and reveals it as it does tabs.
 */
export function LinkTabs({ links, label }: PageLinkTabs): ReactElement {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- focus bubbles from the links: the nav only scrolls the focused one into view
    <nav
      aria-label={label}
      data-slot="tabs-list"
      // The arrow keys never walk links, but Tab does.
      onFocus={(event) => {
        revealFocused(event.currentTarget, event.target, 'a')
      }}
      className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [--tabs-h:var(--basalt-ctl-h)] [scrollbar-width:none] touch-tablet:[--tabs-h:2.75rem]"
    >
      {links.map(({ label: name, href, hint, current, count, max, attention, tone }) => {
        const link = (
          <AppLink
            key={name}
            href={href}
            data-name="tabs-trigger"
            // Left to the router when unset: its link marks the page it is on.
            {...(current === true && { 'aria-current': 'page' as const })}
            className={cn(
              'relative inline-flex h-(--tabs-h) shrink-0 items-center justify-center gap-1.5 rounded-ctrl border border-transparent px-2.5 text-sm font-medium whitespace-nowrap text-muted-foreground select-none focus-ring focus-visible:-outline-offset-2 transition-colors after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 hover:bg-accent hover:text-foreground motion-reduce:transition-none pointer-coarse:min-w-11 pointer-coarse:justify-center pointer-coarse:after:min-h-11',
              'aria-[current=page]:border-border aria-[current=page]:bg-accent aria-[current=page]:text-foreground forced-colors:aria-[current=page]:border-current',
            )}
          >
            {tone !== undefined && (
              <span
                aria-hidden="true"
                data-badge="dot"
                className={cn('size-1.5 shrink-0 rounded-full', MARK_FULL[tone])}
              />
            )}
            {name}
            {count !== undefined && <TabCount count={count} max={max} attention={attention} />}
          </AppLink>
        )
        return hint === undefined ? (
          link
        ) : (
          <Tooltip key={name} label={hint} side="bottom">
            {link}
          </Tooltip>
        )
      })}
    </nav>
  )
}
