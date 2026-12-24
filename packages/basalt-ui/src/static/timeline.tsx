import type { CSSProperties, ReactElement } from 'react'
import { cn } from '../core/cn'
import { assignLanes } from '../core/lanes'
import { isoDay } from './dates'
import { placePins } from './timeline-layout'
import type { PinBox, PinPlace } from './timeline-layout'

/** A stretch of time in a lane: a job, a course of study, a project's life. */
export type SiteTimelineSpan = {
  label: string
  /** A second word or two: an employer's stack, a degree's subject. */
  note?: string
  /** A day or a month, `2021-04-01` or `2021-04`. */
  start: string
  end?: string
  /** It runs on: the bar reaches `to` and fades, and `end` is not read. */
  open?: boolean
}

/** A moment on the axis: a release, a launch. */
export type SiteTimelinePin = {
  label: string
  note?: string
  at: string
  href?: string
}

export type SiteTimelineProps = {
  /** The axis, a day or a month each: `2015-01`. */
  from: string
  to: string
  /** Each lane is one row of bars; the first is filled, the others outlined. */
  lanes: readonly (readonly SiteTimelineSpan[])[]
  pins?: readonly SiteTimelinePin[]
  /** The accessible name: what the axis shows. */
  label: string
  /** The reader's locale, for the months of the narrow list. */
  locale: string
  className?: string
}

/** The strip widths a layout of the pin labels is solved for, in rem; the classes below name the same. */
const TIERS = [30, 40, 48, 56, 64] as const

/** A generous advance in rem of one character at `text-xs`, by how wide its glyph is. */
const advance = (char: string): number => {
  if (char.codePointAt(0)! > 0x2e80) return 0.92
  if (" .,:;!|()-'ijlfrtI".includes(char)) return 0.26
  if ('mwMW@%'.includes(char)) return 0.68
  return char === char.toLowerCase() ? 0.42 : 0.52
}

const textWidth = (text = ''): number => [...text].reduce((sum, char) => sum + advance(char), 0)

/** A label's width in rem, with its padding. */
const labelWidth = (pin: SiteTimelinePin): number =>
  Math.min(1 + Math.max(textWidth(pin.label), textWidth(pin.note)), TIERS[0] / 2)

/** A row's height in rem: one line and its gap, one line more where any of its labels has a note. */
function rowOffsets(places: readonly PinPlace[], noted: readonly boolean[]): number[] {
  const count = Math.max(0, ...places.map((p) => p.row + 1))
  const offsets = [0]
  for (let row = 0; row < count; row++) {
    const two = places.some((p, i) => p.row === row && noted[i])
    offsets.push(offsets[row]! + (two ? 2.5 : 1.5))
  }
  return offsets
}

const PIN_TIERS = cn(
  '[--o:var(--o0)] [--f:var(--f0)] [--a:var(--a0)]',
  '@[40rem]:[--o:var(--o1)] @[40rem]:[--f:var(--f1)] @[40rem]:[--a:var(--a1)]',
  '@[48rem]:[--o:var(--o2)] @[48rem]:[--f:var(--f2)] @[48rem]:[--a:var(--a2)]',
  '@[56rem]:[--o:var(--o3)] @[56rem]:[--f:var(--f3)] @[56rem]:[--a:var(--a3)]',
  '@[64rem]:[--o:var(--o4)] @[64rem]:[--f:var(--f4)] @[64rem]:[--a:var(--a4)]',
)

const AREA_TIERS =
  '[--h:var(--h0)] @[40rem]:[--h:var(--h1)] @[48rem]:[--h:var(--h2)] @[56rem]:[--h:var(--h3)] @[64rem]:[--h:var(--h4)]'

const time = (date: string): number => Date.parse(isoDay(date.length === 7 ? `${date}-01` : date))

const percent = (value: number): string => `${(value * 100).toFixed(3)}%`

/** A pin's place and, for each solved strip width, its offset, side and text edge, as custom properties. */
function pinVars(
  box: PinBox,
  tiers: readonly (readonly PinPlace[])[],
  offsets: readonly (readonly number[])[],
  index: number,
): CSSProperties {
  const vars: Record<string, string | number> = {
    '--x': percent(box.at),
    '--w': `${box.width.toFixed(2)}rem`,
  }
  tiers.forEach((places, tier) => {
    const { row, flip } = places[index]!
    vars[`--o${tier}`] = `${offsets[tier]![row]!}rem`
    vars[`--f${tier}`] = flip ? 1 : 0
    vars[`--a${tier}`] = flip ? 'end' : 'start'
  })
  return vars as CSSProperties
}

/**
 * Work, study and releases on one time axis: lanes of spans and dated pins. The pin labels are placed
 * so that none overlaps another. Below the `regular` size of its own container it is a list with the
 * same facts. It ships no script.
 *
 * @useWhen a page shows how long something has been going on: a career, a product's history
 * @neverWhen the entries are releases a reader reads in order (use `SiteChangelog`) or steps of one run (use `SiteTrace`)
 * @instead SiteChangelog, SiteTrace
 *
 * @example
 * <SiteTimeline
 *   label="Programming since 2015"
 *   locale="en-GB"
 *   from="2015-01"
 *   to="2027-01"
 *   lanes={[[{ label: 'Acme', note: 'Java', start: '2018-03', open: true }]]}
 *   pins={[{ label: 'First release', at: '2023-02', href: '/releases' }]}
 * />
 */
export function SiteTimeline({
  from,
  to,
  lanes,
  pins = [],
  label,
  locale,
  className,
}: SiteTimelineProps): ReactElement {
  const start = time(from)
  const span = time(to) - start
  const share = (date: string): number => Math.min(Math.max((time(date) - start) / span, 0), 1)
  const until = (s: SiteTimelineSpan): number =>
    s.open === true || s.end === undefined ? time(to) : time(s.end)
  const month = new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const said = (date: string): string => month.format(time(date))
  const range = (s: SiteTimelineSpan): string =>
    s.open === true || s.end === undefined
      ? `${said(s.start)} –`
      : `${said(s.start)} – ${said(s.end)}`

  const firstYear = new Date(start).getUTCFullYear()
  const lastYear = new Date(time(to) - 1).getUTCFullYear()
  const step = Math.ceil((lastYear - firstYear + 1) / 12)
  const years = Array.from(
    { length: Math.floor((lastYear - firstYear) / step) + 1 },
    (_, i) => firstYear + i * step,
  ).filter((year) => Date.UTC(year, 0, 1) >= start)

  const sorted = pins.toSorted((a, b) => time(a.at) - time(b.at))
  const boxes = sorted.map((pin) => ({ at: share(pin.at), width: labelWidth(pin) }))
  const tiers = TIERS.map((width) => placePins(boxes, width))
  const noted = sorted.map((pin) => Boolean(pin.note))
  const offsets = tiers.map((places) => rowOffsets(places, noted))
  const heights = Object.fromEntries(offsets.map((list, i) => [`--h${i}`, `${list.at(-1)!}rem`]))

  return (
    <div data-slot="site-timeline" className={cn('@container text-xs', className)}>
      <figure aria-label={label} className="hidden flex-col gap-1.5 @regular:flex">
        <div aria-hidden="true" className="relative h-5 text-faint tabular-nums">
          {years.map((year) => (
            <span
              key={year}
              className="absolute"
              style={{ insetInlineStart: percent(share(`${year}-01`)) }}
            >
              {year}
            </span>
          ))}
        </div>
        {lanes.map((lane, index) => {
          const { lanes: rowOf, count } = assignLanes(
            lane.map((s) => ({ start: time(s.start), end: until(s) })),
          )
          return (
            <ul key={index} className="relative" style={{ height: `${count * 2.25 - 0.25}rem` }}>
              {lane.map((s, i) => (
                <li
                  key={`${s.label}-${s.start}`}
                  className={cn(
                    'absolute flex h-8 items-center gap-2 overflow-hidden rounded-ctrl px-2.5 whitespace-nowrap text-muted-foreground',
                    index === 0 ? 'bg-accent' : 'border border-border',
                    s.open === true &&
                      'rounded-e-none bg-linear-to-r from-accent from-70% to-brand-fill/40 rtl:bg-linear-to-l',
                  )}
                  style={{
                    top: `${rowOf[i]! * 2.25}rem`,
                    insetInlineStart: percent(share(s.start)),
                    width: percent(
                      Math.max(
                        (Math.min(until(s), time(to)) - Math.max(time(s.start), start)) / span,
                        0,
                      ),
                    ),
                  }}
                >
                  <b className="font-medium text-foreground">{s.label}</b>
                  {s.note}
                  <span className="sr-only">{range(s)}</span>
                </li>
              ))}
            </ul>
          )
        })}
        {sorted.length > 0 && (
          <ul className={cn('relative h-(--h)', AREA_TIERS)} style={heights as CSSProperties}>
            {sorted.map((pin, index) => {
              const vars = pinVars(boxes[index]!, tiers, offsets, index)
              const body = (
                <>
                  <span data-pin-label className="block truncate text-foreground">
                    {pin.label}
                  </span>
                  {pin.note !== undefined && (
                    <span className="block truncate text-faint">{pin.note}</span>
                  )}
                  <span className="sr-only">{said(pin.at)}</span>
                </>
              )
              const text = 'block px-2 pt-[calc(var(--o)+0.5rem)] leading-4 [text-align:var(--a)]'
              return (
                <li
                  key={`${pin.label}-${pin.at}`}
                  className={cn(
                    'absolute top-0 start-[calc(var(--x)-var(--f)*var(--w))] w-(--w)',
                    PIN_TIERS,
                  )}
                  style={vars}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-0 start-[calc(var(--f)*(100%-1px))] h-[calc(var(--o)+0.75rem)] w-px bg-faint"
                  >
                    <span className="absolute top-0 -start-[3px] size-[7px] rounded-full bg-brand-fill" />
                  </span>
                  {pin.href === undefined ? (
                    <span className={text}>{body}</span>
                  ) : (
                    <a
                      href={pin.href}
                      className={cn(text, 'focus-ring no-underline hover:underline')}
                    >
                      {body}
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </figure>
      <figure aria-label={label} className="flex flex-col gap-4 text-sm @regular:hidden">
        {lanes.map((lane, index) => (
          <ul key={index} className="flex flex-col gap-2">
            {lane
              .toSorted((a, b) => time(a.start) - time(b.start))
              .map((s) => (
                <li key={`${s.label}-${s.start}`} className="flex flex-col">
                  <span className="text-xs text-faint tabular-nums">{range(s)}</span>
                  <span className="font-medium text-foreground">{s.label}</span>
                  {s.note !== undefined && <span className="text-muted-foreground">{s.note}</span>}
                </li>
              ))}
          </ul>
        ))}
        {sorted.length > 0 && (
          <ul className="flex flex-col gap-2">
            {sorted.map((pin) => (
              <li key={`${pin.label}-${pin.at}`} className="flex flex-col">
                <span className="text-xs text-faint tabular-nums">{said(pin.at)}</span>
                {pin.href === undefined ? (
                  <span className="font-medium text-foreground">{pin.label}</span>
                ) : (
                  <a href={pin.href} className="focus-ring font-medium text-foreground underline">
                    {pin.label}
                  </a>
                )}
                {pin.note !== undefined && (
                  <span className="text-muted-foreground">{pin.note}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </figure>
    </div>
  )
}
