/**
 * `DateStepper`: a view's way through time as one fused row, previous, Today, next and a calendar
 * that picks a day. It takes a value and its change handler like every control, so a field binding
 * spreads onto it, and a filter slot draws it for a string field as `as: 'date-stepper'` in a page
 * bar, a card head or a sheet. The day is a zone-less
 * `YYYY-MM-DD`, and `''` means today, so a shared link that stepped back to today carries no date.
 *
 * The calendar is loaded on the first open (`import()`), so an app that never opens it downloads
 * no date library; the bundler still resolves `react-day-picker`, a dependency of the package.
 */
import { lazy, Suspense, useState } from 'react'
import type { ReactElement } from 'react'
import type { CalendarDate } from './format'
import { controls } from './messages/controls'
import { useMessages } from './messages/use-messages'
import { common } from './messages/common'
import { useFormat } from './format'
import { useNow } from './use-now'
import { addDays, addMonths, isCalendarDate, todayIn, useCalendarDefaults } from './zoned'
import { Button } from '../ui/button'
import { ButtonGroup } from '../ui/control-group'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'

const Calendar = lazy(() => import('../ui/calendar').then((m) => ({ default: m.Calendar })))

const NOW_TICK = 60_000

export type DateStepperUnit = 'day' | 'week' | 'month'

export type DateStepperProps = {
  /** The shown day as `YYYY-MM-DD` in the zone, or `''` for today. */
  value: string
  /** Called with the next day, or `''` when it is today. */
  onValueChange: (next: string) => void
  /** What previous and next move by: a day, seven days or a month. */
  unit: DateStepperUnit
  /** Names the group for assistive technology (`Schedule period`). */
  label: string
  size?: 'sm' | 'md' | undefined
  /** The IANA zone that decides what today is. Default: the app's `timeZone`. */
  timeZone?: string | undefined
  /** The clock in epoch ms, for a view that is handed a fixed time. Default: the live clock. */
  now?: number | undefined
  /** The calendar button prints the shown day beside its glyph. Default: off. */
  showDate?: boolean | undefined
  /** Layout only (`ml-auto`). */
  className?: string | undefined
}

function moveBy(day: CalendarDate, unit: DateStepperUnit, dir: 1 | -1): CalendarDate {
  if (unit === 'month') return addMonths(day, dir)
  return addDays(day, unit === 'week' ? 7 * dir : dir)
}

function Chevron({ side }: { side: 'left' | 'right' }): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
      <path
        d={side === 'right' ? 'M6 4l4 4-4 4' : 'M10 4L6 8l4 4'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CalendarGlyph(): ReactElement {
  return (
    <svg viewBox="0 0 16 16" className="size-icon" fill="none" aria-hidden="true">
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" stroke="currentColor" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Previous, Today, next and a calendar button as one fused group, over a value the caller owns.
 * Previous and next move by `unit`; Today is disabled while the shown day is today; the calendar
 * opens in a popover, picks a day and closes. With `showDate` that button also prints the shown
 * day, for a stepper that stands without a range printed beside it. Today, in the zone of `timeZone` or the app's, is
 * what `''` means: stepping or picking onto it writes `''`.
 *
 * @useWhen a view steps through time by day, week or month: a schedule, a day log, a period report
 * @neverWhen a form field picks one date (use DatePicker), or the value is a range (use DateRangePicker)
 * @instead DatePicker
 *
 * @example
 * <DateStepper
 *   label="Schedule period"
 *   unit="week"
 *   value={date}
 *   onValueChange={setDate}
 * />
 */
export function DateStepper({
  value,
  onValueChange,
  unit,
  label,
  size,
  timeZone,
  now,
  showDate = false,
  className,
}: DateStepperProps): ReactElement {
  const t = useMessages(controls, common)
  const f = useFormat()
  const defaults = useCalendarDefaults()
  const live = useNow(NOW_TICK)
  const [open, setOpen] = useState(false)
  const today = todayIn(now ?? live, timeZone ?? defaults.timeZone)
  const shown = value !== '' && isCalendarDate(value) ? value : today
  const goTo = (day: CalendarDate): void => onValueChange(day === today ? '' : day)
  const step = (dir: 1 | -1): void => goTo(moveBy(shown, unit, dir))
  const printed = showDate ? f.date(shown) : null
  // The accessible name starts with the visible text, then says what the button does.
  const pickName = printed === null ? t('common.pickDate') : `${printed}, ${t('common.pickDate')}`
  return (
    <ButtonGroup
      aria-label={label}
      {...(size !== undefined && { size })}
      {...(className !== undefined && { className })}
    >
      <Button shape="icon" aria-label={t('common.previous')} onClick={() => step(-1)}>
        <Chevron side="left" />
      </Button>
      <Button disabled={shown === today} onClick={() => goTo(today)}>
        {t('common.today')}
      </Button>
      <Button shape="icon" aria-label={t('common.next')} onClick={() => step(1)}>
        <Chevron side="right" />
      </Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={<Button {...(printed === null && { shape: 'icon' })} aria-label={pickName} />}
        >
          <CalendarGlyph />
          {printed !== null && <span className="tabular-nums">{printed}</span>}
        </PopoverTrigger>
        <PopoverContent aria-label={t('common.pickDate')} align="end" className="w-auto">
          <Suspense fallback={null}>
            <Calendar
              aria-label={t('common.pickDate')}
              value={shown}
              today={today}
              onValueChange={(day) => {
                goTo(day)
                setOpen(false)
              }}
            />
          </Suspense>
        </PopoverContent>
      </Popover>
    </ButtonGroup>
  )
}
