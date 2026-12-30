import { Meter as UiMeter, MeterIndicator, MeterTrack } from '@ui-sdk/react/meter'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { useId } from 'react'
import type { ComponentProps, CSSProperties, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { NON_FINITE, useFormat } from '../core/format'
import { AppLink } from '../core/link'
import { markItem, markTarget, useMarkIndex } from '../core/mark-focus'
import { isLined, markFill, partPaint } from '../core/mark-tone'
import type { PartInk } from '../core/mark-tone'
import { mark } from '../core/messages/mark'
import { useText } from '../core/messages/use-text'
import type { LinkHref, ListFocus, MeterSpec, MeterZone, Tone } from '../core/ports'

/**
 * The `Meter` cva table: a bar and a readout line under it. Without `zones`, `tone` colors the
 * fill (default `neutral`); with zones each zone brings its own tone and `tone` is not read.
 *
 * @example
 * meterVariants({ tone: 'good' }) // class string for a non-`Meter` element
 */
export const meterVariants = cva('flex w-full flex-col gap-1', {
  variants: {
    tone: {
      neutral: '**:data-fill:bg-muted-foreground',
      accent: '**:data-fill:bg-brand-fill',
      good: '**:data-fill:bg-good',
      warn: '**:data-fill:bg-warn',
      bad: '**:data-fill:bg-bad',
      info: '**:data-fill:bg-info',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

/**
 * Every part this module exports, by its name to the `data-slot` UI SDK gives it. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`. The track and indicator are UI SDK's inner slots, not exports of this module.
 * The segment and parts strips are basalt's own marks: `data-name`.
 */
export const meterParts = { meter: 'meter' } as const

/** One class string per tone, written out so the scanner sees each. */
const ZONE_FILL: Record<Tone, string> = {
  neutral: 'fill-muted-foreground/25',
  accent: 'fill-brand-fill/25',
  good: 'fill-good/30',
  warn: 'fill-warn/30',
  bad: 'fill-bad/30',
  info: 'fill-info/30',
}

/** The shades of a bullet bar's bands by their count, darkest at the low end. */
const BAND_SHADES: Record<number, readonly string[]> = {
  2: ['fill-muted-foreground/50', 'fill-transparent'],
  3: ['fill-muted-foreground/50', 'fill-muted-foreground/24', 'fill-transparent'],
}

const ZONE_WORD: Record<Tone, string> = {
  neutral: 'text-muted-foreground',
  accent: 'text-brand',
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  info: 'text-info',
}

type MeterShared = {
  /** Layout only (`max-w-xs`, `mt-2`). Height belongs to the table. */
  className?: string
  /** Why the meter reads as it does, one muted line under the readout ("70 % under 0.40"). */
  cause?: string
}

/** The keys only the small size takes, barred on every other form. */
type MeterNoSmall = { size?: never; state?: never; upright?: never }

/** Where one band ends and the next begins, ascending, in the scale's own unit. */
type MeterBands = readonly [number] | readonly [number, number]

/** A value on a scale: a fill, zones or bands, with an optional target. */
export type MeterScaleProps = MeterSpec &
  ({ bands?: never } | { zones?: never; bands: MeterBands | undefined }) &
  MeterShared &
  MeterNoSmall &
  VariantProps<typeof meterVariants> & {
    bare?: never
    /** `false` drops the readout's value and its caption: a figure that already prints the value says it once. */
    readout?: false | undefined
    /**
     * One or two values marked across the track, each with its `format`ted number under it: a
     * range's two ends or one limit.
     */
    ticks?: readonly [number] | readonly [number, number]
    /**
     * The bar a value is read against (a bullet bar): one tall tick across the track. Without
     * `zones` the readout sits beside the track; `sentence` names the target ("ROAS 4.3x against a
     * 2.5x target").
     */
    target?: number | undefined
    /** `inline` writes the readout beside the track on one line. Default `inline` with a `target`. */
    layout?: 'stacked' | 'inline'
    /**
     * The scale's name in front of the track, for one inline line of 32 px (name, a 4 px track,
     * value). Its `ticks` are drawn on the track with no number row under it; past a single tick
     * (the limit) the fill and the value turn full ink.
     */
    name?: string | undefined
    segments?: never
    parts?: never
    verdict?: never
    legend?: never
    common?: never
    focus?: never
  }

/**
 * A scale drawn as the bar alone, for a table cell or a status strip where the words sit elsewhere:
 * no readout, no zone word, no ticks. The `sentence` is its accessible name; a value above `min`
 * keeps a visible stub of fill. A verdict is never color alone, so zones are not offered.
 */
export type MeterBareProps = Omit<MeterSpec, 'zones' | 'caption'> &
  Pick<MeterShared, 'className'> &
  MeterNoSmall &
  VariantProps<typeof meterVariants> & {
    bare: true
    readout?: never
    /** The bar a value is read against: one tall tick across the track. */
    target?: number | undefined
    /** Qualitative bands behind a thinner bar: where each ends, in the scale's unit. */
    bands?: MeterBands | undefined
    zones?: never
    caption?: never
    ticks?: never
    cause?: never
    layout?: never
    name?: never
    segments?: never
    parts?: never
    verdict?: never
    legend?: never
    common?: never
    focus?: never
  }

/** One segment of a status meter: what it is and the state it is in. */
export type MeterSegment = { label: string; tone: Tone }

/** A value missing from a source that has not answered, or one too old to trust, and one that needs the reader. */
export type MeterState = 'faint' | 'warning'

/**
 * A scale at the size of a status strip: a name and a figure in 12/16 over a 3 px bar with its tick,
 * or, `upright`, a bar of 4 by 18 px alone for a tight row, where the `sentence` is all that says it.
 * `state` paints the whole sign: `faint` for an old value or a source not read yet, `warning` for one
 * that needs the reader. A verdict is never color alone, so say the state in the `sentence` too.
 */
export type MeterSmallProps = Pick<MeterSpec, 'sentence' | 'value' | 'min' | 'max' | 'format'> &
  Pick<MeterShared, 'className'> & {
    size: 'sm'
    /** One tick on the bar: even use by now, or a limit. */
    target?: number | undefined
    state?: MeterState | undefined
    bare?: never
    zones?: never
    bands?: never
    ticks?: never
    caption?: never
    cause?: never
    tone?: never
    layout?: never
    readout?: never
    segments?: never
    parts?: never
    verdict?: never
    legend?: never
    common?: never
    focus?: never
  } & ({ upright?: false | undefined; name: string } | { upright: true; name?: never })

type MeterStripShared = MeterShared &
  MeterNoSmall & {
    /** What the meter shows, in one sentence ("2 of 3 goals met: revenue is behind"). */
    sentence: string
    /** The tone drawn quiet, with `neutral`; every other tone is full. Default `good`. */
    common?: Tone | undefined
    /**
     * The one focus seam over the segments or parts (`useChartFocus` over the same array): arrow keys
     * and a pointer walk them, the readout names the focused one and the page renders `focus.live`.
     */
    focus?: ListFocus<unknown> | undefined
    value?: never
    min?: never
    zones?: never
    ticks?: never
    target?: never
    bands?: never
    tone?: never
    bare?: never
  }

/** Several states side by side, one equal segment each, under a count ("2/3 met"). */
export type MeterSegmentsProps = MeterStripShared & {
  segments: readonly MeterSegment[]
  /** The count in words ("2/3 met"). */
  caption: string
  /** The verdict word beside the count ("At risk"). */
  verdict?: string | undefined
  parts?: never
  max?: never
  format?: never
  layout?: never
  legend?: never
}

/**
 * One part of a whole: its name, its size and its paint. A part that is a state takes a `tone`; one
 * that is a category takes a `series` color instead. `quiet` sets the strength of a tone against the
 * rule (the `common` tone and `neutral` quiet, the rest full): `true` draws any tone at the quiet
 * strength, so two parts of one hue read apart; `false` draws it at full strength. `outline` draws the
 * part as an outline with no fill (not started, beside the filled part in work). `href` links the part
 * to what it counts. `innerLine` draws a 1 px line of a series color inside the edge of a filled part
 * and its key, for a fill too pale to stand out on its own; it is not read with `outline`.
 */
export type MeterPart = PartInk & {
  label: string
  value: number
  href?: LinkHref | undefined
  /**
   * One sentence about this part, printed under the readout while the part is focused. It is read
   * only with `focus`. The line is hidden from assistive tech like the readout, so put the same
   * words in the focus's `announce`.
   */
  detail?: string | undefined
}

/** Parts of a total on one track, each as wide as its share. */
export type MeterPartsProps = MeterStripShared & {
  parts: readonly MeterPart[]
  /** The scale, when the parts need not fill the track; at least the total. */
  max?: number
  /** How a part's size and the total are written, default the page locale's number. */
  format?: (v: number) => string
  /** The words in the readout; default the total. */
  caption?: string
  /** A key under the track: each part's dot, size and name. Always shown if a part has an `href`. */
  legend?: boolean
  /** `inline` writes the readout beside the track on one line. */
  layout?: 'stacked' | 'inline'
  segments?: never
  verdict?: never
}

export type MeterProps = Omit<
  ComponentProps<'div'>,
  'className' | 'children' | 'role' | 'defaultValue' | 'color'
> &
  (MeterScaleProps | MeterBareProps | MeterSmallProps | MeterSegmentsProps | MeterPartsProps)

type Segment = { zone: MeterZone; start: number; end: number }

/** The zones as `[start, end]` fractions of the scale; the last one runs to `max`. */
function segmentsOf(zones: readonly MeterZone[], min: number, max: number): Segment[] {
  const span = max - min
  return zones.map((zone, index) => {
    const from = index === 0 ? min : (zones[index - 1]?.to ?? min)
    const to = index === zones.length - 1 ? max : Math.min(zone.to, max)
    return {
      zone,
      start: Math.min(1, Math.max(0, (from - min) / span)),
      end: Math.min(1, Math.max(0, (to - min) / span)),
    }
  })
}

/** The zone a value falls in: the first whose `to` reaches it, else the last. */
const zoneOf = (zones: readonly MeterZone[], value: number): MeterZone =>
  zones.find((zone) => value <= zone.to) ?? zones[zones.length - 1]!

/** A tick label near an end aligns to that end, so it never leaves the track's width. */
const edgeOf = (fraction: number): 'start' | 'middle' | 'end' =>
  fraction < 0.1 ? 'start' : fraction > 0.9 ? 'end' : 'middle'

const TICK_ALIGN = {
  start: 'translate-x-0',
  middle: '-translate-x-1/2',
  end: '-translate-x-full',
} as const

const pct = (fraction: number): string => `${fraction * 100}%`

/**
 * A value against a scale, in four forms. A **scale** (`value`, `max`): with `zones` the track is
 * tinted by zone, a marker sits at the value and the active zone's word is printed under it, so a
 * verdict is never color alone (every zone must carry a `label`); without zones it is a bar, and a
 * `target` draws a bullet bar with its readout beside it. `bands` (one or two ends, never with
 * `zones`) shades two or three qualitative ranges behind a thinner bar, darkest at the low end, in a
 * 12 px track; a value past `max` fills the track and adds a caret past its end, and the readout
 * keeps the true number. **Segments** (`segments`): several states
 * side by side under a count ("2/3 met") and a verdict word. **Parts** (`parts`): parts of a total,
 * each as wide as its share, with an optional `legend`. In segments and parts the `common` tone
 * (default `good`) and `neutral` are quiet and every other tone is full. `sentence` says what the
 * meter shows and is its accessible name. A part's `href` links its legend entry and track segment;
 * the legend is shown automatically and is the keyboard path. `format` prints
 * a value (default the page locale's number) and `caption` the words after it that name it on screen
 * ("US$13.89 spent", "of 150 listed"). `ticks` mark a range's ends or a limit on the track, `cause`
 * says why in a line under the readout. `bare` draws a scale as the track alone, with no readout
 * and no zones, for a table cell or a status strip whose words sit elsewhere; a value above the
 * minimum always keeps a 4 px stub of fill. A part's `quiet` overrides the strength its tone gets
 * from the rule above, so two parts of one hue read apart, and its `outline` draws it unfilled, a
 * state not started yet, and its `innerLine` draws a line inside the edge of a filled part. Parts that are categories take `series` (a `groupTokens` ref) instead of a
 * tone, so the track and the legend share the color of the app's charts. A part's `detail` is one sentence printed in a muted line under the readout
 * while that part is focused (it needs `focus`, and a screen reader hears it only through the focus's
 * `announce`); a meter with a detail reserves that line (16 px and the 4 px gap, two lines at most), so
 * a `StatCard` `height` for it is 48 px at least without a legend. A stacked scale is an 8 px track and a 16 px readout under a
 * 4 px gap, so 28 px (`bands` adds 4, a tick row 20, a `cause` its lines); a `StatCard` `height` below that
 * clips the readout, so a meter in its chart slot sets `height={28}` at least. A list of meters
 * joins one `useChartFocus` through the seam: the list spreads `focus.target`, each meter
 * `focus.item(i)`, and the page renders `focus.live` once.
 *
 * **Small** (`size="sm"`): a status-strip sign, see `MeterSmallProps`.
 *
 * @useWhen a value sits on a scale with named zones or a target (a training load, a quota), or a few states or parts are the message
 * @neverWhen the value is progress toward a goal (use Progress), a state per run or host (use MiniBars) or a trend (use Sparkline)
 * @instead Progress, StatCard, BarList
 * @example
 * <Meter size="sm" name="iu" sentence="iu, 74 percent used" value={74} max={100} target={93} />
 * <Meter size="sm" upright sentence="iu, 74 percent used" value={74} max={100} />
 * <Meter
 *   sentence="Training load 1.35, overreaching"
 *   value={1.35}
 *   max={2}
 *   zones={[
 *     { to: 0.8, tone: 'info', label: 'Detraining' },
 *     { to: 1.3, tone: 'good', label: 'Optimal' },
 *     { to: 2, tone: 'bad', label: 'Overreaching' },
 *   ]}
 * />
 * <Meter sentence="ROAS 4.3x against a 2.5x target" value={4.3} max={6} target={2.5} format={(v) => `${v}x`} />
 * <Meter sentence="Supply for 45 days, past the 30 shown, target 14" value={45} max={30} target={14} bands={[7, 14]} format={(v) => `${v} d`} />
 * <Meter
 *   sentence="Plan: 4 done, 2 in work, 3 ready"
 *   layout="inline"
 *   parts={[
 *     { label: 'Done', value: 4, tone: 'neutral' },
 *     { label: 'In work', value: 2, tone: 'accent' },
 *     { label: 'Ready', value: 3, tone: 'accent', outline: true },
 *   ]}
 * />
 * <Meter
 *   sentence="Spend by category"
 *   legend
 *   parts={[
 *     { label: 'Hosting', value: 40, series: app.hosting },
 *     { label: 'Tools', value: 15, series: app.tools },
 *   ]}
 * />
 * <Meter
 *   sentence="2 of 3 goals met, revenue behind"
 *   verdict="At risk"
 *   caption="2/3 met"
 *   segments={[{ label: 'Margin', tone: 'good' }, { label: 'Revenue', tone: 'bad' }, { label: 'Returns', tone: 'good' }]}
 * />
 */
export function Meter(props: MeterProps): ReactElement {
  if (props.size === 'sm') return <SmallMeter {...props} />
  if (props.segments !== undefined) return <SegmentMeter {...props} />
  if (props.parts !== undefined) return <PartMeter {...props} />
  return <ScaleMeter {...props} />
}

type DivProps = Omit<
  ComponentProps<'div'>,
  'className' | 'children' | 'role' | 'defaultValue' | 'color'
>

/** The attributes a strip of segments or parts takes: an image with its name, or the focus's tab stop. */
function stripProps(sentence: string, focus: ListFocus<unknown> | undefined, role: string) {
  return focus === undefined
    ? ({ role: 'img', 'aria-label': sentence } as const)
    : ({ ...markTarget(focus, role), 'aria-label': sentence } as const)
}

/** The index a shared focus names, within the strip's own items. */
function useFocusedAt(focus: ListFocus<unknown> | undefined, count: number): number | null {
  const index = useMarkIndex(focus)
  return index !== null && index < count ? index : null
}

const STRIP_RING = 'outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand'
// The focused part rings itself, inside its own edge: the track clips anything that sits outside it.
const PART_RING =
  'data-focused:-outline-offset-2 data-focused:outline-2 data-focused:outline-foreground'
const LEGEND_ITEM = 'inline-flex items-center gap-1 whitespace-nowrap'
// A linked entry is 16 px of text with a 44 px hit area on a coarse pointer. The area starts in the
// gap under the track and grows downward, so it never takes a tap from a segment's own link.
const LEGEND_LINK =
  'relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-top-1 pointer-coarse:after:h-11'

function Cause({ id, cause }: { id: string; cause: string | undefined }): ReactNode {
  if (cause === undefined) return null
  return (
    <p id={id} data-meter-cause="" className="m-0 text-xs text-muted-foreground">
      {cause}
    </p>
  )
}

function SegmentMeter({
  sentence,
  segments,
  caption,
  verdict,
  common,
  focus,
  cause,
  className,
  ...props
}: DivProps & MeterSegmentsProps): ReactElement {
  const causeId = useId()
  const chartRole = useText(mark)('mark.chartRole')
  const at = useFocusedAt(focus, segments.length)
  return (
    <div
      {...props}
      {...stripProps(sentence, focus, chartRole)}
      aria-describedby={cause === undefined ? undefined : causeId}
      data-name="meter"
      data-form="segments"
      className={cn('flex w-full min-w-0 flex-col gap-1', focus && STRIP_RING, className)}
    >
      <div
        aria-hidden="true"
        data-readout=""
        className="flex items-baseline justify-between gap-2 text-xs"
      >
        <span className="truncate font-medium text-foreground">
          {at === null ? verdict : segments[at]!.label}
        </span>
        <span className="shrink-0 text-muted-foreground tabular-nums">{caption}</span>
      </div>
      <div aria-hidden="true" className="flex h-1 gap-1">
        {segments.map((segment, i) => (
          <span
            // The place is part of the key: two segments may share a label.
            key={`${segment.label}:${i}`}
            data-segment={segment.label}
            data-tone={segment.tone}
            {...markItem(focus, i)}
            className={cn('h-full min-w-px flex-1 rounded-full', markFill(segment.tone, common))}
          />
        ))}
      </div>
      <Cause id={causeId} cause={cause} />
    </div>
  )
}

function PartMeter({
  sentence,
  parts,
  max,
  format: formatValue,
  caption,
  legend,
  layout = 'stacked',
  common,
  focus,
  cause,
  className,
  ...props
}: DivProps & MeterPartsProps): ReactElement {
  const intl = useFormat()
  const chartRole = useText(mark)('mark.chartRole')
  const causeId = useId()
  const print = formatValue ?? intl.number
  const drawn = parts.map((part) => (Number.isFinite(part.value) ? Math.max(0, part.value) : 0))
  const total = drawn.reduce((sum, v) => sum + v, 0)
  const scale = Math.max(max ?? 0, total) || 1
  const at = useFocusedAt(focus, parts.length)
  const said = at === null ? (caption ?? print(total)) : `${print(drawn[at]!)} ${parts[at]!.label}`
  const inline = layout === 'inline'
  const linked = parts.some((part) => part.href !== undefined)
  const detailed = focus !== undefined && parts.some((part) => part.detail !== undefined)
  const target = stripProps(sentence, focus, chartRole)
  const root = {
    ...props,
    'aria-describedby':
      cause === undefined || (linked && focus === undefined) ? undefined : causeId,
    'data-name': 'meter',
    'data-form': 'parts',
    className: cn(
      'flex w-full min-w-0 gap-1',
      inline ? 'flex-wrap items-center gap-2' : 'flex-col',
      focus && STRIP_RING,
      className,
    ),
  }
  const body = (
    <>
      <div
        role={linked ? 'img' : undefined}
        aria-label={linked ? sentence : undefined}
        aria-describedby={linked && cause !== undefined ? causeId : undefined}
        aria-hidden={linked ? undefined : 'true'}
        className={cn(
          'flex h-2 min-w-6 gap-px overflow-hidden rounded-full bg-selected',
          inline && 'flex-1',
        )}
      >
        {parts.map((part, i) => {
          if (drawn[i] === 0) return null
          const paint = partPaint(part, common)
          const lined = isLined(part)
          return (
            // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- prevent pointer focus on the hidden link without blocking its click
            <span
              key={part.label}
              data-part={part.label}
              data-tone={part.tone}
              data-outline={part.outline === true ? '' : undefined}
              data-inner-line={lined ? '' : undefined}
              aria-hidden={part.href === undefined ? undefined : 'true'}
              onMouseDown={part.href === undefined ? undefined : (event) => event.preventDefault()}
              {...markItem(focus, i)}
              style={{ ...paint.style, '--part': pct(drawn[i]! / scale) } as CSSProperties}
              className={cn(
                'h-full w-(--part) shrink-0',
                // The track clips square corners off a border or line: such a part rounds its own.
                (part.outline === true || lined) && 'rounded-full',
                PART_RING,
                paint.className,
              )}
            >
              {part.href !== undefined && (
                <AppLink href={part.href} tabIndex={-1} className="block size-full" />
              )}
            </span>
          )
        })}
      </div>
      {said !== '' && (
        <span
          aria-hidden="true"
          data-readout=""
          className={cn(
            'text-xs text-muted-foreground tabular-nums',
            inline ? 'min-w-6 shrink-0 text-end' : 'truncate text-end',
          )}
        >
          {said}
        </span>
      )}
      {(legend === true || linked) && (
        <span
          aria-hidden={linked ? undefined : 'true'}
          data-meter-legend=""
          className={cn(
            'flex flex-wrap gap-x-3 text-xs text-muted-foreground',
            // Wrapped rows of links sit 44 px apart for a thumb, so no two hit areas overlap.
            linked && 'pointer-coarse:gap-y-7',
            inline && 'basis-full',
          )}
        >
          {parts.map((part, i) => {
            const paint = partPaint(part, common)
            const content = (
              <>
                <span
                  data-meter-key=""
                  style={paint.style}
                  className={cn('size-1.5 rounded-full', paint.className)}
                />
                <span className="tabular-nums">{print(drawn[i]!)}</span> {part.label}
              </>
            )
            return part.href === undefined ? (
              <span key={part.label} className={LEGEND_ITEM}>
                {content}
              </span>
            ) : (
              <AppLink
                key={part.label}
                href={part.href}
                className={cn(LEGEND_ITEM, LEGEND_LINK, STRIP_RING)}
              >
                {content}
              </AppLink>
            )
          })}
        </span>
      )}
      {detailed && (
        <span
          aria-hidden="true"
          data-meter-detail=""
          className={cn(
            'line-clamp-2 min-h-4 text-xs text-muted-foreground',
            inline && 'basis-full',
          )}
        >
          {(at === null ? undefined : parts[at]!.detail) ?? '\u00a0'}
        </span>
      )}
      {cause !== undefined && (
        <div className={cn(inline && 'basis-full')}>
          <Cause id={causeId} cause={cause} />
        </div>
      )}
    </>
  )
  if (!linked)
    return (
      <div {...root} {...target}>
        {body}
      </div>
    )
  if (focus === undefined)
    return (
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the meter is a group of links, not a form fieldset
      <div {...root} role="group">
        {body}
      </div>
    )
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the chart focus seam handles keys on its group; links keep their own keys
    <div
      {...root}
      {...target}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the chart focus group is not a form fieldset
      role="group"
      onKeyDown={(event) => {
        if (event.target === event.currentTarget) markTarget(focus, chartRole).onKeyDown(event)
      }}
    >
      {body}
    </div>
  )
}

/** Fill, name and figure by state: the whole sign turns, never the bar alone. */
const SMALL_PAINT = {
  rest: { fill: 'bg-muted-foreground', name: 'text-muted-foreground', figure: 'text-foreground' },
  faint: { fill: 'bg-faint/70', name: 'text-faint', figure: 'text-faint' },
  warning: { fill: 'bg-warn', name: 'text-warn', figure: 'text-warn' },
} as const

function SmallMeter({
  size: _size,
  sentence,
  value,
  min = 0,
  max,
  format: formatValue,
  target,
  state,
  upright,
  name,
  className,
  id,
  ...props
}: DivProps & MeterSmallProps): ReactElement {
  const intl = useFormat()
  const present = typeof value === 'number' && Number.isFinite(value)
  const text = present ? (formatValue ?? intl.number)(value) : NON_FINITE
  const span = max - min
  const at = (v: number): number => (span > 0 ? Math.min(1, Math.max(0, (v - min) / span)) : 0)
  const fraction = present ? at(value) : 0
  const paint = SMALL_PAINT[state ?? 'rest']
  const tick = target !== undefined && Number.isFinite(target) ? pct(at(target)) : undefined
  return (
    <UiMeter
      {...props}
      {...(id === undefined ? {} : { id })}
      data-name="meter"
      data-form={upright === true ? 'upright' : 'small'}
      data-state={state}
      aria-label={sentence}
      value={present ? value : min}
      min={min}
      max={max}
      getValueLabel={() => text}
      className={cn(
        upright === true ? 'inline-flex shrink-0' : 'flex w-full min-w-0 flex-col gap-0.5',
        className,
      )}
    >
      {upright !== true && (
        <div
          aria-hidden="true"
          data-readout=""
          className="flex items-baseline justify-between gap-1 text-xs leading-4"
        >
          <span data-meter-name="" className={cn('truncate', paint.name)}>
            {name}
          </span>
          <span className={cn('shrink-0 tabular-nums', paint.figure)}>{text}</span>
        </div>
      )}
      <div aria-hidden="true" className={cn('relative', upright === true && 'h-[18px] w-1')}>
        <MeterTrack
          className={cn(
            'relative block overflow-hidden rounded-full bg-selected',
            upright === true ? 'size-full' : 'h-[3px] w-full',
          )}
        >
          {present &&
            (upright === true ? (
              <span
                data-fill=""
                style={{ '--part': pct(fraction) } as CSSProperties}
                className={cn(
                  'absolute inset-x-0 bottom-0 h-(--part) rounded-full',
                  fraction > 0 && 'min-h-0.5',
                  paint.fill,
                )}
              />
            ) : (
              <MeterIndicator
                data-fill=""
                className={cn('block h-full rounded-full', fraction > 0 && 'min-w-0.5', paint.fill)}
              />
            ))}
        </MeterTrack>
        {tick !== undefined && (
          <span
            data-meter-target=""
            style={{ '--tick': tick } as CSSProperties}
            className={cn(
              'absolute rounded-full bg-foreground',
              upright === true
                ? '-inset-x-px bottom-(--tick) h-px translate-y-1/2'
                : '-inset-y-0.5 left-(--tick) w-0.5 -translate-x-1/2',
            )}
          />
        )}
      </div>
    </UiMeter>
  )
}

function ScaleMeter({
  sentence,
  value,
  min = 0,
  max,
  zones,
  format: formatValue,
  caption,
  ticks,
  target,
  bands,
  layout,
  name,
  cause,
  tone,
  bare,
  readout,
  className,
  segments: _segments,
  parts: _parts,
  verdict: _verdict,
  legend: _legend,
  common: _common,
  focus: _focus,
  size: _size,
  state: _state,
  upright: _upright,
  ...props
}: DivProps & (MeterScaleProps | MeterBareProps)): ReactElement {
  const intl = useFormat()
  const causeId = useId()
  const present = typeof value === 'number' && Number.isFinite(value)
  const print = (v: number): string => (formatValue ?? intl.number)(v)
  const text = present ? print(value) : NON_FINITE
  const said = caption === undefined ? text : `${text} ${caption}`
  const span = max - min
  const at = (v: number): number => (span > 0 ? Math.min(1, Math.max(0, (v - min) / span)) : 0)
  const fraction = present && span > 0 ? Math.min(1, Math.max(0, (value - min) / span)) : 0
  const active = present && zones !== undefined ? zoneOf(zones, value) : undefined
  const marker = Math.min(0.99, Math.max(0.01, fraction))
  const over = present && span > 0 && value > max
  const bullet = bands !== undefined && zones === undefined
  // A zone word needs its own line, so a zoned meter stays stacked unless the page says otherwise.
  const inline =
    bare !== true &&
    (layout ??
      (name !== undefined || (target !== undefined && zones === undefined)
        ? 'inline'
        : 'stacked')) === 'inline'
  const line = inline && name !== undefined
  // One tick on a named line is its limit.
  const past = line && present && ticks?.length === 1 && value > ticks[0]
  const { id, ...rest } = props
  return (
    <UiMeter
      {...rest}
      {...(id === undefined ? {} : { id })}
      data-name="meter"
      aria-label={sentence}
      value={present ? value : min}
      min={min}
      max={max}
      aria-describedby={cause === undefined ? undefined : causeId}
      getValueLabel={() => (active ? `${said}, ${active.label}` : said)}
      data-form={bare === true ? 'bare' : undefined}
      data-layout={inline ? 'inline' : undefined}
      data-over-limit={past ? '' : undefined}
      className={cn(
        meterVariants({ tone }),
        inline && 'flex-row flex-wrap items-center gap-x-2',
        line && 'min-h-8',
        past && '**:data-fill:bg-foreground',
        // A bar over bands: the indicator keeps the track's height and paints its middle third.
        bullet && '**:data-fill:bg-clip-content **:data-fill:py-1',
        bullet && (tone ?? 'neutral') === 'neutral' && '**:data-fill:bg-foreground',
        className,
      )}
    >
      {line && (
        <span
          aria-hidden="true"
          data-meter-name=""
          className="shrink-0 text-xs text-muted-foreground"
        >
          {name}
        </span>
      )}
      <div aria-hidden="true" className={cn('relative', inline && 'min-w-6 flex-1')}>
        <MeterTrack
          className={cn(
            'relative block w-full overflow-hidden bg-selected',
            bullet ? 'h-3 rounded-chip' : line ? 'h-1 rounded-full' : 'h-2 rounded-full',
          )}
        >
          {bullet && (
            <svg
              className="absolute inset-0 size-full"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {[min, ...bands].map((from, i) => (
                <rect
                  key={from}
                  data-meter-band=""
                  x={pct(at(from))}
                  width={pct(Math.max(0, at(bands[i] ?? max) - at(from)))}
                  height="100%"
                  className={BAND_SHADES[bands.length + 1]?.[i]}
                />
              ))}
            </svg>
          )}
          {zones === undefined ? (
            present && (
              <MeterIndicator
                data-fill=""
                // A bare bar has no readout to say the value, so a few percent of a narrow one keeps a stub.
                className={cn(
                  'relative block h-full',
                  !bullet && 'rounded-full',
                  bare === true && fraction > 0 && 'min-w-1',
                )}
              />
            )
          ) : (
            <svg
              className="absolute inset-0 size-full"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {segmentsOf(zones, min, max).map(({ zone, start, end }) => (
                <rect
                  key={zone.label}
                  x={pct(start)}
                  width={pct(end - start)}
                  height="100%"
                  className={ZONE_FILL[zone.tone]}
                />
              ))}
              {present && (
                <line
                  x1={pct(marker)}
                  x2={pct(marker)}
                  y1="0"
                  y2="100%"
                  strokeWidth="3"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-foreground"
                />
              )}
            </svg>
          )}
        </MeterTrack>
        {ticks?.map((tick) => (
          <span
            key={tick}
            data-meter-tick=""
            style={{ '--tick': pct(at(tick)) } as CSSProperties}
            className={cn(
              'absolute left-(--tick) w-px -translate-x-1/2 bg-foreground',
              line ? '-inset-y-[3px]' : '-inset-y-0.5',
            )}
          />
        ))}
        {target !== undefined && Number.isFinite(target) && (
          <span
            data-meter-target=""
            style={{ '--tick': pct(at(target)) } as CSSProperties}
            className={cn(
              'absolute -inset-y-1 left-(--tick) w-0.5 -translate-x-1/2 rounded-full bg-foreground',
              // The bar under it is the same ink: a surface edge keeps the tick apart.
              bullet && 'ring-1 ring-card',
            )}
          />
        )}
        {over && (
          // Past the end of the track, in the gap beside it, so rows keep one scale width.
          <svg
            data-meter-over=""
            viewBox="0 0 6 8"
            aria-hidden="true"
            className="absolute start-full top-1/2 ms-0.5 h-2 w-1.5 -translate-y-1/2 fill-foreground rtl:rotate-180"
          >
            <path d="M0 0L6 4L0 8Z" />
          </svg>
        )}
      </div>
      {bare !== true && !line && ticks !== undefined && (
        <div
          aria-hidden="true"
          className={cn(
            'relative h-lh text-xs text-muted-foreground tabular-nums',
            inline && 'order-last basis-full',
          )}
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              data-meter-tick-label=""
              style={{ '--tick': pct(at(tick)) } as CSSProperties}
              className={cn(
                'absolute left-(--tick) whitespace-nowrap',
                TICK_ALIGN[edgeOf(at(tick))],
              )}
            >
              {print(tick)}
            </span>
          ))}
        </div>
      )}
      {bare !== true && (readout !== false || active !== undefined) && (
        <div
          data-readout=""
          className={cn(
            'flex items-baseline justify-between gap-2 text-xs',
            inline && 'shrink-0 whitespace-nowrap',
          )}
        >
          {active ? (
            <span className={cn('font-medium', ZONE_WORD[active.tone])}>{active.label}</span>
          ) : (
            !inline && <span />
          )}
          {readout !== false && (
            <span className="min-w-0 text-end text-muted-foreground">
              <span className={cn('tabular-nums', past && 'font-semibold text-foreground')}>
                {text}
              </span>
              {caption !== undefined && <span data-meter-caption=""> {caption}</span>}
            </span>
          )}
        </div>
      )}
      {bare !== true && cause !== undefined && (
        <div className={cn(inline && 'basis-full')}>
          <Cause id={causeId} cause={cause} />
        </div>
      )}
    </UiMeter>
  )
}
