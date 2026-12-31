import type { CSSProperties, ReactElement } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import type { Format } from '../core/format'
import { TARGET_TICK } from '../core/mark-tone'
import { lists } from '../core/messages/lists'
import { useMessages } from '../core/messages/use-messages'
import type { IconComponent, Tone } from '../core/ports'
import { isInstant, toInstant } from './event-list-model'

/** One step. The row's `id` is its identity: unique and stable. */
export type StepRailRow = {
  id: string
  /** What the step did: it wraps to two lines at most, then clips. */
  label: string
  /** The step's working time. `null` draws no duration text, and no bar unless `targetMs` is set. */
  durationMs: number | null
  /** The step's usual time: a mark on the bar, on the same scale. */
  targetMs?: number | undefined
  /** When the step ran. Left out for a step not yet started: the row shows no time. */
  at?: Date | number | undefined
  /**
   * The tone of the glyph and the bar. `'bad'` is a failed step: its words and detail take the tone
   * too. Default `'neutral'`.
   */
  tone?: Tone
  /** Default: a dot in the tone. */
  icon?: IconComponent
  /** The line under the row: a failure's reason, or a note on any step. */
  detail?: string
}

export type StepRailProps = {
  /** Names the rail for assistive technology; the page already shows its heading. */
  label: string
  /** Steps in display order: the rail never re-sorts. */
  steps: readonly StepRailRow[]
  /** Write each step's time with its seconds, for steps that follow one another within a minute. */
  seconds?: boolean | undefined
  /** Write each step's day before its time, for steps that run across days: a timeline reads without guessing. */
  day?: boolean | undefined
  /** What a full bar stands for, so several rails share one scale. Default: this rail's longest step or usual time. */
  longestMs?: number | undefined
  /** The words get more of the line: the bar takes less room, and a long word wraps instead of overflowing. Two lines at most either way. */
  wrap?: boolean | undefined
}

const SECONDS: Intl.DateTimeFormatOptions = { second: '2-digit' }

/** A row's time: the time from the shared formatter, with the day before it when asked, as the locale's short day. */
function stampText(
  f: Format,
  at: Date,
  { day, clock }: { day: boolean; clock: Intl.DateTimeFormatOptions | undefined },
): string {
  const time = f.time(at, clock)
  return day ? `${f.date(at, 'day')} ${time}` : time
}

const FILL: Record<Tone, string> = {
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
  accent: 'bg-brand',
  neutral: 'bg-muted-foreground',
}

const INK: Record<Tone, string> = {
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  info: 'text-info',
  accent: 'text-brand',
  neutral: 'text-muted-foreground',
}

/** The narrowest a drawn bar gets, in percent: a quick step still shows. */
const MIN_BAR = 2

const BAR = 'order-last flex basis-full items-center gap-2 ps-8 @regular:order-none @regular:ps-0'
const BAR_ROOM = { wide: '@regular:basis-48', tight: '@regular:basis-32' } as const

const hasDuration = (ms: number | null): ms is number =>
  ms !== null && Number.isFinite(ms) && ms >= 0

const hasScale = (ms: number | undefined): ms is number =>
  ms !== undefined && Number.isFinite(ms) && ms > 0

/** A time on the scale, in percent of a full bar. */
const share = (ms: number, longest: number): number =>
  longest > 0 ? Math.min(100, (ms / longest) * 100) : 0

/**
 * The widest of the rail's stamps: a row without a time holds that room, so every bar keeps one
 * place and one width. `undefined` when no step has a time.
 */
function widestStamp(
  f: Format,
  steps: readonly StepRailRow[],
  options: { day: boolean; clock: Intl.DateTimeFormatOptions | undefined },
): string | undefined {
  let widest: string | undefined
  for (const step of steps) {
    if (step.at === undefined) continue
    const at = toInstant(step.at)
    const stamp = isInstant(at) ? stampText(f, at, options) : '—'
    if (widest === undefined || stamp.length > widest.length) widest = stamp
  }
  return widest
}

/**
 * A vertical list of steps, each with a bar scaled to the longest one (or to a shared `longestMs`): where the time went, at a
 * glance. A row is a glyph, the words, the bar with its duration and the time; a step with a
 * `detail` carries that line underneath. A `targetMs` marks the step's usual time on its bar. A
 * step not yet started leaves out `at` and has a `null` duration. The picture is hidden from assistive technology and a
 * table behind it says the same, scale included. It has no frame and no phase: compose it in a
 * `DataPanel` or a section. It never animates.
 *
 * @useWhen a pipeline, deploy, job run or trace summary shows its steps and their durations
 * @neverWhen the rows only happen at a time with no duration (use an event list) or are compared by several columns (use a table)
 * @instead EventList, DataTable
 *
 * @example
 * <StepRail
 *   label="Deploy steps"
 *   steps={[
 *     { id: 'build', label: 'Build image', durationMs: 42_000, targetMs: 30_000, at: Date.now() },
 *     { id: 'probe', label: 'Probe', durationMs: 800, at: Date.now(), tone: 'bad', detail: 'Timed out on /health' },
 *     { id: 'roll', label: 'Roll out', durationMs: null, targetMs: 18_000 },
 *   ]}
 * />
 */
export function StepRail({
  label,
  steps,
  seconds = false,
  day = false,
  longestMs,
  wrap = false,
}: StepRailProps): ReactElement {
  const f = useFormat()
  const t = useMessages(lists)
  const clock = seconds ? SECONDS : undefined
  let longestStep = 0
  let longestUsual = 0
  for (const step of steps) {
    if (hasDuration(step.durationMs)) longestStep = Math.max(longestStep, step.durationMs)
    if (hasScale(step.targetMs)) longestUsual = Math.max(longestUsual, step.targetMs)
  }
  const longest = hasScale(longestMs) ? longestMs : Math.max(longestStep, longestUsual)
  const marked = longestUsual > 0
  const scaled = marked || steps.some((step) => hasDuration(step.durationMs))
  const scaleKey = hasScale(longestMs)
    ? 'lists.stepScaleShared'
    : longestUsual > longestStep
      ? 'lists.stepScaleUsual'
      : 'lists.stepScale'
  const room = widestStamp(f, steps, { day, clock })
  let caption = label
  if (scaled) caption = `${caption}. ${t(scaleKey, longest)}`
  if (marked) caption = `${caption}. ${t('lists.stepUsualMark')}`
  return (
    <div data-slot="step-rail" className="@container min-w-0">
      <ol aria-hidden="true" className="m-0 flex list-none flex-col gap-3 p-0">
        {steps.map((step) => (
          <Row
            key={step.id}
            step={step}
            longest={longest}
            clock={clock}
            day={day}
            wrap={wrap}
            room={room}
          />
        ))}
      </ol>
      <Facts
        steps={steps}
        clock={clock}
        day={day}
        caption={caption}
        marked={marked}
        timed={room !== undefined}
      />
    </div>
  )
}

function Row({
  step,
  longest,
  clock,
  day,
  wrap,
  room,
}: {
  step: StepRailRow
  longest: number
  clock: Intl.DateTimeFormatOptions | undefined
  day: boolean
  wrap: boolean
  room: string | undefined
}): ReactElement {
  const f = useFormat()
  const t = useMessages(lists)
  const tone = step.tone ?? 'neutral'
  const at = step.at === undefined ? undefined : toInstant(step.at)
  const Icon = step.icon
  const ms = hasDuration(step.durationMs) ? step.durationMs : null
  const usual = hasScale(step.targetMs) ? step.targetMs : null
  return (
    <li
      data-slot="step-rail-row"
      data-step-id={step.id}
      data-tone={tone}
      className="flex flex-col gap-1"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn('flex size-5 shrink-0 items-center justify-center', INK[tone])}>
          {Icon === undefined ? (
            <span className={cn('size-1.5 rounded-full', FILL[tone])} />
          ) : (
            <Icon className="size-icon" aria-hidden="true" />
          )}
        </span>
        <span
          data-slot="step-rail-label"
          className={cn(
            'min-w-0 flex-1 line-clamp-2 text-sm',
            wrap && 'wrap-anywhere',
            tone === 'bad' && INK.bad,
          )}
        >
          {step.label}
        </span>
        {(ms !== null || usual !== null) && (
          <span
            data-slot="step-rail-bar"
            className={cn(BAR, wrap ? BAR_ROOM.tight : BAR_ROOM.wide)}
          >
            <span className="relative flex-1">
              <span className="block h-1.5 overflow-hidden rounded-chip bg-foreground/10">
                {ms !== null && (
                  <span
                    data-slot="step-rail-fill"
                    className={cn('block h-full rounded-chip', FILL[tone])}
                    style={{ width: `${Math.max(MIN_BAR, share(ms, longest))}%` }}
                  />
                )}
              </span>
              {usual !== null && (
                <span
                  data-slot="step-rail-target"
                  style={{ '--tick': `${share(usual, longest)}%` } as CSSProperties}
                  // A surface edge keeps the tick apart from the fill; the bar mirrors in RTL.
                  className={cn(TARGET_TICK, 'start-(--tick) ring-1 ring-card rtl:translate-x-1/2')}
                />
              )}
            </span>
            <span className="w-14 shrink-0 text-end text-xs tabular-nums text-muted-foreground">
              {ms !== null && t('lists.stepDuration', ms)}
            </span>
          </span>
        )}
        {at !== undefined ? (
          <span
            data-slot="step-rail-time"
            className="shrink-0 text-xs tabular-nums text-muted-foreground"
          >
            {isInstant(at) ? stampText(f, at, { day, clock }) : '—'}
          </span>
        ) : (
          room !== undefined && (
            // Holds the time's room as generated content, so the row itself says no time.
            <span
              data-slot="step-rail-time-room"
              data-room={room}
              className="invisible shrink-0 text-xs tabular-nums after:content-[attr(data-room)]"
            />
          )
        )}
      </div>
      {step.detail !== undefined && (
        <p
          data-slot="step-rail-detail"
          className={cn('m-0 ps-8 text-xs', tone === 'bad' ? INK.bad : 'text-muted-foreground')}
        >
          {step.detail}
        </p>
      )}
    </li>
  )
}

/** The table behind the picture: every step, its duration, its usual time, its time and its detail. */
function Facts({
  steps,
  caption,
  clock,
  day,
  marked,
  timed,
}: {
  steps: readonly StepRailRow[]
  caption: string
  clock: Intl.DateTimeFormatOptions | undefined
  day: boolean
  marked: boolean
  timed: boolean
}): ReactElement {
  const f = useFormat()
  const t = useMessages(lists)
  const detailed = steps.some((step) => step.detail !== undefined)
  return (
    <div className="sr-only">
      <table data-slot="step-rail-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{t('lists.stepColumn')}</th>
            <th scope="col">{t('lists.durationColumn')}</th>
            {marked && <th scope="col">{t('lists.usualColumn')}</th>}
            {timed && <th scope="col">{t('lists.timeColumn')}</th>}
            {detailed && <th scope="col">{t('lists.detailColumn')}</th>}
          </tr>
        </thead>
        <tbody>
          {steps.map((step) => {
            const at = step.at === undefined ? undefined : toInstant(step.at)
            return (
              <tr key={step.id}>
                <th scope="row">
                  {step.label}
                  {step.tone === 'bad' ? ` (${t('lists.stepFailed')})` : ''}
                </th>
                <td>
                  {hasDuration(step.durationMs) ? t('lists.stepDuration', step.durationMs) : ''}
                </td>
                {marked && (
                  <td>{hasScale(step.targetMs) ? t('lists.stepDuration', step.targetMs) : ''}</td>
                )}
                {timed && (
                  <td>
                    {at === undefined ? (
                      ''
                    ) : isInstant(at) ? (
                      <time dateTime={at.toISOString()}>{stampText(f, at, { day, clock })}</time>
                    ) : (
                      '—'
                    )}
                  </td>
                )}
                {detailed && <td>{step.detail ?? ''}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
