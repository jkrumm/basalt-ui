import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import type { LiHTMLAttributes, MouseEvent, PointerEvent, ReactElement } from 'react'
import { cn } from '../core/cn'
import { HostTitleContext } from '../core/could-not-load'
import { AppLink } from '../core/link'
import type { CalendarDate } from '../core/format'
import { NO_STORE, scopeOf, storeOf } from '../core/focus-store'
import { indexById, markedRow } from '../core/list-link'
import type { Action } from '../core/action'
import { ObjectMenu } from '../core/object-menu'
import type { ObjectMenuTrigger } from '../core/object-menu'
import { bindActions, elementTarget } from '../core/standard-actions'
import { useStandardActions } from '../core/use-standard-actions'
import { useFormat } from '../core/format'
import { useIntl } from '../core/provider-props'
import { lists } from '../core/messages/lists'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { itemsEmpty } from '../core/phase'
import type { FrameState } from '../core/phase'
import type { IconComponent, ListFocus, Tone } from '../core/ports'
import { Avatar } from '../ui/avatar'
import { Card, CardBand, CardPhase, Inset } from '../ui/card'
import { Status } from '../ui/status'
import { bodyHeight, listRows, ScrollRegion } from './bar-list-scroll'
import type { ListRows } from './bar-list-scroll'
import type { CardTarget, FrameHead } from './contract'
import {
  groupByDay,
  isInstant,
  isLongBody,
  periodOf,
  toInstant,
  warnLargeFeed,
} from './event-list-model'
import type { Period } from './event-list-model'
import { usePeriodLabel } from './period-label'

/**
 * Who did it, with a face: the name prints beside it, the face is drawn in the lead column. An image
 * with no name is the entry's own picture: only the face draws.
 */
export type EventActor = (
  | {
      name: string
      /** An image URL; until it loads, and if it fails, the initials or the icon stay. */
      src?: string
    }
  | { name?: never; src: string }
) & {
  icon?: IconComponent
  /** `person` (default with a name) is a circle, `object` (default without) a rounded square. */
  shape?: 'person' | 'object'
}

/**
 * What an entry says. With a `title`, one line that truncates and a `body` under it that folds when
 * long. Without one the `body` is the entry (a note, a journal line): it prints whole, wrapped, its
 * line breaks kept.
 */
type EventText =
  | {
      /** What happened, one line; it truncates, never wraps. */
      title: string
      body?: string
    }
  | { title?: never; body: string }

/**
 * One event: a link, a button or inert. Declared here because `src/cards/contract.ts` has no
 * `EventList` entry yet.
 */
export type EventListItem = CardTarget &
  EventText & {
    /** The row's identity: unique and stable. */
    id: string
    /**
     * An instant, or a day (`'2026-07-18'`) for a record with no time of day: it is headed by that day
     * in every time zone and draws no clock time.
     */
    at: Date | number | CalendarDate
    /** A name, or a name with a face (an `Avatar` leads the row, in place of `icon`). */
    actor?: string | EventActor
    icon?: IconComponent
    /** A dot and a word for the entry's verdict, beside its time. */
    status?: { tone: Tone; label: string }
    chips?: readonly string[]
  }

export type EventListProps = FrameHead &
  FrameState & {
    /** Events in display order: the list never re-sorts. */
    items: readonly EventListItem[]
    /**
     * What an event offers: a right click, a long press and Shift+F10 on it list these. Without any
     * an event keeps the browser's menu.
     */
    actions?: readonly Action<EventListItem>[] | undefined
    /**
     * A number holds that many rows of height at every phase; more rows scroll. Default 5. `'fit'` sizes
     * the body to its entries instead: no fixed height and no inner scroll, so a short feed draws no
     * empty space and a long one reads whole in the page's own scroll.
     */
    bodyRows?: ListRows | 'fit'
    /**
     * `fold` (default) keeps a title to one line and folds a long body behind an expander. `whole`
     * prints every title and body in full, wrapped, line breaks kept: for a feed that is read, not
     * scanned. Pair it with `bodyRows: 'fit'`, so the entries scroll with the page.
     */
    text?: 'fold' | 'whole'
    /** Rows shown before, and added by each "Show more". Default 25. */
    pageSize?: number
    /**
     * How the feed is headed: `day` (default) is one header per day, Today and Yesterday first;
     * `period` is This week, Earlier this month, then each month by name and each earlier year.
     */
    group?: 'day' | 'period'
    /** The first day of the week for `group="period"`, 0 for Sunday. Default 1, Monday. */
    weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
    /**
     * The instant "Today" is measured from. Default: the client clock, read once after mount; until
     * then days read as dates, so the server markup and the hydrating paint match.
     */
    now?: Date | number
    /**
     * The focus the rows share with a `Schedule`, a table or a chart beside them: `useChartFocus`
     * from `basalt-ui/charts` over the same records, matched by `id`. Pointing at a row or focusing
     * it marks the record there and the reverse; with the focus' `pinBy`, a click pins it.
     */
    focus?: ListFocus<{ readonly id: string }>
  }

const DEFAULT_PAGE = 25

/** An outside web link: it leaves the app, so it opens in a new tab. */
const OUTSIDE_WEB = /^https?:\/\//i

const subscribeNever = (): (() => void) => () => {}

/** The client clock, read once after mount: a server render never reads `Date.now()`. */
function useClientClock(): number | null {
  const at = useRef<number | null>(null)
  return useSyncExternalStore(
    subscribeNever,
    () => (at.current ??= Date.now()),
    () => null,
  )
}

const BAR = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'

const FOLD =
  'relative shrink-0 border-0 bg-transparent p-0 text-xs font-medium text-muted-foreground hover:text-foreground focus-ring after:absolute after:-inset-2 pointer-coarse:after:-inset-3'

/** The face an actor draws: an object is a name with a face, a string is a name alone. */
const faceOf = (actor: EventListItem['actor']): EventActor | undefined =>
  typeof actor === 'object' ? actor : undefined

const idOf = (item: { readonly id: string }): string => item.id

const NO_ARRIVALS: ReadonlySet<string> = new Set()

type Arrivals = { ids: readonly string[]; arrived: ReadonlySet<string> }

/**
 * The ids that were not in the previous render's items, so a live feed shows what arrived. The first
 * render with rows, a feed that went empty and a feed whose rows were all replaced (a filter, a new
 * query) arrive nothing: those are a load, not an arrival. Held in state, derived while rendering, so
 * the row that arrived is drawn with its enter in the same commit. A row that arrives beyond the `shown`
 * rows is no arrival: "Show more" reveals it without an enter.
 */
function useArrivals(
  items: readonly { readonly id: string }[],
  shown: number,
): ReadonlySet<string> {
  const ids = items.map(idOf)
  const [state, setState] = useState<Arrivals | null>(null)
  if (ids.length === 0) {
    if (state !== null) setState(null)
    return NO_ARRIVALS
  }
  if (state === null) {
    setState({ ids, arrived: NO_ARRIVALS })
    return NO_ARRIVALS
  }
  if (state.ids.length === ids.length && state.ids.every((id, i) => id === ids[i])) {
    return state.arrived
  }
  const before = new Set(state.ids)
  const fresh = ids.filter((id) => !before.has(id))
  const next =
    fresh.length === ids.length
      ? NO_ARRIVALS
      : new Set(fresh.filter((id) => ids.indexOf(id) < shown))
  setState({ ids, arrived: next })
  return next
}

/** The index of the focus's pinned record, read from its store: the list renders when the pin moves. */
function usePinned(focus: ListFocus<{ readonly id: string }> | undefined): number | null {
  const store = focus === undefined ? NO_STORE : storeOf(focus)
  return useSyncExternalStore(
    store.subscribe,
    () => store.read().pinned,
    () => null,
  )
}

/**
 * The row's share of the `focus`: its props, what its own link or button does on focus and blur, and
 * the button that makes a pinning row reachable by key.
 */
type RowLink = {
  props: LiHTMLAttributes<HTMLLIElement> & { ref: (element: Element | null) => void }
  focus: { enter: () => void; leave: () => void } | undefined
  pin: { pinned: boolean; enter: () => void; leave: () => void } | undefined
}

/**
 * The rows' links: the store writes a row's `data-focused` and `data-dimmed` (a row the focus holds no
 * record for dims with the rest); `pinned` is the index of the pinned record, read by the list.
 */
function rowLinks(
  focus: ListFocus<{ readonly id: string }>,
  pinned: number | null,
): (id: string, opens: boolean) => RowLink {
  const store = storeOf(focus)
  const indexes = indexById(scopeOf(focus).items, idOf)
  const release = (): void => store.release(() => store.set(null))
  // A row that opens something is that link or button: its click never pins as well.
  return (id, opens) => {
    const index = indexes.get(id)
    const item = markedRow(store, index === undefined ? [] : [index], true)
    const click = opens ? undefined : item.onClick
    const focusOf =
      index === undefined ? undefined : { enter: () => store.set(index), leave: release }
    return {
      props: {
        'data-chart-mark': '',
        ref: item.ref,
        onPointerEnter: item.onPointerEnter,
        // `pointerover` too: a node leaving the DOM under the pointer makes React drop the enter.
        onPointerOver: item.onPointerEnter,
        onPointerDown: item.onPointerDown,
        onPointerLeave: (event: PointerEvent) => {
          if (event.pointerType !== 'touch') release()
        },
        ...(click !== undefined && {
          // The row is the control: its title button and its bare space pin alike, the fold does not.
          onClick: (event: MouseEvent) => {
            const fold =
              event.target instanceof Element &&
              event.target.closest('[data-slot="event-list-fold"]') !== null
            if (!fold) click()
          },
        }),
      } as RowLink['props'],
      focus: focusOf,
      pin:
        click === undefined || focusOf === undefined
          ? undefined
          : { pinned: pinned === index, ...focusOf },
    }
  }
}

/** A title that is a control (a link, a button, the pin), with its own ring. */
const TITLE =
  'm-0 min-h-6 max-w-full cursor-pointer rounded-chip border-0 bg-transparent p-0 text-left text-sm text-foreground focus-ring focus-visible:-outline-offset-2'

/** An entry's text printed whole: its line breaks kept, a long word broken rather than clipped. */
const WHOLE = 'whitespace-pre-line [overflow-wrap:anywhere]'

const MORE =
  'relative inline-flex h-6 items-center rounded-ctrl border-0 bg-secondary px-2 text-xs font-medium text-foreground shadow-raised hover:bg-accent focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11'

function EventSkeleton({ rows }: { rows: number }): ReactElement {
  return (
    <div aria-hidden="true" className="flex h-full flex-col overflow-clip">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-14 shrink-0 items-start gap-3 py-1.5">
          <div className={cn(BAR, 'size-5 rounded-full')} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className={cn(BAR, 'h-3.5 w-2/3')} />
            <div className={cn(BAR, 'h-3 w-1/3')} />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * A feed of things that happened, headed by day or (`group="period"`) by This week, Earlier this month,
 * month and year: a leading glyph or the actor's face joined to the next entry by a connector, the
 * actor and a sentence on line one, the time, a body and chips on line two. An item with `href` or
 * `onClick` opens from anywhere on its row (an outside `http(s)` `href` opens in a new tab), and one
 * dated by a day (`at: '2026-07-18'`) draws no time.
 * A long body under a title folds to one line with an expander (`text="whole"` prints every title and
 * body in full instead); an entry with no `title` is its body, printed whole with its line breaks. A `status` is the entry's verdict beside its time. It reads in
 * order; a table compares rows. By default it holds one body height at every phase and scrolls past `bodyRows`. It
 * never windows: it shows `pageSize` rows and a "Show more" control, and warns once in development
 * above 200 rows. `bodyRows: 'fit'` drops the fixed body for a feed as tall as its entries. A row whose
 * `id` was not in the previous render enters with the shipped enter motion (none under reduced
 * motion), so a live feed shows what arrived; the first render with rows and a list replaced whole
 * enter nothing.
 * Context menu: a right click, a long press or Shift+F10 on an event lists its `actions`, then Open
 * for one with `href` or `onClick`, Open in new tab and Copy link for one with `href`; an event with
 * none of them keeps the browser's menu.
 *
 * @useWhen a card lists activity, history or an audit trail in the order it happened
 * @neverWhen the rows are compared by columns (use a table) or ranked by one number (use a bar list)
 * @instead Schedule, IntervalTrack, DataTable
 *
 * @example
 * <EventList
 *   title="Activity"
 *   items={[{ id: 'e1', at: Date.now(), actor: 'Ada', title: 'merged #482', chips: ['main'] }]}
 *   phase={query}
 * />
 * <EventList title="How it came to be" text="whole" bodyRows="fit" items={signals} />
 * <EventList title="Journal" items={[{ id: 'j1', at: '2026-07-18', title: 'Bowline', href: 'https://example.com/j/1' }]} />
 * <EventList title="Notes" items={[{ id: 'n1', at: '2026-07-18', body: 'Dressed it twice. The second try held.', status: { tone: 'good', label: 'Held' } }]} />
 */
export function EventList(props: EventListProps): ReactElement {
  const { items, pageSize = DEFAULT_PAGE, now, phase, empty } = props
  const fit = props.bodyRows === 'fit'
  const rows = listRows(typeof props.bodyRows === 'number' ? props.bodyRows : undefined)
  const { title, subtitle, icon, info, headingLevel } = props
  const f = useFormat()
  const { timeZone } = useIntl()
  const t = useMessages(lists, common)
  const label = usePeriodLabel()
  const labelId = useId()
  const clock = useClientClock()
  const [pages, setPages] = useState(1)
  useEffect(() => warnLargeFeed(items.length), [items.length])
  const arrivals = useArrivals(items, pageSize * pages)

  const today = now !== undefined ? toInstant(now) : clock === null ? null : new Date(clock)
  const dayOf = (at: Date): string => f.date(at, 'short')
  const shown = items.slice(0, pageSize * pages)
  const remaining = items.length - shown.length
  // Period headings need a "now": until the client clock is read they read as dates, as days do.
  const byPeriod = props.group === 'period' && today !== null
  const periodFor = (at: Date): Period =>
    periodOf(at, today ?? at, {
      timeZone,
      days: false,
      ...(props.weekStartsOn !== undefined && { weekStartsOn: props.weekStartsOn }),
    })
  const groups = groupByDay(shown, byPeriod ? (at) => periodFor(at).key : dayOf, timeZone)
  const headed = groups.some((g) => isInstant(g.day))
  const lead = items.some((item) => item.icon !== undefined || faceOf(item.actor) !== undefined)
  const yesterday = today === null ? null : new Date(today.getTime() - 86_400_000)
  const heading = (day: Date): string => {
    if (byPeriod) return label(periodFor(day), day)
    if (today !== null && dayOf(day) === dayOf(today)) return label(periodOf(day, day), day)
    if (yesterday !== null && dayOf(day) === dayOf(yesterday)) {
      return label(periodOf(day, new Date(day.getTime() + 86_400_000)), day)
    }
    return `${f.date(day, 'weekday')}, ${f.date(day, 'short')}`
  }
  const emptyState = itemsEmpty(empty, items.length === 0, t('lists.noEvents'))
  // The pin changes the list (its rows' pin buttons); a hover changes only the rows the store paints.
  const pinned = usePinned(props.focus)
  const linkOf = props.focus === undefined ? undefined : rowLinks(props.focus, pinned)
  const actions = props.actions ?? []
  const standard = useStandardActions()

  return (
    <div data-slot="event-list" className="@container min-w-0 [:where(&:only-child)]:h-full">
      <Card flush>
        <CardBand
          title={title}
          {...(subtitle !== undefined && { subtitle })}
          {...(icon !== undefined && { icon })}
          {...(info !== undefined && { info })}
          {...(headingLevel !== undefined && { headingLevel })}
        />
        <Inset className="flex grow flex-col" style={fit ? undefined : bodyHeight(rows, 14)}>
          <HostTitleContext.Provider value={title}>
            <CardPhase
              phase={phase}
              empty={emptyState}
              skeleton={<EventSkeleton rows={rows} />}
              className="flex flex-1 flex-col"
            >
              {() => (
                <ScrollRegion label={title} fit={fit}>
                  {groups.map((g) => {
                    const headerId = `${labelId}-${g.id}`
                    return (
                      <section key={g.id} data-slot="event-list-day">
                        {headed && (
                          <h3
                            id={headerId}
                            data-slot="event-list-header"
                            className="sticky top-0 z-sticky m-0 flex h-6 items-center gap-1 bg-inset text-xs font-medium text-muted-foreground"
                          >
                            {isInstant(g.day) ? heading(g.day) : ''}
                            <span className="font-normal">
                              · {t('lists.eventCount', g.items.length)}
                            </span>
                          </h3>
                        )}
                        <ol
                          // The explicit role is deliberate: `list-style: none` makes Safari drop the implicit one.
                          // oxlint-disable-next-line jsx-a11y/no-redundant-roles
                          role="list"
                          {...(headed ? { 'aria-labelledby': headerId } : { 'aria-label': title })}
                          className="m-0 list-none p-0"
                        >
                          {g.items.map((item, i) => {
                            const opens = item.href !== undefined || item.onClick !== undefined
                            return (
                              <ObjectMenu
                                key={item.id}
                                enabled={actions.length > 0 || opens}
                                groups={({ host }) => [
                                  bindActions(actions, item),
                                  standard(
                                    elementTarget(
                                      host.querySelector('[data-slot="event-list-target"]'),
                                    ),
                                  ),
                                ]}
                              >
                                {(menu) => (
                                  <Row
                                    menu={menu}
                                    actionable={actions.length > 0}
                                    link={linkOf?.(item.id, opens)}
                                    item={item}
                                    full={props.text === 'whole'}
                                    lead={lead}
                                    first={i === 0}
                                    arrived={arrivals.has(item.id)}
                                    dated={byPeriod}
                                    last={i === g.items.length - 1}
                                  />
                                )}
                              </ObjectMenu>
                            )
                          })}
                        </ol>
                      </section>
                    )
                  })}
                  {remaining > 0 && (
                    <div className="flex justify-center py-2">
                      <button
                        type="button"
                        data-slot="event-list-more"
                        className={MORE}
                        onClick={() => setPages((n) => n + 1)}
                      >
                        {t('lists.showMore', remaining)}
                      </button>
                    </div>
                  )}
                </ScrollRegion>
              )}
            </CardPhase>
          </HostTitleContext.Provider>
        </Inset>
      </Card>
    </div>
  )
}

function Row({
  item,
  lead,
  first,
  last,
  dated,
  link,
  menu,
  actionable,
  full,
  arrived,
}: {
  /** The row was not in the previous render: it enters with the part's enter, which reduced motion drops. */
  arrived: boolean
  /** Print the title and the body whole: nothing truncates or folds. */
  full: boolean
  menu: ObjectMenuTrigger
  actionable: boolean
  link: RowLink | undefined
  item: EventListItem
  lead: boolean
  first: boolean
  last: boolean
  /** The time carries its day: a period heading names a span, not a day. */
  dated: boolean
}): ReactElement {
  const f = useFormat()
  const t = useMessages(lists, common)
  const bodyId = useId()
  const { timeZone } = useIntl()
  const [open, setOpen] = useState(false)
  const at = toInstant(item.at, timeZone)
  const valid = isInstant(at)
  const day = typeof item.at === 'string' ? item.at : undefined
  // A day has no time of day to print; under a period heading it still names which day.
  const time = !valid
    ? '—'
    : day === undefined
      ? dated
        ? `${f.date(at, 'day')}, ${f.time(at)}`
        : f.time(at)
      : dated
        ? f.date(at, 'day')
        : undefined
  const opens = item.href !== undefined || item.onClick !== undefined
  const Icon = item.icon
  const face = faceOf(item.actor)
  const name = typeof item.actor === 'string' ? item.actor : item.actor?.name
  // Without a title the body is the entry: it takes line one, whole.
  const whole = item.title === undefined
  const under = whole ? undefined : item.body
  const folds = !full && under !== undefined && isLongBody(under)
  // A whole body takes its own block under the meta line; a short folding one sits in it.
  const block = full ? under : undefined
  const inline = folds || full ? undefined : under
  const wraps = whole || full
  const text = (
    <>
      {name !== undefined && <span className="font-medium">{name} </span>}
      {item.title ?? item.body}
    </>
  )
  const control = cn(TITLE, wraps ? WHOLE : 'truncate')
  // The target's hit area is stretched over the row; the fold, drawn later, stays above it.
  const target = {
    'data-slot': 'event-list-target',
    className: cn(control, 'no-underline after:absolute after:inset-0'),
  }
  const external =
    typeof item.href === 'string' && OUTSIDE_WEB.test(item.href) ? item.href : undefined
  const title =
    external !== undefined ? (
      <a href={external} target="_blank" rel="noopener noreferrer" {...target}>
        {text}
      </a>
    ) : item.href !== undefined ? (
      <AppLink href={item.href} {...target}>
        {text}
      </AppLink>
    ) : item.onClick !== undefined ? (
      <button type="button" onClick={item.onClick} {...target}>
        {text}
      </button>
    ) : link?.pin !== undefined ? (
      <button
        type="button"
        data-slot="event-list-pin"
        aria-pressed={link.pin.pinned}
        className={control}
        onFocus={link.pin.enter}
        onBlur={link.pin.leave}
      >
        {text}
      </button>
    ) : undefined
  return (
    <li
      data-slot="event-list-row"
      data-event-id={item.id}
      {...menu}
      {...link?.props}
      // An event with actions and nothing to focus is its own tab stop, for the menu key.
      {...(actionable && title === undefined && !folds && { tabIndex: 0 })}
      // The target's focus bubbles to the row: it marks the row's record, as pointing at it does.
      {...(opens &&
        link?.focus !== undefined && {
          onFocus: link.focus.enter,
          onBlur: link.focus.leave,
        })}
      className={cn(
        'relative flex min-h-14 items-start gap-3 py-1.5 data-popup-open:rounded-ctrl data-popup-open:bg-accent',
        arrived && 'animate-enter-item',
        actionable && 'focus-ring focus-visible:-outline-offset-2',
        link !== undefined && 'rounded-ctrl data-focused:bg-accent',
        opens && 'rounded-ctrl hover:bg-accent',
        link?.pin !== undefined && 'cursor-pointer',
      )}
    >
      {lead && (
        <>
          {/* The rail runs behind the lead column, 2 px clear of each face: one line per group. */}
          {!first && (
            <span
              aria-hidden="true"
              data-slot="event-list-connector"
              className="absolute top-0 left-[9.5px] h-1 w-px bg-border"
            />
          )}
          {!last && (
            <span
              aria-hidden="true"
              data-slot="event-list-connector"
              className="absolute top-7 bottom-0 left-[9.5px] w-px bg-border"
            />
          )}
          <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground">
            {face !== undefined ? (
              <Avatar
                size="sm"
                name={face.name ?? item.title ?? item.body ?? ''}
                shape={face.shape ?? (face.name === undefined ? 'object' : 'person')}
                aria-hidden="true"
                {...(face.src !== undefined && { src: face.src })}
                {...(face.icon !== undefined && { icon: face.icon })}
              />
            ) : (
              Icon !== undefined && <Icon className="size-icon" aria-hidden="true" />
            )}
          </span>
        </>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          data-slot="event-list-line"
          // A control truncates itself: a clipping line would cut its focus ring.
          className={cn(
            'text-sm',
            title !== undefined ? 'flex min-w-0' : wraps ? WHOLE : 'truncate',
          )}
        >
          {title ?? text}
        </span>
        {(time !== undefined ||
          item.status !== undefined ||
          inline !== undefined ||
          (item.chips?.length ?? 0) > 0) && (
          <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            {time !== undefined && (
              <time
                data-slot="event-list-time"
                className="shrink-0 tabular-nums"
                {...(valid && { dateTime: day ?? at.toISOString() })}
              >
                {time}
              </time>
            )}
            {item.status !== undefined && (
              <Status tone={item.status.tone} className="shrink-0 text-xs">
                {item.status.label}
              </Status>
            )}
            {inline !== undefined && (
              <span data-slot="event-list-body" className="min-w-0 truncate">
                {inline}
              </span>
            )}
            {item.chips?.map((chip) => (
              <span
                key={chip}
                data-slot="event-list-chip"
                className="shrink-0 rounded-chip bg-selected px-1.5 text-xs text-foreground"
              >
                {chip}
              </span>
            ))}
          </span>
        )}
        {block !== undefined && (
          <span data-slot="event-list-body" className={cn('text-xs text-muted-foreground', WHOLE)}>
            {block}
          </span>
        )}
        {folds && (
          <span className="flex min-w-0 items-baseline gap-2 text-xs text-muted-foreground">
            <span
              id={bodyId}
              data-slot="event-list-body"
              data-folded={open ? undefined : ''}
              className={cn('min-w-0 flex-1', open ? 'whitespace-pre-line' : 'truncate')}
            >
              {under}
            </span>
            <button
              type="button"
              data-slot="event-list-fold"
              aria-expanded={open}
              aria-controls={bodyId}
              className={FOLD}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? t('lists.collapseBody') : t('common.more')}
            </button>
          </span>
        )}
      </span>
    </li>
  )
}
