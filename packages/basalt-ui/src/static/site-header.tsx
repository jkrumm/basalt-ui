import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { pickDataAttributes } from '../common/props'
import { BLOCK_FRAME, FILLED_ACTION } from './blocks'
import { Glyph } from './glyphs'
import type {
  SiteLink,
  SiteMenuEntry,
  SiteMenuSection,
  SiteNavItem,
  SiteNavMenu,
  Slot,
} from './types'

export type SiteHeaderProps = {
  /** The brand mark, usually a link home with a logo and a name (in Astro, a `slot="brand"` child). */
  brand?: Slot
  /**
   * The primary items in order: a link, or a menu (`{ label, menu }`) that opens a panel of link rows
   * and tiles under it. The link with `current` carries `aria-current="page"`.
   */
  links: readonly SiteNavItem[]
  /** The navigation landmark's accessible name ("Main"). */
  navLabel: string
  /** The menu button's accessible name on a narrow header ("Menu"). */
  menuLabel: string
  /** Trailing controls: a theme switch, a repository link. Shown in the bar and in the menu. */
  actions?: Slot
  /**
   * The page's one action, drawn as the filled button: in the bar at every width and again at the end of
   * the phone menu, where it stays in place while the items scroll.
   */
  primary?: SiteLink
  /** A short notice in a strip above the bar (in Astro, a `slot="announcement"` child). It scrolls away; the bar stays. */
  announcement?: Slot
  /**
   * The header's own width from which the items and the actions sit inline; below it they are in the
   * menu sheet. Raise it where a long nav and its actions overflow the bar. Default `'50rem'`.
   */
  inlineFrom?: '50rem' | '64rem'
  /**
   * The skip link's words ("Skip to content"): the header's first focusable element, shown while
   * focused.
   */
  skipLabel: string
  /**
   * The id the skip link targets: give it to the page's `<main>`. Default `main`. Where no element
   * carries it, `siteScript()` gives it to the first `<main>`.
   */
  mainId?: string
  /** The id prefix of the sheet and the panels; unique per page. Default `basalt-site-menu`. */
  menuId?: string
  className?: string
}

/** Written out per width: Tailwind reads whole class names. */
const INLINE = {
  '50rem': {
    nav: '@wide:block',
    actions: '@wide:flex',
    button: '@wide:hidden',
    primary: '@wide:whitespace-nowrap',
  },
  '64rem': {
    nav: '@min-[64rem]:block',
    actions: '@min-[64rem]:flex',
    button: '@min-[64rem]:hidden',
    primary: '@min-[64rem]:whitespace-nowrap',
  },
} as const

const isMenu = (item: SiteNavItem): item is SiteNavMenu => 'menu' in item

const hasCurrent = (menu: SiteNavMenu): boolean =>
  menu.featured?.current === true ||
  menu.menu.some((section) => section.entries.some((entry) => entry.current === true))

/** The current entry of a menu, marked in the panel and in the sheet. */
const CURRENT_ENTRY = 'aria-[current=page]:bg-accent'

const LINK =
  'focus-ring block rounded-ctrl px-2.5 py-1.5 text-sm text-muted-foreground no-underline hover:bg-accent hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:font-medium'

/**
 * A menu trigger and its panel. The panel is a native popover anchored under the trigger: a click, Enter
 * or Space opens it everywhere, Chrome's interest invoker (`interestfor`) opens it on hover and on focus
 * with a short delay, and the head script stands in for hover where that is missing. Escape, a click
 * outside and leaving close it. A panel that opens as another closes leaves toward it.
 */
const TRIGGER = cn(
  'focus-ring inline-flex items-center gap-1 rounded-ctrl px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground',
  'whitespace-nowrap',
  'has-[+:popover-open]:bg-accent has-[+:popover-open]:text-foreground data-current:font-medium data-current:text-foreground',
  // Intent delay: 120 ms before a panel opens, none while another one is open, 200 ms before it closes.
  '[interest-delay:120ms_200ms] [ul:has(:popover-open)_&]:[interest-delay-start:0s]',
)

const PANEL = cn(
  // The platform's popover box, reset: a card under the trigger, in the top layer.
  'm-0 w-max max-w-[calc(100vw-2rem)] overflow-auto rounded-card border border-border bg-popover p-3 text-foreground shadow-overlay',
  // Without anchor positioning: centred under the header bar.
  'inset-auto inset-x-0 top-15 mx-auto',
  // With it: under the trigger, flipped to its end edge when the panel would leave the screen.
  'supports-[anchor-name:--a]:end-auto supports-[anchor-name:--a]:mx-0 supports-[anchor-name:--a]:start-[anchor(start)] supports-[anchor-name:--a]:top-[calc(anchor(bottom)+0.5rem)]',
  'supports-[anchor-name:--a]:[position-try-fallbacks:flip-inline]',
  // Enter and exit in the top layer: the closed state is the exit; a panel leaves toward the one that opens.
  'opacity-0 -translate-y-1 transition-[opacity,translate,display,overlay] duration-fast ease-enter transition-discrete rtl:[--site-dir:-1]',
  'open:opacity-100 open:translate-y-0 starting:open:opacity-0 starting:open:-translate-y-1',
  '[li:has(~li_:popover-open)_&:not(:popover-open)]:translate-x-[calc(var(--site-dir,1)*-0.75rem)] [li:has(:popover-open)~li_&:not(:popover-open)]:translate-x-[calc(var(--site-dir,1)*0.75rem)]',
  'motion-reduce:translate-x-0 motion-reduce:translate-y-0',
)

function Tile({ entry, className }: { entry: SiteMenuEntry; className?: string }): ReactElement {
  const { image } = entry
  return (
    <a
      {...pickDataAttributes(entry)}
      href={entry.href}
      lang={entry.lang}
      hrefLang={entry.hrefLang}
      aria-current={entry.current === true ? 'page' : undefined}
      className={cn(
        'focus-ring flex flex-col gap-2 rounded-inset p-2 text-foreground no-underline hover:bg-accent',
        CURRENT_ENTRY,
        className,
      )}
    >
      {image !== undefined && (
        <img
          src={image.src}
          alt={image.alt ?? ''}
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
          className="aspect-video w-full rounded-inset bg-inset object-cover"
        />
      )}
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{entry.label}</span>
        {entry.description !== undefined && (
          <span className="text-xs text-muted-foreground">{entry.description}</span>
        )}
      </span>
    </a>
  )
}

function Row({
  entry,
  sheet,
  className,
}: {
  entry: SiteMenuEntry
  sheet: boolean
  className?: string
}): ReactElement {
  const { image } = entry
  return (
    <a
      {...pickDataAttributes(entry)}
      href={entry.href}
      lang={entry.lang}
      hrefLang={entry.hrefLang}
      aria-current={entry.current === true ? 'page' : undefined}
      className={cn(
        'focus-ring flex items-center gap-3 rounded-inset px-2.5 py-2 text-foreground no-underline hover:bg-accent',
        CURRENT_ENTRY,
        sheet && 'min-h-11 px-3',
        className,
      )}
    >
      {sheet && image !== undefined && (
        <img
          src={image.src}
          alt={image.alt ?? ''}
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
          className="size-10 shrink-0 rounded-inset bg-inset object-cover"
        />
      )}
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-medium">{entry.label}</span>
        {entry.description !== undefined && (
          <span className="text-xs text-muted-foreground">{entry.description}</span>
        )}
      </span>
    </a>
  )
}

function Section({
  section,
  id,
  sheet,
  fallbackLabel,
}: {
  section: SiteMenuSection
  id: string
  sheet: boolean
  /** The id of the menu's own label, which names a list whose section has no title. */
  fallbackLabel?: string
}): ReactElement {
  const tiles = !sheet && section.entries.some((entry) => entry.image !== undefined)
  return (
    <div className="flex min-w-48 flex-col gap-1">
      {section.title !== undefined && (
        <p
          id={id}
          className={cn('text-xs font-medium text-muted-foreground', sheet ? 'px-3' : 'px-2.5')}
        >
          {section.title}
        </p>
      )}
      <ul
        aria-labelledby={section.title === undefined ? fallbackLabel : id}
        className={cn('grid gap-1', tiles && 'grid-flow-col auto-cols-[11rem]')}
      >
        {section.entries.map((entry) => (
          <li key={entry.href}>
            {tiles ? <Tile entry={entry} /> : <Row entry={entry} sheet={sheet} />}
          </li>
        ))}
      </ul>
    </div>
  )
}

function DesktopItem({ item, id }: { item: SiteNavItem; id: string }): ReactElement {
  if (!isMenu(item)) {
    const { href, label, current, ...rest } = item
    return (
      <li>
        <a
          {...pickDataAttributes(rest)}
          href={href}
          data-basalt-top=""
          aria-current={current === true ? 'page' : undefined}
          className={cn(LINK, 'whitespace-nowrap')}
        >
          {label}
        </a>
      </li>
    )
  }
  // `interestfor` is not in React's attribute types yet; it renders as the lowercase attribute.
  const interest = { interestfor: id }
  return (
    <li>
      <button
        type="button"
        popoverTarget={id}
        popoverTargetAction="show"
        data-basalt-top=""
        data-current={hasCurrent(item) ? '' : undefined}
        // The anchor is named per item: the implicit anchor of a popover invoker is not reliable for `interestfor`.
        style={{ anchorName: `--${id}` }}
        className={TRIGGER}
        {...interest}
      >
        {item.label}
        <Glyph
          name="chevron"
          className="size-3.5 shrink-0 rotate-90 transition-transform duration-fast ease-standard [button:has(+:popover-open)_&]:-rotate-90 motion-reduce:transition-none"
        />
      </button>
      <div
        id={id}
        popover="auto"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a named group of links; fieldset is for form controls
        role="group"
        aria-label={item.label}
        data-slot="site-menu-panel"
        style={{ positionAnchor: `--${id}` }}
        className={PANEL}
      >
        <div className="flex gap-4">
          {item.menu.map((section, index) => (
            <Section
              key={section.title ?? index}
              section={section}
              id={`${id}-s${index}`}
              sheet={false}
            />
          ))}
          {item.featured !== undefined && (
            <Tile entry={item.featured} className="w-60 shrink-0 bg-inset p-3" />
          )}
        </div>
      </div>
    </li>
  )
}

function Sheet({ items, menuId }: { items: readonly SiteNavItem[]; menuId: string }): ReactElement {
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item, index) => {
        if (!isMenu(item)) {
          const { href, label, current, ...rest } = item
          return (
            <li key={href}>
              <a
                {...pickDataAttributes(rest)}
                href={href}
                aria-current={current === true ? 'page' : undefined}
                className={cn(LINK, 'flex min-h-11 items-center px-3 text-base')}
              >
                {label}
              </a>
            </li>
          )
        }
        const id = `${menuId}-m${index}`
        return (
          <li key={item.label}>
            {/* The native disclosure: no script, and open where the reader's page is inside it. */}
            <details open={hasCurrent(item)} className="group/menu">
              <summary className="focus-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-ctrl px-3 text-base text-muted-foreground group-open/menu:text-foreground hover:bg-accent hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span id={id}>{item.label}</span>
                <Glyph
                  name="chevron"
                  className="size-4 shrink-0 rotate-90 group-open/menu:-rotate-90"
                />
              </summary>
              <div className="flex flex-col gap-2 pt-1 pb-3">
                {item.menu.map((section, at) => (
                  <Section
                    key={section.title ?? at}
                    section={section}
                    id={`${id}-s${at}`}
                    sheet
                    fallbackLabel={id}
                  />
                ))}
                {item.featured !== undefined && (
                  // On a phone the panel is a tinted row: a full-width picture would push the links away.
                  <Row entry={item.featured} sheet className="bg-inset" />
                )}
              </div>
            </details>
          </li>
        )
      })}
    </ul>
  )
}

/** The header's one action as the filled button, in the bar and at the end of the phone menu. */
function Primary({ link, className }: { link: SiteLink; className?: string }): ReactElement {
  const { href, label, current, ...rest } = link
  return (
    <a
      {...pickDataAttributes(rest)}
      href={href}
      aria-current={current === true ? 'page' : undefined}
      data-slot="site-primary"
      className={cn(
        'focus-ring inline-flex min-h-9 items-center justify-center rounded-ctrl px-3 py-1 text-center text-sm font-medium no-underline pointer-coarse:min-h-11',
        FILLED_ACTION,
        className,
      )}
    >
      {label}
    </a>
  )
}

/**
 * The site's top bar: brand, primary items and trailing actions. An item is a link or a menu: a menu
 * opens a panel of link rows and tiles (picture, title, one line) under it, on hover and focus (with a
 * short delay), click and Enter; Escape, a click outside, leaving, or a link followed inside it closes it, and the arrow keys move
 * between the items. A menu's `featured` entry is a panel beside its rows. The panels are native popovers
 * placed by CSS anchor positioning, so a static page needs no component script; the head script only
 * fills in hover, the arrow keys and the close on a followed link. The bar is its own container: from `inlineFrom` the items sit
 * inline, below it one button opens them in a full-height sheet where each menu is a disclosure. The
 * `primary` action stays in the bar at every width and closes the sheet; `announcement` is a strip above
 * the bar that scrolls away. Every string is a prop.
 *
 * @useWhen a content site (articles, docs, a landing page) needs its top navigation, with or without menus
 * @neverWhen the page lives inside `AppShell` (the shell owns the header)
 * @instead AppShell
 *
 * @example
 * <SiteHeader
 *   brand={<a href="/">Basalt</a>}
 *   links={[
 *     { href: '/docs', label: 'Docs', current: true },
 *     {
 *       label: 'Product',
 *       menu: [
 *         {
 *           entries: [
 *             { href: '/charts', label: 'Charts', description: 'Marks that read at a glance', image: { src: '/charts.svg' } },
 *             { href: '/tables', label: 'Tables', description: 'Dense, sortable, keyboard first' },
 *           ],
 *         },
 *       ],
 *     },
 *   ]}
 *   navLabel="Main"
 *   menuLabel="Menu"
 *   skipLabel="Skip to content"
 *   actions={<ThemeSwitch label="Color scheme" labels={schemeLabels} />}
 *   primary={{ href: '/start', label: 'Get started' }}
 *   announcement={<a href="/changelog">Version 3 is out</a>}
 * />
 */
export function SiteHeader({
  brand,
  links,
  navLabel,
  menuLabel,
  actions,
  primary,
  announcement,
  inlineFrom = '50rem',
  skipLabel,
  mainId = 'main',
  menuId = 'basalt-site-menu',
  className,
}: SiteHeaderProps): ReactElement {
  const hasMenu = links.some(isMenu)
  const inline = INLINE[inlineFrom]
  // The sheet hangs from the bar wherever the bar is: under the announcement, or stuck to the top.
  const bar = `--${menuId}-bar`
  // Out of sight until focused; fixed, so it takes no room in the bar and no scroll position.
  const skip = (
    <a
      href={`#${mainId}`}
      data-basalt-skip=""
      data-slot="site-skip"
      className="focus-ring sr-only rounded-ctrl bg-popover text-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-overlay focus:px-3 focus:py-2 focus:shadow-overlay"
    >
      {skipLabel}
    </a>
  )
  const header = (
    <header
      data-slot="site-header"
      className={cn(
        '@container sticky top-0 z-bar border-b border-border bg-background/90 backdrop-blur',
        className,
      )}
    >
      {announcement === undefined && skip}
      <div style={{ anchorName: bar }} className={cn(BLOCK_FRAME, 'flex h-14 items-center gap-4')}>
        <div className="flex shrink-0 items-center gap-2 font-head text-md font-semibold text-foreground [&_a]:no-underline [&_a]:text-inherit">
          {brand}
        </div>
        <nav aria-label={navLabel} data-basalt-nav="" className={cn('hidden flex-1', inline.nav)}>
          <ul className="flex items-center gap-1">
            {links.map((item, index) => (
              <DesktopItem key={item.label} item={item} id={`${menuId}-p${index}`} />
            ))}
          </ul>
        </nav>
        <div className="ms-auto flex min-w-0 items-center gap-2">
          <div className={cn('hidden items-center gap-2', inline.actions)}>{actions}</div>
          {primary !== undefined && <Primary link={primary} className={inline.primary} />}
          <button
            type="button"
            popoverTarget={menuId}
            aria-label={menuLabel}
            className={cn(
              'focus-ring inline-flex size-9 shrink-0 items-center justify-center rounded-ctrl text-muted-foreground hover:bg-accent hover:text-foreground pointer-coarse:size-11',
              inline.button,
            )}
          >
            <Glyph name="menu" className="size-5" />
          </button>
        </div>
      </div>
      <div
        id={menuId}
        popover="auto"
        data-slot="site-menu"
        style={{ positionAnchor: bar }}
        className={cn(
          'inset-x-0 top-14 m-0 w-full overflow-hidden border-b border-border bg-background p-0 text-foreground shadow-raised open:flex open:flex-col',
          'supports-[anchor-name:--a]:top-[anchor(bottom)]',
          hasMenu ? 'bottom-0 h-auto' : 'bottom-auto max-h-[calc(100dvh-3.5rem)]',
        )}
      >
        <nav aria-label={navLabel} className="min-h-0 flex-1 overflow-y-auto p-3">
          <Sheet items={links} menuId={menuId} />
        </nav>
        {(actions !== undefined || primary !== undefined) && (
          <div className="flex shrink-0 flex-col gap-3 border-t border-border p-3">
            {actions !== undefined && (
              <div className="flex flex-wrap items-center gap-3 px-3 [&_:is(a,button)]:min-h-11 [&_a]:inline-flex [&_a]:items-center [&_button]:min-w-11">
                {actions}
              </div>
            )}
            {primary !== undefined && <Primary link={primary} className="min-h-11 w-full" />}
          </div>
        )}
      </div>
    </header>
  )
  if (announcement === undefined) return header
  return (
    <>
      {skip}
      <div
        data-slot="site-announcement"
        // Without anchor positioning the sheet sits under a bar at the top, so the strip steps aside for it.
        className="@container border-b border-border bg-inset text-sm text-foreground not-supports-[anchor-name:--a]:[&:has(+header_[data-slot=site-menu]:popover-open)]:hidden"
      >
        <div className={cn(BLOCK_FRAME, 'py-2')}>{announcement}</div>
      </div>
      {header}
    </>
  )
}
