import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ChangeEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { isPlainClick } from '../common/plain-click'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { requestMainFocus } from '../common/focus'
import { cn } from '../core/cn'
import { commitsDraft } from '../core/commit-key'
import { useDebouncedCallback } from '../core/debounce'
import { FitWords } from '../core/fit-words'
import { AppLink } from '../core/link'
import { page } from '../core/messages/page'
import { SlotHomeContext } from '../core/slot-home'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { Button, buttonVariants } from '../ui/button'
import { ButtonGroup, InputGroup } from '../ui/control-group'
import { Kbd } from '../ui/kbd'
import { EntityTitle } from '../ui/entity'
import { Input } from '../ui/input'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '../ui/menu'
import { BAR_TITLE } from './bar-title'
import { ConnectionIndicator } from './connection-indicator'
import { FavoriteToggle } from './favorites'
import { LayoutMenu, LayoutToggle } from './layout-toggle'
import { LinkTabs } from './link-tabs'
import { CLOSE, Glyph, PanelSteps } from './panel-steps'
import { registerRecordSteps } from '../core/record-steps'
import { devAssertOnce, createBarClaims } from './core/claims'
import { observeBarHeight, publishBarHeight } from './core/bar-measure'
import type {
  PageAction,
  PageBarProps,
  PageButtonAction,
  PageRecords,
  PageSearch,
  PageSettings,
  PageTextAction,
} from './contract'
import type { LinkHref } from '../core/ports'
import { PageContext, PageHostContext } from './page'
import { isEmptyTabs, renderTabs } from './page-tabs'
import { RefreshButton } from './refresh-button'
import { useSearchHint } from './search-hint'
import { TabsScroller } from './tabs-scroller'

type Parent = NonNullable<PageBarProps['parent']>

/** A click the browser would follow in this document: main takes focus once the page it opens is in. */
function handOffOnPlainClick(event: MouseEvent<HTMLAnchorElement>): void {
  if (isPlainClick(event)) requestMainFocus()
}

/** `Page`'s element, where `--basalt-page-bar-h` is written; the document without one. */
function publishTarget(node: HTMLElement): HTMLElement {
  return node.closest<HTMLElement>('[data-slot="page"]') ?? document.documentElement
}

/**
 * The breadcrumb a bar claims for a shell's header: the optional parent, then the leaf. Internal:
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
  parent?: Parent | undefined
}): ReactElement {
  return (
    <>
      {parent !== undefined && (
        <AppLink
          href={parent.href}
          data-slot="page-breadcrumb-parent"
          data-basalt-hit=""
          className="focus-ring hover:text-foreground"
          onClick={handOffOnPlainClick}
        >
          {parent.label}
        </AppLink>
      )}
      <span data-slot="page-breadcrumb-leaf">{title}</span>
    </>
  )
}

type Placement = 'bar' | 'more' | 'hidden'

type Placed = { action: PageAction; placement: Placement }

/**
 * The explicit `mobile` wins; else only the primary stays in the bar below the fold, so a title and
 * two actions never take the phone header from the title. The rest are the overflow menu's.
 */
function place(actions: readonly PageAction[]): Placed[] {
  return actions.map((action) => ({
    action,
    placement: action.mobile ?? ('primary' in action && action.primary === true ? 'bar' : 'more'),
  }))
}

/** Folded below the `wide` container tier: shown inline from it, hidden under it. */
const FOLDED = 'hidden @wide:inline-flex'

function ActionButton({
  action,
  folded,
}: {
  action: PageButtonAction
  folded: boolean
}): ReactElement {
  const Icon = action.icon
  const variant = action.primary === true ? 'primary' : 'secondary'
  const className = cn(folded && FOLDED, Icon !== undefined && 'pointer-coarse:min-w-11')
  const content = (
    <>
      {Icon !== undefined && <Icon className="size-icon" aria-hidden="true" />}
      {/* `not-sr-only` lets the label wrap: the row's smallest width would then be too small by a word. */}
      <span
        className={
          Icon === undefined ? undefined : 'sr-only @wide:not-sr-only @wide:whitespace-nowrap'
        }
      >
        {action.label}
      </span>
    </>
  )
  // A link is an anchor, not a Button: Base UI would stamp role="button" on it. A link that is not
  // live (disabled or loading) is the disabled button: an anchor would still follow.
  const live = action.disabled !== true && action.loading !== true
  if (action.href !== undefined && live)
    return (
      <AppLink
        href={action.href}
        data-action-id={action.id}
        className={cn(buttonVariants({ variant }), className)}
      >
        {content}
      </AppLink>
    )
  return (
    <Button
      variant={variant}
      data-action-id={action.id}
      className={className}
      onClick={action.onClick}
      loading={action.loading === true}
      disabled={action.disabled === true}
    >
      {content}
    </Button>
  )
}

function ActionText({ action, folded }: { action: PageTextAction; folded: boolean }): ReactElement {
  return (
    <span
      data-action-id={action.id}
      className={cn(
        'text-sm whitespace-nowrap text-muted-foreground',
        folded && 'hidden @wide:inline',
      )}
    >
      {action.text}
    </span>
  )
}

const isText = (action: PageAction): action is PageTextAction =>
  'kind' in action && action.kind === 'text'

/**
 * A routed record page's way through its list: the panels' previous and next, then close back to the
 * list. `k` and `j` step through the same sequence (`core/record-steps.ts`).
 */
function RecordNav({
  records,
  close,
}: {
  records: PageRecords
  close: LinkHref | undefined
}): ReactElement {
  const t = useMessages(page, common)
  return (
    <div data-slot="page-records" className="flex items-center gap-0.5">
      <PanelSteps records={records} />
      {close !== undefined && (
        <AppLink
          href={close}
          aria-label={t('page.closeRecord')}
          data-slot="page-records-close"
          className={buttonVariants({ variant: 'ghost', size: 'sm', shape: 'icon' })}
        >
          <Glyph d={CLOSE} />
        </AppLink>
      )}
    </div>
  )
}

/** Consecutive actions sharing a `group` render joined; the rest stand alone. */
function segments(placed: readonly Placed[]): Placed[][] {
  const out: Placed[][] = []
  for (const item of placed) {
    const last = out.at(-1)
    const group = isText(item.action) ? undefined : item.action.group
    const lastGroup =
      last === undefined || isText(last[0]!.action) ? undefined : last[0]!.action.group
    if (last !== undefined && group !== undefined && group === lastGroup) last.push(item)
    else out.push([item])
  }
  return out
}

function MoreMenu({ items }: { items: readonly PageButtonAction[] }): ReactElement | null {
  const t = useMessages(page, common)
  if (items.length === 0) return null
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            shape="icon"
            aria-label={t('common.moreActions')}
            className="@wide:hidden"
          />
        }
      >
        <svg viewBox="0 0 16 16" className="size-icon" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="8" r="1.25" />
          <circle cx="8" cy="8" r="1.25" />
          <circle cx="13" cy="8" r="1.25" />
        </svg>
      </MenuTrigger>
      <MenuContent>
        {items.map((item) => {
          const busy = item.loading === true
          return (
            <MenuItem
              key={item.id}
              onClick={item.onClick}
              disabled={busy || item.disabled === true}
              aria-busy={busy || undefined}
              {...(item.href === undefined || busy || item.disabled === true
                ? {}
                : { render: <AppLink href={item.href} /> })}
            >
              {item.label}
              {busy && <span className="sr-only">{t('common.loading')}</span>}
            </MenuItem>
          )
        })}
      </MenuContent>
    </Menu>
  )
}

/**
 * The actions row: joined groups, the `mobile` fold and the overflow menu. `primaryLast` moves the
 * segment holding the primary to the end, whole, with the primary last inside it, so the view row
 * ends on the primary and no two groups fuse.
 */
function PageActions({
  actions,
  primaryLast,
}: {
  actions: readonly PageAction[]
  primaryLast: boolean
}): ReactElement {
  const placed = place(actions)
  const segs = segments(placed)
  const holdsPrimary = (segment: Placed[]): boolean => segment.some((p) => isPrimary(p.action))
  // Within its own group too, so the row ends on the primary and the group stays joined.
  const primaryInLast = (segment: Placed[]): Placed[] => [
    ...segment.filter((p) => !isPrimary(p.action)),
    ...segment.filter((p) => isPrimary(p.action)),
  ]
  const ordered = primaryLast
    ? [...segs.filter((s) => !holdsPrimary(s)), ...segs.filter(holdsPrimary).map(primaryInLast)]
    : segs
  const overflow = placed.flatMap(({ action, placement }) =>
    placement === 'more' && !isText(action) ? [action] : [],
  )
  return (
    <div data-slot="page-actions" className="flex min-w-0 items-center gap-2">
      {ordered.map((segment) => {
        const body = segment.map(({ action, placement }) =>
          isText(action) ? (
            <ActionText key={action.id} action={action} folded={placement !== 'bar'} />
          ) : (
            <ActionButton key={action.id} action={action} folded={placement !== 'bar'} />
          ),
        )
        const group = isText(segment[0]!.action) ? undefined : segment[0]!.action.group
        if (group === undefined || segment.length === 1) return body
        return (
          <ButtonGroup key={group} className="min-w-0">
            {body}
          </ButtonGroup>
        )
      })}
      <MoreMenu items={overflow} />
    </div>
  )
}

const isEmptySlot = (slot: { count: number } | undefined): boolean =>
  slot === undefined || slot.count === 0

const isPrimary = (action: PageAction): boolean => 'primary' in action && action.primary === true

function SearchGlyph({ className }: { className?: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.25 10.25 3 3" />
    </svg>
  )
}

function SlidersGlyph({ className }: { className?: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M2.5 4.5h6m3 0h2M2.5 11.5h2m3 0h6" />
      <circle cx="10" cy="4.5" r="1.5" />
      <circle cx="6" cy="11.5" r="1.5" />
    </svg>
  )
}

/** The button joined to a search box's end edge: a label, an optional icon, and `pressed` when it toggles. */
function AttachedButton({
  attached,
}: {
  attached: NonNullable<PageSearch['attached']>
}): ReactElement {
  const Icon = attached.icon
  return (
    <Button aria-pressed={attached.pressed} onClick={attached.onClick}>
      {Icon !== undefined && <Icon className="size-icon" aria-hidden="true" />}
      {attached.label}
    </Button>
  )
}

/**
 * The view row's search box, bound to a string field and written as the reader types, or after
 * `search.delay` of quiet (Enter, blur and unmount then write the waiting text): an empty box
 * unsets the field at once. An IME composition writes once, at its end, so a half-built word is never a
 * query. A value the field takes from elsewhere (a link, Back, a reset) replaces the box's text; a
 * value it takes from this box's own writes never does, however late a URL field reports it.
 */
function SearchBox({ search, className }: { search: PageSearch; className: string }): ReactElement {
  const [value, set] = search.state.useValue()
  const box = useRef<HTMLDivElement>(null)
  useSearchHint(search.hint, box)
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  // Writes not yet reported back by the field, oldest first.
  const [pending, setPending] = useState<readonly string[]>([])
  // Counts values that came from elsewhere: each drops the text still waiting out its delay.
  const [outside, setOutside] = useState(0)
  if (seen !== value) {
    setSeen(value)
    const at = pending.indexOf(value)
    if (at === -1) {
      setText(value)
      setPending([])
      setOutside(outside + 1)
    } else setPending(pending.slice(at + 1))
  }
  const commit = (next: string): void => {
    setPending((writes) => [...writes, next])
    if (next === '') search.state.clear()
    else set(next)
  }
  const later = useDebouncedCallback((next: string) => {
    // Typed back to the stored value: a write would never be reported, so it is not made.
    if (next !== value || pending.length > 0) commit(next)
  }, search.delay ?? 0)
  useEffect(() => {
    later.cancel()
  }, [outside, later])
  const write = (next: string): void => {
    if (search.delay !== undefined && next !== '') return later.call(next)
    later.cancel()
    commit(next)
  }
  const field = (
    <Input
      type="search"
      aria-label={search.label}
      aria-keyshortcuts={search.hint}
      placeholder={search.placeholder ?? search.label}
      start={SearchGlyph}
      end={search.hint === undefined ? undefined : <Kbd>{search.hint}</Kbd>}
      value={text}
      onChange={(event: ChangeEvent<HTMLInputElement>) => {
        const next = event.currentTarget.value
        setText(next)
        if (!(event.nativeEvent as InputEvent).isComposing) write(next)
      }}
      onCompositionEnd={(event) => {
        write(event.currentTarget.value)
      }}
      onKeyDown={(event) => {
        if (commitsDraft(event)) later.flush()
      }}
      onBlur={() => {
        later.flush()
      }}
    />
  )
  const placeholder = search.placeholder ?? search.label
  return (
    <div ref={box} data-slot="page-bar-search" className={cn('flex-col', className)}>
      <FitWords
        // The joined button takes its own room beside the words.
        words={
          search.attached === undefined ? placeholder : `${placeholder}    ${search.attached.label}`
        }
        size="md"
        pad="ps-8 pe-12"
      >
        {search.attached === undefined ? (
          field
        ) : (
          <InputGroup>
            {field}
            <AttachedButton attached={search.attached} />
          </InputGroup>
        )}
      </FitWords>
    </div>
  )
}

function SettingsButton({ settings }: { settings: PageSettings }): ReactElement {
  const Icon = settings.icon ?? SlidersGlyph
  return (
    <Button
      variant="ghost"
      shape="icon"
      aria-label={settings.label}
      title={settings.label}
      onClick={settings.onClick}
    >
      <Icon className="size-icon" aria-hidden="true" />
    </Button>
  )
}

/**
 * The band under a page head (`PageSummary size="page"`) on a padded page: it is no longer the
 * work surface's first line, so it keeps to the content's width, its tabs are underlined on the rule,
 * and the room under it does not follow the gutter: the page's own gap, or 16 px inside an app's
 * wrapper, where no gap applies.
 */
const UNDER_HEAD = [
  '[[data-slot=page]:not([data-fill])_[data-size=page]~&]:mx-0 [[data-slot=page]:not([data-fill])_[data-size=page]~&]:mt-0 [[data-slot=page]:not([data-fill])_[data-size=page]~&]:mb-4 [[data-slot=page]:not([data-fill])_[data-size=page]~&]:px-0',
  '[[data-slot=page]:not([data-fill])>[data-slot=page-main]>[data-size=page]~&]:mb-0',
  '[[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-slot=page-bar-tabs]]:-my-2',
  '[[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger]]:h-[calc(var(--tabs-h)+1rem)] [[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger]]:rounded-none [[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger]]:border-0 [[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger]]:border-b-2 [[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger]]:border-transparent [[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger]]:bg-transparent',
  '[[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger][aria-selected=true]]:border-foreground [[data-slot=page]:not([data-fill])_[data-size=page]~&_[data-name=tabs-trigger][aria-current=page]]:border-foreground',
]

/**
 * The page's band: the title and breadcrumb, then the view row of a list page. On its start the
 * page tabs, each a named view with an optional count and tone dot; on its end, in this order, the
 * search, the controls (the filters), the connection indicator, the refresh button, the layout
 * toggle, the view-settings button and the actions, the one primary last. One per `Page`; a second
 * renders nothing and raises a dev warning, so nested layouts that each render a bar fail loudly
 * instead of stacking two bands. Below the `regular` container tier the layout toggle is one button,
 * the current layout's icon named by the toggle's `label`, whose menu holds the same choice; it ends
 * the search line under the band, or sits in the band when there is no `search`.
 *
 * The row is one line at every container tier: the tabs scroll sideways (from `@regular` an arrow
 * on each cut edge scrolls them), the filters fold (`+N`, or
 * one `Filter` trigger for three or more), action labels become icons and secondary actions move to
 * the More menu below `@wide`, the search takes a line of its own under the band below `@wide`
 * (it scrolls away, so the sticky band stays one line tall), and below
 * `@regular` the layout toggle folds into one button.
 *
 * Where it renders follows the context, never a prop. Under an `AppShell` `title` claims the
 * breadcrumb strip's leaf (`parent` the last ancestor before it, a link through the provider's `link` for a
 * path string and a `NavTarget` alike, so a click keeps the document), names the in-flow screen-reader `h1` and
 * the page in the `document.title` the shell writes (its `documentTitle` changes that); the band is the work surface's first line, the controls line under the strip,
 * and `actions` end it. Without a shell `title` is the visible `h1`. A band that holds a control
 * or an action is sticky at the nearest scrollport; a band of a title alone scrolls away. It publishes its measured height as `--basalt-page-bar-h`; an empty band renders nothing. `tabs`
 * may be `{ links, label }`, one link per route (`PageLinkTab`), in a `nav` that scrolls, fades and
 * reveals the open one as the tab strip does. Under a `PageSummary size="page"` on a padded `Page`
 * the band keeps to the content's width, underlines its tabs and leaves the same room below at every
 * gutter; in a shell its off-screen `h1` still comes before the head's `h2`. Else `tabs`
 * is `{ state, label, badges }` of an enum field (a tab strip bound to it; `badges` keyed by value
 * give a tab its count, `attention` and tone) or a `ControlsSlot` for custom content.
 * `actions` holds at most five entries and at most one `primary`. An `identity` (avatar, subtitle,
 * tags) makes the band a record header: the title is drawn beside its face as the page's visible
 * `h1`, in a shell too, and the tabs take a line under it, so a record page names itself once.
 *
 * @useWhen a screen needs a title, tabs, search, filters, a layout toggle, a refresh button or page-level actions in one band
 * @neverWhen the screen has none of those (leave the bar out) or the title belongs to a card (use the card title)
 * @instead Section, Toolbar
 *
 * @example
 * <PageBar
 *   tabs={{ state: store.field.status, label: 'Invoices', badges: { all: { count: 236 }, overdue: { count: 17, attention: true } } }}
 *   search={{ state: store.field.q, label: 'Search invoices' }}
 *   controls={filters([customerSpec, methodSpec, issuedSpec], { match: { shown, total } })}
 *   layout={{ state: store.field.layout, label: 'Layout', options: [{ value: 'table', label: 'Table', icon: Rows3 }, { value: 'cards', label: 'Cards', icon: LayoutGrid }] }}
 *   settings={{ label: 'View settings', onClick: openView }}
 *   actions={[{ id: 'new', label: 'New invoice', icon: Plus, primary: true, onClick: create }]}
 * />
 *
 * @example
 * <PageBar
 *   title={run.name}
 *   parent={{ label: 'Runs', href: navTarget(linkOptions({ to: '/runs' })) }}
 *   controls={filters([rangeSpec, envSpec])}
 *   refresh={{ scope: 'page', ...freshness.button }}
 * />
 *
 * @example
 * // A record page: the band carries the record's face, type line and tag, so the body never repeats its name.
 * <PageBar
 *   title={supplier.name}
 *   identity={{ avatar: { shape: 'object', icon: Factory }, subtitle: 'Hamburg, DE', tags: <Badge tone="good">Preferred</Badge> }}
 *   parent={{ label: 'Suppliers', href: navTarget(linkOptions({ to: '/suppliers' })) }}
 *   tabs={{ state: store.field.tab, label: 'Supplier' }}
 * />
 *
 * @example
 * // Date navigation: grouped actions that stay in the phone bar and a text action that does not.
 * <PageBar
 *   actions={[
 *     { id: 'prev', label: 'Previous week', group: 'date', mobile: 'bar', onClick: prev },
 *     { id: 'next', label: 'Next week', group: 'date', mobile: 'bar', onClick: next },
 *     { kind: 'text', id: 'range', text: 'Nov 3 to 9', mobile: 'hidden' },
 *   ]}
 * />
 */
export function PageBar<K extends string = string, L extends string = string>({
  title,
  identity,
  parent,
  controls,
  tabs,
  search,
  connection,
  refresh,
  layout,
  settings,
  favorite,
  records,
  actions,
}: PageBarProps<K, L>): ReactElement | null {
  const context = useContext(PageContext)
  const host = useContext(PageHostContext)
  const id = useId()
  const [orphan] = useState(createBarClaims)
  const store = context?.bars ?? orphan
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [warn] = useState(() =>
    devAssertOnce('[basalt] PageBar actions hold at most 5 entries and at most one primary.'),
  )

  const owns = snapshot.owner === undefined || snapshot.owner.id === id
  const inShell = host !== null
  const list = actions?.filter((action) => action !== undefined) ?? []
  const primaries = list.filter((action) => 'primary' in action && action.primary === true).length
  // A band that holds a control is the view row, and the page's actions end it.
  const hasRow =
    !isEmptySlot(controls) ||
    !isEmptyTabs(tabs) ||
    search !== undefined ||
    connection !== undefined ||
    refresh !== undefined ||
    layout !== undefined ||
    settings !== undefined
  const recordNav =
    records === undefined ? null : (
      <RecordNav records={records} close={records.close ?? parent?.href} />
    )

  // The keys reach the sequence of the bar that owns the page, read at each press.
  const latestRecords = useRef(records)
  useIsomorphicLayoutEffect(() => {
    latestRecords.current = records
  })
  useIsomorphicLayoutEffect(() => {
    if (!owns || records === undefined) return undefined
    return registerRecordSteps(() => latestRecords.current)
  }, [owns, records === undefined])

  useIsomorphicLayoutEffect(() => {
    const handle = store.claim(id, undefined)
    return handle.release
  }, [store, id])

  useIsomorphicLayoutEffect(() => {
    if (list.length > 5 || primaries > 1) warn()
  }, [list.length, primaries, warn])

  // The title is the shell's: the breadcrumb leaf, and the document title it writes. Only the owner claims.
  useIsomorphicLayoutEffect(() => {
    if (host === null || !owns || title === undefined) return undefined
    const releaseCrumb = host.claim('breadcrumb', <PageCrumb title={title} parent={parent} />, id)
    const releaseTitle = host.claim('title', title, id)
    return () => {
      releaseCrumb()
      releaseTitle()
    }
  }, [host, owns, id, title, parent])

  // Publish the band height onto Page before paint, then on every resize. A zero reading is refused.
  useIsomorphicLayoutEffect(() => {
    if (node === null) return undefined
    const stop = observeBarHeight(node, publishTarget(node))
    if (host === null) return stop
    const report = (): void => {
      const { height } = node.getBoundingClientRect()
      if (height > 0) host.setBarHeight(height)
    }
    report()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(report)
    observer?.observe(node)
    return () => {
      observer?.disconnect()
      stop()
      host.setBarHeight(0)
    }
  }, [node, host])

  const attach = useCallback((el: HTMLElement | null) => {
    setNode(el)
    if (el !== null) publishBarHeight(el, publishTarget(el))
  }, [])

  if (!owns) return null

  const bandActions = list.length > 0
  const hasControls = hasRow || list.length > 0 || records !== undefined || favorite !== undefined
  const named = identity !== undefined && title !== undefined
  // Nothing else shows on the phone's bar row (the search box there is `@wide` only).
  const loneConnection =
    isEmptySlot(controls) &&
    isEmptyTabs(tabs) &&
    refresh === undefined &&
    layout === undefined &&
    recordNav === null &&
    favorite === undefined &&
    settings === undefined &&
    !bandActions
  const bandHasContent = hasControls || named || (!inShell && title !== undefined)

  // An identity names the page visibly, in the band, with its face; the heading is then its `h1`.
  const heading: ReactNode =
    title === undefined ? null : named ? (
      <EntityTitle
        level={1}
        title={title}
        className="min-w-0 shrink"
        wrap
        {...(identity.subtitle !== undefined && { subtitle: identity.subtitle })}
        {...(identity.avatar !== undefined && { avatar: identity.avatar })}
        {...(identity.tags !== undefined && { tags: identity.tags })}
      />
    ) : (
      <h1 className={inShell ? 'sr-only' : BAR_TITLE}>{title}</h1>
    )

  // In a shell the `h1` is off screen and leads the page, so a head placed over the bar keeps its
  // `h2` after it. The server renders it here; it moves on mount.
  const slot = context?.headingSlot ?? null
  const hidden = inShell && !named && slot !== null ? createPortal(heading, slot) : heading

  if (!bandHasContent) return <>{inShell && !named ? hidden : heading}</>

  // A band of title and actions alone scrolls away with the page; a band that holds a control stays.
  const sticky = hasControls
  const trail =
    inShell || parent === undefined ? null : (
      <>
        <AppLink
          href={parent.href}
          data-slot="page-breadcrumb-parent"
          data-basalt-hit=""
          className="text-sm text-muted-foreground hover:text-foreground focus-ring"
        >
          {parent.label}
        </AppLink>
        <span aria-hidden="true" className="text-faint">
          /
        </span>
      </>
    )

  const strip = tabs && 'links' in tabs ? <LinkTabs {...tabs} /> : renderTabs(tabs, 'pill')
  const tabsNode = tabs !== undefined && !isEmptyTabs(tabs) && (
    <TabsScroller data-slot="page-bar-tabs">{strip}</TabsScroller>
  )

  return (
    <>
      {inShell && !named && hidden}
      <div
        ref={attach}
        data-slot="page-bar"
        data-sticky={sticky ? '' : undefined}
        className={cn(
          'flex flex-col gap-2 border-b border-border bg-surface py-2',
          // Flush with the chrome above (the page's top gutter is pulled back) and full bleed; the
          // gutter below the rule is kept, so content starts one gutter under it as on a bandless page.
          '-mx-(--basalt-page-gutter) -mt-(--basalt-page-gutter) mb-[calc(var(--basalt-page-gutter,--spacing(4))_-_--spacing(4))] px-[max(var(--basalt-page-gutter,0px),--spacing(1))]',
          // `Page` is an isolated stacking context, so z-bar clears the page body's z-sticky and local layers
          // (table head, event-list day rows, card menus) without reaching the shell's aside overlay.
          sticky && 'sticky top-0 z-bar',
          UNDER_HEAD,
        )}
      >
        {/* One line at every tier: what does not fit scrolls (the tabs) or folds (filters, actions). */}
        <div data-slot="page-bar-row" className="flex min-w-0 flex-nowrap items-center gap-3">
          {(!inShell || named) && (trail !== null || heading !== null) && (
            <div
              className={cn('flex min-w-0 shrink gap-2', named ? 'items-center' : 'items-baseline')}
            >
              {trail}
              {heading}
            </div>
          )}
          {!named && tabsNode}
          {/*
           * Grows into the room the tabs leave; the tabs scroll before anything here gives way.
           * Filter pills fold only once the tabs are down to their floor (actions fold by their
           * own breakpoint, above).
           */}
          <div
            data-slot="page-bar-end"
            className="ms-auto flex flex-auto flex-nowrap items-center justify-end gap-2 *:shrink-0 has-[[data-slot=filter-pills]]:min-w-0"
          >
            {search !== undefined && (
              <SearchBox search={search} className="hidden max-w-96 min-w-56 shrink-0 @wide:flex" />
            )}
            {!isEmptySlot(controls) && (
              // Pills take the room left and fold to it; a lone trigger keeps its own width beside the search.
              <div
                data-slot="page-bar-controls"
                className="flex min-w-0 flex-nowrap items-center justify-end gap-2 has-[[data-slot=filter-pills]]:flex-1 has-[[data-slot=filter-pills]]:shrink"
              >
                <SlotHomeContext value="page-bar">{controls?.render()}</SlotHomeContext>
              </div>
            )}
            {connection !== undefined && (
              // Alone in the bar row the phone has room for the word: a lone ring says nothing.
              <ConnectionIndicator
                connection={connection}
                className={cn('shrink-0', loneConnection && 'max-md:[&_[data-word]]:not-sr-only')}
              />
            )}
            {refresh !== undefined && <RefreshButton {...refresh} />}
            {layout !== undefined && search === undefined && <LayoutMenu layout={layout} />}
            {layout !== undefined && <LayoutToggle layout={layout} data-slot="page-bar-layout" />}
            {recordNav}
            {favorite !== undefined && <FavoriteToggle {...favorite} />}
            {settings !== undefined && <SettingsButton settings={settings} />}
            {bandActions && <PageActions actions={list} primaryLast />}
          </div>
        </div>
        {named && tabsNode && (
          // With an identity the tabs take the line under it, so the face and name keep their room.
          <div data-slot="page-bar-tabs-row" className="flex min-w-0 items-center">
            {tabsNode}
          </div>
        )}
      </div>
      {search !== undefined && (
        // Below the sticky band, so the band stays one line tall and the search scrolls away with the page.
        <div
          data-slot="page-bar-search-line"
          className="flex items-center gap-2 @wide:hidden in-data-fill:px-[max(var(--basalt-page-gutter,0px),--spacing(1))] in-data-fill:pt-2"
        >
          <SearchBox search={search} className="flex min-w-0 flex-1" />
          {/* Beside the search, where there is room: in the band it would cut the tabs. */}
          {layout !== undefined && <LayoutMenu layout={layout} />}
        </div>
      )}
    </>
  )
}
