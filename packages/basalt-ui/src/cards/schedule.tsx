/**
 * `Schedule`: events on a calendar in three views. Week and day are a time grid (an hour gutter,
 * an all-day row, events placed by start and end, overlapping events side by side, the now line on
 * today's column); month is a 7 by 6 grid of days with one row per event that fits the day's cell and "+N more" for the rest.
 * A header holds the date stepper (`DateStepper`: previous, Today, next, a calendar), the range and the view switch; a rail beside it (from the
 * wide container tier) holds the mini month and the next events. Below the regular tier the week is
 * its anchor day under a week strip. The view and the day are URL fields; an event is a record link
 * (`href`, which `usePeek` opens) or calls `onOpen`. With `focus`, an event shares hover and pin
 * with the lists beside it.
 */
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type {
  ComponentType,
  CSSProperties,
  FocusEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from 'react'
import { useCoarsePointer } from '../common/use-media-query'
import { HIT_FINE } from '../common/hit-floor'
import { useIsomorphicLayoutEffect } from '../common/isomorphic-layout-effect'
import { DateStepper } from '../core/date-stepper'
import { cn, vars } from '../core/cn'
import type { CalendarDate } from '../core/format'
import { useFormat } from '../core/format'
import { scopeOf, storeOf } from '../core/focus-seam'
import { indexById } from '../core/list-link'
import { AppLink } from '../core/link'
import type { Action } from '../core/action'
import { ObjectMenu } from '../core/object-menu'
import { OfflineLine } from '../core/offline-line'
import { useStandardActions } from '../core/use-standard-actions'
import { bindActions, elementTarget } from '../core/standard-actions'
import { schedule as scheduleMessages } from '../core/messages/schedule'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { resolvePhase } from '../core/phase'
import { MARK_OUTLINE } from '../core/mark-tone'
import type { ControlHandle, ListFocus, Phase, QueryStateLike, Tone, LinkHref } from '../core/ports'
import { useNow } from '../core/use-now'
import {
  addDays,
  isCalendarDate,
  monthGridOf,
  startOfMonth,
  todayIn,
  useCalendarDefaults,
  weekOf,
  zonedDay,
  zonedInstant,
} from '../core/zoned'
import type { Weekday } from '../core/zoned'
import { ScrollArea } from '../ui/scroll-area'
import { Segmented } from '../ui/segmented'
import {
  allDayOn,
  eventsOn,
  firstMinute,
  isPast,
  msOf,
  placeDay,
  upNext as nextEvents,
} from './schedule-model'
import type { PlacedEvent, ScheduleEvent, ScheduleView } from './schedule-model'

export type { ScheduleEvent, ScheduleInstant, ScheduleView } from './schedule-model'

/** Per-day dots on the mini month: a tone, or up to three. */
export type ScheduleMarks = Readonly<Partial<Record<CalendarDate, Tone | readonly Tone[]>>>

/**
 * What the rail's mini month is handed: `Calendar` from `basalt-ui/ui/calendar` fits it. A port,
 * so the cards entry never loads the calendar's date library for an app that shows no rail.
 */
export type MiniMonthLike = ComponentType<{
  'aria-label': string
  value: CalendarDate
  onValueChange: (day: CalendarDate) => void
  defaultMonth: CalendarDate
  today: CalendarDate
  marks: ScheduleMarks
  size: 'sm'
  weekStart: Weekday
}>

/** A field the schedule reads and writes: a `field` handle from `basalt-ui/router` fits it. */
type FieldOf<T> = Pick<ControlHandle<T>, 'useValue'>

export type ScheduleProps<E extends ScheduleEvent = ScheduleEvent> = {
  /** The schedule's accessible name. */
  label: string
  /** `undefined` while the first load runs: the grid draws with no events. */
  events: readonly E[] | undefined
  /** The load state, as on every frame: a `Phase` or a query result. */
  phase?: Phase | QueryStateLike | undefined
  /** `field.enum(['week', 'month', 'day'], 'week')`: the view lives in the URL. */
  view: FieldOf<ScheduleView>
  /** `field.string('')`: the shown day as `YYYY-MM-DD`, empty for today. */
  date: FieldOf<string>
  /** The event's record page: each event is a link, so `usePeek` opens it and the URL holds it. */
  href?: ((event: E) => LinkHref) | undefined
  /** Called with the event's id when it is activated (with `href` too, before the link runs). */
  onOpen?: ((id: string) => void) | undefined
  /**
   * What an event offers: a right click, a long press and Shift+F10 on it list these, then Open
   * where `href` or `onOpen` gives it somewhere to go, and Open in new tab and Copy link where
   * `href` makes it a link.
   */
  actions?: readonly Action<E>[] | undefined
  /** Called with the start of an empty hour the user clicks; creating the event is the app's. */
  onSlot?: ((start: number) => void) | undefined
  /** The hours the time grid spans, `[from, to)`. Default the whole day, `[0, 24]`. */
  hours?: readonly [number, number] | undefined
  /**
   * The hour at the top of the time grid when it first draws. Without it the grid opens on the
   * shown days' events: the earliest one an hour below the top, all of them when they fit, and the
   * now line when today's current time falls among them (8:00 on days with no timed event).
   */
  scrollTo?: number | undefined
  /**
   * The height of one hour in the time grid, px (default 64); `'fit'` sizes the `hours` window to the
   * grid's own height so it shows with no scrolling, never below 36 px an hour (below that the grid
   * scrolls again).
   */
  hourPx?: number | 'fit' | undefined
  /**
   * The focus the events share with a list, a table or a chart beside them: `useChartFocus` from
   * `basalt-ui/charts` over the same records, matched by `id`. Pointing at an event marks the
   * record there and the reverse; with the focus' `pinBy`, a click pins it.
   */
  focus?: ListFocus<{ readonly id: string }> | undefined
  /**
   * The rail beside the grid, from the wide container tier: `month` is the mini month
   * (`Calendar` from `basalt-ui/ui/calendar`), `upNext` the count of next events (default 3, 0 for
   * none). `content` is drawn under them: a list that shares the `focus` (with `upNext: 0` it takes
   * the next events' place). `false` draws no rail.
   */
  rail?:
    | {
        month?: MiniMonthLike | undefined
        upNext?: number | undefined
        content?: ReactNode | undefined
      }
    | false
    | undefined
  /** A fixed clock (a screenshot, a story). Default the live minute from `useNow`. */
  now?: number | undefined
}

const HOUR_PX = 64
/** The least an hour draws when `hourPx` is `'fit'`, px: a half-hour event keeps its compact line. */
const FIT_FLOOR_PX = 36
/** The least an event draws, px: a 15-minute event is one compact line. */
const MIN_EVENT_PX = 29
/** The least on a coarse pointer: the 44 px touch target plus the gap under it. */
const MIN_TOUCH_EVENT_PX = 47
/** The gap under an event, px, so two back-to-back events read as two. */
const EVENT_GAP = 3
/** Below this height an event is one line: title and time side by side. */
const COMPACT_PX = 48
/** A title line, a time line and a hairline of air: a shared-lane event from this height shows its time under the title. */
const TWO_LINES_PX = 44
const MONTH_ROWS = 3
/** The air beside an event inside its lane, px: 2 on each side. */
const LANE_AIR = 4
/** The least a lane draws, px: the fine-pointer hit floor and the air beside it. */
// One px of slack: the browser rounds a lane's share down, and an exact floor measures 23.98.
const MIN_LANE_PX = HIT_FINE + LANE_AIR + 1
/** The least a day column draws once a week holds lanes, px: its weekday and date head still fit. */
const MIN_DAY_PX = 60
/** The hour gutter's width, px (`w-14`). */
const GUTTER_PX = 56
/** Room for the body's reserved scrollbar, so the last lane is never under it: a native bar at most. */
const SCROLLBAR_PX = 16
/** Px above the first shown hour, so its gutter label is not cut by the scroller's top edge. */
const LABEL_CLEAR = 12
const NOW_TICK = 60_000

/**
 * An event's fill: the tone's tint over the card color, so the fill is opaque and no hour line
 * shows through an event (the tint tokens alone are mixed with transparent).
 */
const TONE_FILL: Record<Tone, string> = {
  neutral: 'before:bg-selected',
  accent: 'before:bg-selected',
  good: 'before:bg-good-tint',
  warn: 'before:bg-warn-tint',
  bad: 'before:bg-bad-tint',
  info: 'before:bg-info-tint',
}

/** The base the tint sits on; `isolate` keeps the tint layer under the event's own text. */
const FILL_BASE =
  'isolate bg-surface before:absolute before:inset-0 before:-z-1 before:rounded-ctrl before:content-[""]'

/** A clipped line in a timed or all-day block is meant to be there, so `shot detect` skips it. */
const CLIPPED = 'a narrow calendar block holds one line; the event is named in full'

const TONE_DOT: Record<Tone, string> = {
  neutral: 'bg-faint',
  accent: 'bg-brand',
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
}

const isOutline = (e: ScheduleEvent): boolean => e.emphasis === 'outline'

/** The all-day and timed blocks' surface: the tint fill, or the outline with an opaque card color. */
const blockSurface = (e: ScheduleEvent): string =>
  isOutline(e)
    ? cn('bg-surface', MARK_OUTLINE[e.tone ?? 'neutral'])
    : cn(FILL_BASE, TONE_FILL[e.tone ?? 'neutral'])

const px = (minutes: number, hourPx: number): number => (minutes * hourPx) / 60

/** The shown day: the field's value when it is a day, else today. */
function anchorOf(value: string, today: CalendarDate): CalendarDate {
  return value !== '' && isCalendarDate(value) ? value : today
}

const utcDay = (day: CalendarDate): number => Date.parse(`${day}T00:00:00Z`)

/** `formatRange` keeps one year when both ends share it. */
function rangeTitle(
  view: ScheduleView,
  anchor: CalendarDate,
  days: readonly CalendarDate[],
  locale: string,
): string {
  if (view === 'month') {
    return new Intl.DateTimeFormat(locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(utcDay(anchor))
  }
  if (view === 'day') {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(utcDay(anchor))
  }
  const first = days[0] ?? anchor
  const last = days.at(-1) ?? anchor
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).formatRange(utcDay(first), utcDay(last))
}

type Activate<E extends ScheduleEvent> = {
  actions: readonly Action<E>[]
  href: ((event: E) => LinkHref) | undefined
  onOpen: ((id: string) => void) | undefined
  /** The event's share of the `focus`, or `undefined` without one. */
  mark: ((id: string) => EventMark) | undefined
}

/**
 * What an event's wrapper takes from the shared focus. The wrapper draws no box (the link port
 * forwards no such props), so the event styles itself from it and the ref hands over the event.
 */
type EventMark = {
  'data-chart-mark': ''
  ref: (element: HTMLSpanElement | null) => void
  onPointerEnter: () => void
  onPointerOver: () => void
  onPointerLeave: (event: PointerEvent) => void
  onFocus: () => void
  onBlur: (event: FocusEvent) => void
  /** The record a click on the event pins (the schedule's one click listener reads it). */
  'data-schedule-record': string
}

const idOf = (item: { readonly id: string }): string => item.id

/**
 * Each event's mark by id: the store writes the wrapper's `data-focused` and `data-dimmed` (a record the
 * focus holds none of dims with the rest), and a step scrolls the event inside it into view. A pointer
 * only highlights; the event's key focus brings the record into view in the lists beside.
 */
function eventMarks(focus: ListFocus<{ readonly id: string }>): (id: string) => EventMark {
  const store = storeOf(focus)
  const indexes = indexById(scopeOf(focus).items, idOf)
  const release = (): void => store.release(() => store.set(null))
  return (id) => {
    const index = indexes.get(id)
    const point = (): void => (index === undefined ? store.set(null) : store.point(index))
    return {
      'data-schedule-record': id,
      'data-chart-mark': '',
      ref: store.mark(index === undefined ? [] : [index], (element) => element.firstElementChild),
      onPointerEnter: point,
      // `pointerover` too: a node leaving the DOM under the pointer makes React drop the enter.
      onPointerOver: point,
      onPointerLeave: (event) => {
        if (event.pointerType !== 'touch') release()
      },
      onFocus: () => store.set(index ?? null),
      onBlur: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) release()
      },
    }
  }
}

/**
 * Pins the clicked event's record. A window listener in the capture phase: an app's peek takes a
 * plain link click at the document and stops it, so no handler on the event itself would run.
 */
function usePinClicks(
  focus: ListFocus<{ readonly id: string }> | undefined,
): RefObject<HTMLElement | null> {
  const root = useRef<HTMLElement>(null)
  const onClick = useEffectEvent((event: MouseEvent) => {
    const { target, button, metaKey, ctrlKey, shiftKey, altKey } = event
    // A modified click opens the record elsewhere: it pins nothing here.
    if (focus === undefined || button !== 0 || metaKey || ctrlKey || shiftKey || altKey) return
    if (!(target instanceof Element) || root.current?.contains(target) !== true) return
    // Not `data-event-id`: an `EventList` in the rail carries that, and its row pins itself.
    const id = target.closest('[data-schedule-record]')?.getAttribute('data-schedule-record')
    const index = scopeOf(focus).items.findIndex((item) => item.id === id)
    const store = storeOf(focus)
    if (index >= 0 && store.options().pinBy !== undefined) store.click(index, undefined)
  })
  useEffect(() => {
    const listen = (event: MouseEvent): void => onClick(event)
    window.addEventListener('click', listen, true)
    return () => window.removeEventListener('click', listen, true)
  }, [])
  return root
}

/**
 * How an event draws while its record is focused, and while another one is. The hairline stays off an
 * event that holds the keyboard: the focus ring is the outline there.
 */
const FOCUSED =
  '[[data-focused]>&]:not-focus-visible:outline-1 [[data-focused]>&]:not-focus-visible:-outline-offset-1 [[data-focused]>&]:not-focus-visible:outline-foreground/50 [[data-focused]>&]:not-focus-visible:outline-solid [[data-focused]>&]:opacity-100'
// A past event takes muted ink, never a faded box: opacity takes its text under the contrast floor.
const dimmedClass = (past: boolean): string =>
  cn('[[data-dimmed]>&]:opacity-70', past && 'text-muted-foreground')

/** An event's target: a record link when `href` is given, else a button that calls `onOpen`. */
function EventTarget<E extends ScheduleEvent>({
  event,
  activate,
  className,
  style,
  label,
  slot,
  children,
}: {
  event: E
  activate: Activate<E>
  className: string
  style?: CSSProperties | undefined
  label: string
  slot: string
  children: ReactNode
}): ReactElement {
  const standard = useStandardActions()
  const { actions } = activate
  const open = (): void => activate.onOpen?.(event.id)
  // The ring sits inside the event: an event meets its column's edge, where an outer ring is clipped.
  const ringed = cn(className, FOCUSED, 'focus-visible:-outline-offset-2')
  const mark = activate.mark?.(event.id)
  const linked = activate.href !== undefined
  const target =
    activate.href === undefined ? (
      <button
        type="button"
        data-slot={slot}
        {...(isOutline(event) && { 'data-emphasis': 'outline' })}
        aria-label={label}
        className={ringed}
        style={style}
        onClick={open}
      >
        {children}
      </button>
    ) : (
      <AppLink
        href={activate.href(event)}
        data-slot={slot}
        {...(isOutline(event) && { 'data-emphasis': 'outline' })}
        aria-label={label}
        className={ringed}
        onClick={open}
      >
        {children}
      </AppLink>
    )
  const hasMenu = actions.length > 0 || linked || activate.onOpen !== undefined
  if (!hasMenu && mark === undefined) return target
  return (
    <ObjectMenu
      enabled={hasMenu}
      groups={({ host }) => [
        bindActions(actions, event),
        // A plain button with no `onOpen` opens nothing, so it is no target.
        standard(
          linked || activate.onOpen !== undefined ? elementTarget(host.firstElementChild) : {},
        ),
      ]}
    >
      {(menu) => (
        // A link takes its placement from this wrapper: the link port forwards no `style`.
        <span className="contents" {...(linked && { style })} {...mark} {...menu}>
          {target}
        </span>
      )}
    </ObjectMenu>
  )
}

function ToneDot({ tone, className }: { tone: Tone; className?: string }): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={cn('size-1.5 shrink-0 rounded-full', TONE_DOT[tone], className)}
    />
  )
}

/**
 * Events on a calendar: a week or a day by the hour, or a month of days, with the now line, a
 * header that moves through time and an optional rail with the mini month and the next events.
 * The view and the shown day are URL fields, so a shared link opens the same week. Instants are
 * placed in the zone and the week start of the app's format defaults (`BasaltProvider`
 * `timeZone` and `locale`). Each event is a record link when `href` is given, so the app's
 * `usePeek` opens it beside the schedule, the URL holds it and Escape returns focus to it.
 * Context menu: a right click, a long press or Shift+F10 on an event lists its `actions`, then Open
 * where `href` or `onOpen` gives it somewhere to go, and Open in new tab and Copy link where `href`
 * makes it a link. An event with none of these keeps the browser menu.
 *
 * @useWhen dated events with a start and an end are read by the day and the hour: deliveries, calls, shifts, bookings
 * @neverWhen the events are a feed in time order with no grid (use EventList), or spans on rows over one axis are compared (use IntervalTrack)
 * @instead EventList, IntervalTrack
 *
 * @example
 * <Schedule
 *   label="Deliveries"
 *   events={query.data}
 *   phase={query}
 *   view={store.field.view}
 *   date={store.field.date}
 *   href={(e) => navTarget(linkOptions({ to: '/deliveries/$id', params: { id: e.id } }))}
 *   rail={{ month: Calendar }}
 * />
 */
export function Schedule<E extends ScheduleEvent>(props: ScheduleProps<E>): ReactElement {
  const { label, events, phase, href, onOpen, onSlot, rail } = props
  const [h0, h1] = props.hours ?? [0, 24]
  const t = useMessages(scheduleMessages, common)
  const f = useFormat()
  const { locale, timeZone, weekStart } = useCalendarDefaults()
  const live = useNow(NOW_TICK)
  const now = props.now ?? live
  const today = todayIn(now, timeZone)
  const [view, setView] = props.view.useValue()
  const [dateValue, setDate] = props.date.useValue()
  const anchor = anchorOf(dateValue, today)
  const resolved = resolvePhase({ phase, empty: null })
  const shown = resolved.body ? (events ?? []) : []
  const root = usePinClicks(props.focus)
  const mark = props.focus === undefined ? undefined : eventMarks(props.focus)
  const activate: Activate<E> = { actions: props.actions ?? [], href, onOpen, mark }

  const days = view === 'day' ? [anchor] : weekOf(anchor, weekStart)
  const goTo = (day: CalendarDate): void => setDate(day === today ? '' : day)
  const viewOptions = [
    { value: 'day', label: t('schedule.day') },
    { value: 'week', label: t('schedule.week') },
    { value: 'month', label: t('schedule.month') },
  ]

  return (
    <section
      ref={root}
      data-slot="schedule"
      aria-label={label}
      aria-busy={resolved.tag === 'loading' ? true : undefined}
      className="@container flex h-full min-h-0 min-w-0 flex-col"
    >
      <div data-slot="schedule-header" className="flex flex-wrap items-center gap-2 px-3 py-2">
        <DateStepper
          size="sm"
          label={t('schedule.period')}
          unit={view}
          value={dateValue}
          onValueChange={setDate}
          timeZone={timeZone}
          now={now}
        />
        <h2
          data-slot="schedule-range"
          aria-live="polite"
          className="m-0 min-w-0 flex-1 truncate text-sm font-medium"
        >
          {rangeTitle(view, anchor, days, locale)}
        </h2>
        <div className="hidden @regular:block">
          <Segmented
            size="sm"
            aria-label={t('common.view')}
            value={view}
            onValueChange={(v) => setView(v as ScheduleView)}
            options={viewOptions}
          />
        </div>
        {/* Below the regular tier a week is drawn as its day, so the switch offers the day and the month. */}
        <div className="w-full @regular:hidden">
          <Segmented
            size="sm"
            fill
            aria-label={t('common.view')}
            value={view === 'month' ? 'month' : 'day'}
            onValueChange={(v) => setView(v as ScheduleView)}
            options={viewOptions.filter((o) => o.value !== 'week')}
          />
        </div>
      </div>
      {resolved.tag === 'error' && (
        <p data-slot="schedule-error" role="alert" className="m-0 px-3 pb-2 text-xs text-bad">
          {resolved.message ?? t('schedule.failed')}
        </p>
      )}
      {resolved.tag === 'offline' && (
        <output data-slot="schedule-offline" className="block px-3 pb-2">
          <OfflineLine />
        </output>
      )}
      {resolved.tag === 'stale' && resolved.refreshFailed && (
        <output
          data-slot="schedule-stale"
          className="block px-3 pb-2 text-xs text-muted-foreground"
        >
          {t('common.refreshFailed')}
        </output>
      )}
      <div className="flex min-h-0 flex-1 border-t border-border">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {view === 'month' ? (
            <MonthGrid
              anchor={anchor}
              today={today}
              weekStart={weekStart}
              locale={locale}
              timeZone={timeZone}
              events={shown}
              now={now}
              activate={activate}
              onDay={(day) => {
                goTo(day)
                setView('day')
              }}
            />
          ) : (
            <>
              <WeekStrip
                days={weekOf(anchor, weekStart)}
                anchor={anchor}
                today={today}
                locale={locale}
                timeZone={timeZone}
                events={shown}
                label={t('schedule.days')}
                onPick={goTo}
              />
              <TimeGrid
                days={days}
                anchor={anchor}
                today={today}
                locale={locale}
                timeZone={timeZone}
                events={shown}
                now={now}
                hours={[h0, h1]}
                scrollTo={props.scrollTo}
                hourPx={props.hourPx}
                ready={resolved.body && events !== undefined}
                activate={activate}
                onSlot={onSlot}
                label={label}
                format={f}
              />
            </>
          )}
        </div>
        {rail !== false && rail !== undefined && (
          <Rail
            month={rail.month}
            count={rail.upNext ?? 3}
            content={rail.content}
            anchor={anchor}
            today={today}
            weekStart={weekStart}
            timeZone={timeZone}
            events={shown}
            known={resolved.body}
            now={now}
            activate={activate}
            onPick={goTo}
            label={label}
          />
        )}
      </div>
    </section>
  )
}

type Ctx = { locale: string; timeZone: string }

/** The day under the header's weekday: `Mon 23`, today's number in the brand circle. */
function DayHead({
  day,
  today,
  locale,
  className,
  style,
}: {
  day: CalendarDate
  today: CalendarDate
  locale: string
  className: string
  style: CSSProperties | undefined
}): ReactElement {
  const at = utcDay(day)
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(at)
  const isToday = day === today
  return (
    <div
      data-slot="schedule-day-head"
      {...(isToday && { 'aria-current': 'date' as const })}
      className={cn(
        'flex h-12 flex-1 items-center justify-center gap-1.5 text-xs text-muted-foreground',
        className,
      )}
      style={style}
    >
      <span>{weekday}</span>
      <span
        className={cn(
          'inline-flex size-7 items-center justify-center rounded-full text-sm tabular-nums',
          isToday ? 'bg-primary font-semibold text-primary-foreground' : 'text-foreground',
        )}
      >
        {Number(day.slice(8))}
      </span>
    </div>
  )
}

function TimeGrid<E extends ScheduleEvent>({
  days,
  anchor,
  today,
  locale,
  timeZone,
  events,
  now,
  hours,
  scrollTo,
  hourPx,
  ready,
  activate,
  onSlot,
  label,
  format,
}: Ctx & {
  days: readonly CalendarDate[]
  anchor: CalendarDate
  today: CalendarDate
  events: readonly E[]
  now: number
  hours: readonly [number, number]
  scrollTo: number | undefined
  hourPx: number | 'fit' | undefined
  /** The events are loaded: the first scroll reads them. */
  ready: boolean
  activate: Activate<E>
  onSlot: ((start: number) => void) | undefined
  label: string
  format: ReturnType<typeof useFormat>
}): ReactElement {
  const t = useMessages(scheduleMessages, common)
  const root = useRef<HTMLDivElement>(null)
  const [h0, h1] = hours
  const fit = hourPx === 'fit'
  // `'fit'`: the scroller's height over the hours, whole px so the grid never overflows by a fraction.
  const [fitted, setFitted] = useState<number | null>(null)
  useEffect(() => {
    if (!fit) return
    const scroller = root.current?.querySelector<HTMLElement>('[data-slot="scroll-area"]')
    if (!scroller) return
    const measure = (): void => setFitted(Math.floor(scroller.clientHeight / Math.max(1, h1 - h0)))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [fit, h0, h1])
  const rowPx = fit ? Math.max(FIT_FLOOR_PX, fitted ?? HOUR_PX) : (hourPx ?? HOUR_PX)
  const settled = !fit || fitted !== null
  const height = (h1 - h0) * rowPx
  const minPx = useCoarsePointer() ? MIN_TOUCH_EVENT_PX : MIN_EVENT_PX
  const minMinutes = (minPx * 60) / rowPx
  const hourList = Array.from({ length: h1 - h0 }, (_, i) => h0 + i)
  const hourText = new Intl.DateTimeFormat(locale, { hour: 'numeric', timeZone: 'UTC' })
  const allDay = days.map((d) => allDayOn(events, d, timeZone))
  const anyAllDay = allDay.some((list) => list.length > 0)
  const shownOn = (day: CalendarDate): boolean => days.length === 1 || day === anchor
  const nowAt = zonedDay(now, timeZone)
  const placedDays = days.map((d) => placeDay(events, d, timeZone, minMinutes))
  // Overlapping events split their column: each column keeps the width its lanes need, so the busy
  // days widen at the quiet ones' cost, and past the grid's own width it scrolls sideways.
  const laneCounts = placedDays.map((list) => Math.max(1, ...list.map((p) => p.lanes)))
  const packed = laneCounts.some((n) => n > 1)
  // One px over the lanes: the column's left hairline.
  const columnPx = laneCounts.map((n) => Math.max(MIN_DAY_PX, n * MIN_LANE_PX + 1))
  const columnStyle = (i: number): CSSProperties | undefined =>
    packed ? vars({ '--basalt-schedule-col': `${columnPx[i]}px` }) : undefined
  const columnMin = packed ? 'min-w-(--basalt-schedule-col)' : 'min-w-0'

  // The first scroll only: after that the reader's own scroll is theirs. While the events load the
  // grid waits at its default hour, and moves to them once unless the reader moved it first.
  const placed = useRef<{ done: boolean; waitingAt: number | null }>({
    done: false,
    waitingAt: null,
  })
  const placeFirst = useEffectEvent((loaded: boolean) => {
    const scroller = root.current?.querySelector<HTMLElement>('[data-slot="scroll-area"]')
    if (!scroller || placed.current.done) return
    const offset = (minute: number): number =>
      Math.max(0, px(minute - h0 * 60, rowPx) - LABEL_CLEAR)
    const fallback = offset((scrollTo ?? 8) * 60)
    const { waitingAt } = placed.current
    if (waitingAt !== null && Math.abs(scroller.scrollTop - waitingAt) > 1) {
      placed.current.done = true
      return
    }
    if (!loaded) {
      scroller.scrollTop = fallback
      placed.current.waitingAt = scroller.scrollTop
      return
    }
    placed.current.done = true
    if (scrollTo !== undefined) {
      scroller.scrollTop = fallback
      return
    }
    // The drawn columns: below the regular tier a week shows its anchor day alone.
    const columns = [...(root.current?.querySelectorAll('[data-slot="schedule-day"]') ?? [])]
    const drawn = columns
      .filter((column) => column.getClientRects().length > 0)
      .map((column) => column.getAttribute('data-day'))
    const shownDays = drawn.length > 0 ? days.filter((d) => drawn.includes(d)) : days
    const minute = firstMinute({
      spans: shownDays.flatMap((d) => placeDay(events, d, timeZone, minMinutes)),
      viewport: (Math.max(0, scroller.clientHeight - LABEL_CLEAR) * 60) / rowPx,
      window: [h0 * 60, h1 * 60],
      now: shownDays.includes(nowAt.day) ? nowAt.minutes : null,
    })
    scroller.scrollTop = minute === null ? fallback : offset(minute)
  })
  useEffect(() => {
    if (settled) placeFirst(ready)
  }, [ready, settled])

  return (
    <div
      ref={root}
      data-slot="schedule-time-grid"
      className="flex min-h-0 flex-1 flex-col overflow-x-auto"
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col',
          packed && '@regular:min-w-(--basalt-schedule-week-min)',
        )}
        style={
          packed
            ? vars({
                '--basalt-schedule-week-min': `${columnPx.reduce((a, b) => a + b, GUTTER_PX + SCROLLBAR_PX)}px`,
              })
            : undefined
        }
      >
        <div className="hidden border-b border-border @regular:flex" data-slot="schedule-head-row">
          <div className="w-14 shrink-0" />
          {days.map((d, i) => (
            <DayHead
              key={d}
              day={d}
              today={today}
              locale={locale}
              className={columnMin}
              style={columnStyle(i)}
            />
          ))}
        </div>
        {anyAllDay && (
          <div
            data-slot="schedule-all-day"
            className={cn(
              'flex border-b border-border',
              allDayOn(events, anchor, timeZone).length === 0 &&
                days.length > 1 &&
                'hidden @regular:flex',
            )}
          >
            <div className="flex w-14 shrink-0 items-center justify-end pr-2 text-xs text-muted-foreground">
              {t('schedule.allDay')}
            </div>
            {days.map((d, i) => (
              <div
                key={d}
                {...(shownOn(d) && { 'data-shown': '' })}
                className={cn(
                  'hidden flex-1 flex-col gap-0.5 border-l border-border p-0.5 data-shown:flex @regular:flex',
                  columnMin,
                )}
                style={columnStyle(i)}
              >
                {(allDay[i] ?? []).map((e) => (
                  <EventTarget
                    key={e.id}
                    event={e}
                    activate={activate}
                    slot="schedule-event"
                    label={`${e.title}, ${t('schedule.allDay')}`}
                    className={cn(
                      'relative flex h-6 min-w-0 items-center gap-1.5 rounded-ctrl px-2 text-xs text-foreground focus-ring pointer-coarse:h-11',
                      blockSurface(e),
                      dimmedClass(isPast(e, now)),
                    )}
                  >
                    <ToneDot tone={e.tone ?? 'neutral'} />
                    <span className="truncate font-medium" title={e.title} data-shot-cut={CLIPPED}>
                      {e.title}
                    </span>
                  </EventTarget>
                ))}
              </div>
            ))}
          </div>
        )}
        <ScrollArea aria-label={label} className="min-h-0 flex-1 focus-visible:-outline-offset-2">
          <div
            className="flex"
            style={vars({ '--grid-h': `${height}px`, '--hour-h': `${rowPx}px` })}
          >
            <div
              data-slot="schedule-gutter"
              aria-hidden="true"
              className="relative h-(--grid-h) w-14 shrink-0"
            >
              {hourList.slice(1).map((h) => (
                <span
                  key={h}
                  className="absolute right-2 top-(--y) -translate-y-1/2 text-xs text-muted-foreground tabular-nums"
                  style={vars({ '--y': `${(h - h0) * rowPx}px` })}
                >
                  {hourText.format(Date.UTC(2026, 0, 1, h))}
                </span>
              ))}
            </div>
            {days.map((day, i) => {
              const placed = placedDays[i] ?? []
              const isToday = day === today
              const nowY = px(nowAt.minutes - h0 * 60, rowPx)
              return (
                <div
                  key={day}
                  data-slot="schedule-day"
                  data-day={day}
                  {...(shownOn(day) && { 'data-shown': '' })}
                  {...(isToday && { 'data-today': '' })}
                  className={cn(
                    'relative hidden h-(--grid-h) flex-1 border-l border-border data-shown:block @regular:block',
                    columnMin,
                  )}
                  style={columnStyle(i)}
                >
                  {hourList.map((h) =>
                    onSlot === undefined ? (
                      <div
                        key={h}
                        aria-hidden="true"
                        className="absolute inset-x-0 top-(--y) h-(--hour-h) border-t border-border first:border-t-0"
                        style={vars({ '--y': `${(h - h0) * rowPx}px` })}
                      />
                    ) : (
                      <button
                        key={h}
                        type="button"
                        tabIndex={-1}
                        data-slot="schedule-slot"
                        aria-label={t('schedule.slot', zonedInstant(day, timeZone, h * 60))}
                        className="absolute inset-x-0 top-(--y) h-(--hour-h) border-t border-border first:border-t-0 hover:bg-accent"
                        style={vars({ '--y': `${(h - h0) * rowPx}px` })}
                        onClick={() => onSlot(zonedInstant(day, timeZone, h * 60))}
                      />
                    ),
                  )}
                  {placed.map((p) => (
                    <TimedEvent
                      key={p.event.id}
                      placed={p}
                      minPx={minPx}
                      h0={h0}
                      h1={h1}
                      rowPx={rowPx}
                      now={now}
                      activate={activate}
                      format={format}
                    />
                  ))}
                  {isToday && nowY >= 0 && nowY <= height && (
                    <div
                      data-slot="schedule-now"
                      data-minute={Math.floor(nowAt.minutes)}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-(--y) z-2 h-0.5 -translate-y-1/2 bg-foreground"
                      style={vars({ '--y': `${nowY}px` })}
                    >
                      <span className="absolute -left-1.5 top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-foreground" />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </ScrollArea>
      </div>
    </div>
  )
}

function TimedEvent<E extends ScheduleEvent>({
  placed,
  minPx,
  h0,
  h1,
  rowPx,
  now,
  activate,
  format,
}: {
  placed: PlacedEvent<E>
  /** The least height an event draws, px, gap included. */
  minPx: number
  h0: number
  h1: number
  /** The height of one hour, px. */
  rowPx: number
  now: number
  activate: Activate<E>
  format: ReturnType<typeof useFormat>
}): ReactElement | null {
  const { event, from, to, lane, lanes } = placed
  const top = Math.max(from, h0 * 60)
  const bottom = Math.min(to, h1 * 60)
  if (bottom <= top && !(from === to && from >= h0 * 60 && from < h1 * 60)) return null
  const y = px(top - h0 * 60, rowPx)
  const h = Math.max(minPx, px(bottom - top, rowPx)) - EVENT_GAP
  const shared = lanes > 1
  // A shared lane is narrow: its title is one clipped line, never wrapped mid-word, and the start
  // time sits under it from 44 px; an event alone in its column keeps the time beside or under the
  // title, and wraps a long title to two lines.
  const compact = shared ? h < TWO_LINES_PX : h < COMPACT_PX
  const tone = event.tone ?? 'neutral'
  const time = `${format.time(msOf(event.start))} – ${format.time(msOf(event.end))}`
  const who = event.attendees?.length ? `, ${event.attendees.join(', ')}` : ''
  return (
    <EventTarget
      event={event}
      activate={activate}
      slot="schedule-event"
      label={`${event.title}, ${time}${who}`}
      style={vars({
        '--y': `${y}px`,
        '--h': `${h}px`,
        '--x': `calc(${(lane / lanes) * 100}% + 2px)`,
        '--w': `calc(${100 / lanes}% - ${LANE_AIR}px)`,
      })}
      className={cn(
        'absolute top-(--y) left-(--x) z-1 flex h-(--h) w-(--w) min-w-0 animate-enter-item overflow-hidden rounded-ctrl px-2 text-left text-foreground focus-ring',
        compact ? 'items-center gap-1.5' : cn('flex-col gap-0.5', shared ? 'py-0.5' : 'py-1'),
        blockSurface(event),
        dimmedClass(isPast(event, now)),
      )}
    >
      <span className={cn('flex min-w-0 gap-1.5', compact ? 'items-center' : 'items-start')}>
        {/* The dot sits on the title's first line: a box one line tall centres it there. */}
        <span className="flex h-(--text-sm--line-height) shrink-0 items-center">
          <ToneDot tone={tone} />
        </span>
        <span
          title={event.title}
          data-shot-cut={CLIPPED}
          className={cn(
            'min-w-0 text-sm font-medium',
            // Clipped with an ellipsis, never run on: a title in a narrow lane stays inside its own box.
            shared || compact ? 'truncate' : 'line-clamp-2 break-words text-ellipsis',
          )}
        >
          {event.title}
        </span>
      </span>
      {/* A shared lane has no room beside the title: the time sits under it, once two lines fit. */}
      {(!shared || !compact) && (
        <span
          data-shot-cut={CLIPPED}
          className={cn(
            'truncate text-xs text-muted-foreground tabular-nums',
            compact && 'shrink-0',
          )}
        >
          {format.time(msOf(event.start))}
        </span>
      )}
    </EventTarget>
  )
}

/** The phone's day picker: the week's seven days, the shown one raised, a dot under a busy day. */
function WeekStrip<E extends ScheduleEvent>({
  days,
  anchor,
  today,
  locale,
  timeZone,
  events,
  label,
  onPick,
}: Ctx & {
  days: readonly CalendarDate[]
  anchor: CalendarDate
  today: CalendarDate
  events: readonly E[]
  label: string
  onPick: (day: CalendarDate) => void
}): ReactElement {
  const letter = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <fieldset
      data-slot="schedule-week-strip"
      className="m-0 flex min-w-0 gap-1 border-0 border-b border-border p-0 px-1 py-1 @regular:hidden"
    >
      <legend className="sr-only">{label}</legend>
      {days.map((d) => {
        const busy = eventsOn(events, d, timeZone).length > 0
        const picked = d === anchor
        return (
          <button
            key={d}
            type="button"
            aria-pressed={picked}
            aria-label={long.format(utcDay(d))}
            {...(d === today && { 'aria-current': 'date' as const })}
            onClick={() => onPick(d)}
            className={cn(
              'flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-ctrl text-xs focus-ring',
              picked
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent',
            )}
          >
            <span aria-hidden="true">{letter.format(utcDay(d))}</span>
            <span
              aria-hidden="true"
              className={cn(
                'text-sm tabular-nums',
                d === today && 'font-semibold',
                !picked && 'text-foreground',
              )}
            >
              {Number(d.slice(8))}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'size-1 rounded-full',
                busy
                  ? picked
                    ? 'bg-primary-foreground'
                    : 'bg-muted-foreground'
                  : 'bg-transparent',
              )}
            />
          </button>
        )
      })}
    </fieldset>
  )
}

/** A month row's height, px, when no row is drawn yet to measure. */
const MONTH_ROW_PX = 24
/** The same row on a coarse pointer: its 44 px touch target. */
const MONTH_ROW_PX_COARSE = 44

/** A day's event box: its height, a row's height and the gap between rows, px. */
type MonthRoom = { box: number; row: number; gap: number }

/**
 * How many of a day's events draw: all when they fit the box, else as many as leave a row for
 * `+n more`. With no row of room the line alone draws, clipped by the cell (`tight`). Before the
 * first layout, or with no box, it draws up to MONTH_ROWS.
 */
function monthFit(
  count: number,
  room: MonthRoom | null,
): { drawn: number; more: boolean; tight: boolean } {
  if (room === null || room.box <= 0 || room.row <= 0) {
    const drawn = Math.min(count, MONTH_ROWS)
    return { drawn, more: count > drawn, tight: false }
  }
  const fit = Math.floor((room.box + room.gap) / (room.row + room.gap))
  if (count <= fit) return { drawn: count, more: false, tight: false }
  return { drawn: Math.max(fit - 1, 0), more: true, tight: fit < 1 }
}

/**
 * A month day's events, as many as its cell holds beside the day number, then "+N more" for the
 * rest. The box is measured as the grid lays it out, so a short cell draws fewer events.
 */
function MonthDayEvents<E extends ScheduleEvent>({
  list,
  activate,
  now,
  onMore,
}: {
  list: readonly E[]
  activate: Activate<E>
  now: number
  onMore: () => void
}): ReactElement {
  const t = useMessages(scheduleMessages, common)
  const f = useFormat()
  const ref = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState<MonthRoom | null>(null)
  const coarse = useCoarsePointer()
  const count = list.length
  // A cell mounts while the calendar loads; its first event is a row to measure.
  const filled = count > 0
  useIsomorphicLayoutEffect(() => {
    const el = ref.current
    if (el === null) return undefined
    const fallback = coarse ? MONTH_ROW_PX_COARSE : MONTH_ROW_PX
    const measure = (): void => {
      // The event itself: its focus and menu wrapper is `display: contents` and has no box.
      const first = el.querySelector('a,button')
      const rowPx = first === null ? 0 : first.getBoundingClientRect().height
      setRoom({
        box: el.getBoundingClientRect().height,
        row: rowPx > 0 ? rowPx : fallback,
        gap: parseFloat(getComputedStyle(el).rowGap) || 0,
      })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [coarse, filled])
  const { drawn, more, tight } = monthFit(count, room)
  return (
    <div
      ref={ref}
      className={cn(
        'hidden min-h-0 min-w-0 flex-1 flex-col gap-0.5 @regular:flex',
        tight && 'overflow-hidden',
      )}
    >
      {list.slice(0, drawn).map((e) => (
        <EventTarget
          key={e.id}
          event={e}
          activate={activate}
          slot="schedule-event"
          label={
            e.allDay === true
              ? `${e.title}, ${t('schedule.allDay')}`
              : `${e.title}, ${f.time(msOf(e.start))}`
          }
          className={cn(
            'flex h-6 min-w-0 items-center gap-1.5 rounded-chip px-1 text-xs text-foreground hover:bg-accent focus-ring pointer-coarse:h-11 [[data-focused]>&]:bg-accent',
            isOutline(e) && MARK_OUTLINE[e.tone ?? 'neutral'],
            dimmedClass(isPast(e, now)),
          )}
        >
          <ToneDot tone={e.tone ?? 'neutral'} />
          {e.allDay !== true && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {f.time(msOf(e.start))}
            </span>
          )}
          <span className="truncate">{e.title}</span>
        </EventTarget>
      ))}
      {more && (
        <button
          type="button"
          data-slot="schedule-more"
          onClick={onMore}
          className="h-6 self-start rounded-chip px-1 text-xs text-muted-foreground hover:bg-accent focus-ring pointer-coarse:h-11"
        >
          {t('schedule.more', list.length - drawn)}
        </button>
      )}
    </div>
  )
}

function MonthGrid<E extends ScheduleEvent>({
  anchor,
  today,
  weekStart,
  locale,
  timeZone,
  events,
  now,
  activate,
  onDay,
}: Ctx & {
  anchor: CalendarDate
  today: CalendarDate
  weekStart: Weekday
  events: readonly E[]
  now: number
  activate: Activate<E>
  onDay: (day: CalendarDate) => void
}): ReactElement {
  const cells = monthGridOf(anchor, weekStart)
  const month = startOfMonth(anchor).slice(0, 7)
  const head = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <div data-slot="schedule-month" className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-7 border-b border-border">
        {cells.slice(0, 7).map((d) => (
          <div
            key={d}
            className="flex h-8 items-center justify-center text-xs text-muted-foreground"
          >
            {head.format(utcDay(d))}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6">
        {cells.map((d, i) => {
          const list = eventsOn(events, d, timeZone)
          const outside = d.slice(0, 7) !== month
          return (
            <div
              key={d}
              data-slot="schedule-month-day"
              data-day={d}
              {...(outside && { 'data-outside': '' })}
              className={cn(
                'flex min-h-16 min-w-0 flex-col gap-0.5 border-border p-1',
                i % 7 !== 0 && 'border-l',
                i >= 7 && 'border-t',
                outside && 'bg-inset',
              )}
            >
              <button
                type="button"
                aria-label={long.format(utcDay(d))}
                {...(d === today && { 'aria-current': 'date' as const })}
                onClick={() => onDay(d)}
                className={cn(
                  'inline-flex size-6 items-center justify-center self-start rounded-full text-xs tabular-nums focus-ring pointer-coarse:size-11',
                  d === today
                    ? 'bg-primary font-semibold text-primary-foreground'
                    : 'hover:bg-accent',
                  outside && d !== today && 'text-faint',
                )}
              >
                {Number(d.slice(8))}
              </button>
              <MonthDayEvents list={list} activate={activate} now={now} onMore={() => onDay(d)} />
              {list.length > 0 && (
                <div aria-hidden="true" className="flex gap-0.5 @regular:hidden">
                  {list.slice(0, MONTH_ROWS).map((e) => (
                    <ToneDot key={e.id} tone="neutral" />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Days a multi-day event marks at most: a long block marks its first six weeks, never an unbounded loop. */
const MARK_SPAN_DAYS = 42

/**
 * The mini month's dots over every loaded event, not one month's grid, so a month the reader pages
 * to shows its busy days too. Busy, not which kind: up to three dots in one ink count the day's
 * events, and the day's name says busy, so no hue carries a meaning the words do not.
 */
function busyMarks(events: readonly ScheduleEvent[], timeZone: string): ScheduleMarks {
  const counts = new Map<CalendarDate, number>()
  for (const e of events) {
    const start = msOf(e.start)
    const first = zonedDay(start, timeZone).day
    const last = zonedDay(Math.max(start, msOf(e.end) - 1), timeZone).day
    for (let d = first, i = 0; d <= last && i < MARK_SPAN_DAYS; d = addDays(d, 1), i += 1) {
      counts.set(d, Math.min(3, (counts.get(d) ?? 0) + 1))
    }
  }
  const marks: Partial<Record<CalendarDate, Tone[]>> = {}
  for (const [day, n] of counts) marks[day] = Array.from({ length: n }, (): Tone => 'neutral')
  return marks
}

function Rail<E extends ScheduleEvent>({
  month: MiniMonth,
  count,
  content,
  anchor,
  today,
  weekStart,
  timeZone,
  events,
  known,
  now,
  activate,
  onPick,
  label,
}: {
  month: MiniMonthLike | undefined
  count: number
  content: ReactNode
  anchor: CalendarDate
  today: CalendarDate
  weekStart: Weekday
  timeZone: string
  events: readonly E[]
  /** The events were read: only then does an empty list say that nothing is planned. */
  known: boolean
  now: number
  activate: Activate<E>
  onPick: (day: CalendarDate) => void
  label: string
}): ReactElement {
  const t = useMessages(scheduleMessages, common)
  const f = useFormat()
  const marks = busyMarks(events, timeZone)
  const next = nextEvents(events, now, count)
  const dayName = (at: number): string => {
    const day = zonedDay(at, timeZone).day
    if (day === today) return t('common.today')
    return f.date(at, 'weekday')
  }
  return (
    <aside
      data-slot="schedule-rail"
      aria-label={label}
      className="hidden min-h-0 w-70 shrink-0 flex-col gap-4 overflow-hidden border-l border-border p-3 @wide:flex"
    >
      {MiniMonth !== undefined && (
        <MiniMonth
          key={startOfMonth(anchor)}
          aria-label={t('schedule.month')}
          value={anchor}
          onValueChange={onPick}
          defaultMonth={anchor}
          today={today}
          marks={marks}
          size="sm"
          weekStart={weekStart}
        />
      )}
      {count > 0 && (
        <section aria-label={t('schedule.upNext')} className="flex min-w-0 flex-col gap-2">
          <h3 className="m-0 text-xs font-medium text-muted-foreground">{t('schedule.upNext')}</h3>
          {next.length === 0
            ? known && (
                <p className="m-0 text-xs text-muted-foreground">{t('schedule.nothingNext')}</p>
              )
            : next.map((e) => {
                const at = msOf(e.start)
                const when =
                  e.allDay === true
                    ? `${dayName(at)} · ${t('schedule.allDay')}`
                    : `${dayName(at)} · ${f.time(at)}`
                return (
                  <EventTarget
                    key={e.id}
                    event={e}
                    activate={activate}
                    slot="schedule-next"
                    label={`${e.title}, ${when}`}
                    className={cn(
                      'flex min-w-0 animate-enter-item flex-col gap-1 rounded-card border border-border p-3 text-left text-foreground hover:bg-accent focus-ring [[data-focused]>&]:bg-accent',
                      isOutline(e) && MARK_OUTLINE[e.tone ?? 'neutral'],
                      dimmedClass(false),
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <ToneDot tone={e.tone ?? 'neutral'} />
                      <span className="truncate text-sm font-medium">{e.title}</span>
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">{when}</span>
                    {e.attendees !== undefined && e.attendees.length > 0 && (
                      <span className="truncate text-xs text-muted-foreground">
                        {e.attendees.join(', ')}
                      </span>
                    )}
                  </EventTarget>
                )
              })}
        </section>
      )}
      {content !== undefined && (
        <ScrollArea aria-label={t('schedule.railContent')} className="min-h-0 flex-1">
          {/* A card's hairline sits outside its box: the pixel keeps the scroller from cutting it. */}
          <div className="p-px">{content}</div>
        </ScrollArea>
      )}
    </aside>
  )
}
