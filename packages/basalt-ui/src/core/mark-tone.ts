/**
 * The paint of a small mark (`MiniBars`, the `Meter` segments and parts, the sparkline's breaches),
 * closed to the tone set, except a category `Meter` part, which takes a series ref. A state is drawn
 * quiet when common and at full strength when the exception, so twenty good runs read as texture and the one failed run stands out. No new token: the tone inks at
 * `MARK_QUIET_PCT` clear 2:1 on card and inset and at full clear 3:1 (`mark-tone.contrast.test.ts`).
 * `accent` paints with the `brand` ink: `brand-fill` fails 3:1 on a dark card.
 */
import type { CSSProperties } from 'react'
import type { GroupRef } from '../tokens/core'
import type { Tone } from './ports'

/** The share of its ink a quiet mark keeps, percent; the class strings below spell it out. */
export const MARK_QUIET_PCT = 55

/** Each tone's fill at full strength, one class per tone, written out so the scanner sees each. */
export const MARK_FULL: Readonly<Record<Tone, string>> = {
  neutral: 'bg-muted-foreground',
  accent: 'bg-brand',
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  info: 'bg-info',
}

/** Each tone's fill at the quiet strength. */
export const MARK_QUIET: Readonly<Record<Tone, string>> = {
  neutral: 'bg-muted-foreground/55',
  accent: 'bg-brand/55',
  good: 'bg-good/55',
  warn: 'bg-warn/55',
  bad: 'bg-bad/55',
  info: 'bg-info/55',
}

/**
 * Each tone drawn as a 1 px outline with no fill (a state that has not started). Always the full
 * ink: a hairline at the quiet strength would not clear 3:1.
 */
export const MARK_OUTLINE: Readonly<Record<Tone, string>> = {
  neutral: 'border border-muted-foreground',
  accent: 'border border-brand',
  good: 'border border-good',
  warn: 'border border-warn',
  bad: 'border border-bad',
  info: 'border border-info',
}

/** The common state of a set of marks unless the page names another. */
export const MARK_COMMON: Tone = 'good'

/** A mark is quiet when its tone is `neutral` or the common one; every other tone is an exception. */
export const isQuietTone = (tone: Tone, common: Tone = MARK_COMMON): boolean =>
  tone === 'neutral' || tone === common

/**
 * The fill class of one mark: quiet for `neutral` and the common tone, full otherwise. `quiet`
 * overrides that for one mark: `true` draws any tone quiet (two parts of one hue told apart),
 * `false` draws any tone, `neutral` included, at full strength.
 */
export const markFill = (
  tone: Tone,
  common: Tone = MARK_COMMON,
  quiet?: boolean | undefined,
): string => ((quiet ?? isQuietTone(tone, common)) ? MARK_QUIET : MARK_FULL)[tone]

/**
 * What paints a `Meter` part and its key: a state's tone, or a category's series color. A series is
 * never quieted: it is the app's own color, so a mix of it has no contrast floor to hold.
 */
export type PartInk = {
  /** An outline in the full ink or series color instead of a fill; `quiet` is not read. */
  outline?: boolean | undefined
  /**
   * A `groupTokens` ref drawn as a 1 px line inside the edge of a filled mark, for a fill too pale
   * to stand out; the app owns its two scheme values. Not read with `outline`.
   */
  innerLine?: GroupRef | undefined
} & (
  | { tone: Tone; quiet?: boolean | undefined; series?: never }
  /** A `groupTokens` ref, for parts that are categories and not verdicts. */
  | { series: GroupRef; tone?: never; quiet?: never }
)

type Paint = { className: string; style?: CSSProperties }

const inkPaint = (part: PartInk, common: Tone | undefined): Paint => {
  if (part.series === undefined)
    return {
      className:
        part.outline === true ? MARK_OUTLINE[part.tone] : markFill(part.tone, common, part.quiet),
    }
  return {
    className:
      part.outline === true
        ? 'border border-(--basalt-chart-part-ink)'
        : 'bg-(--basalt-chart-part-ink)',
    style: { '--basalt-chart-part-ink': part.series } as CSSProperties,
  }
}

/** Whether a part draws its inner line: an outlined one is already a line. */
export const isLined = (part: PartInk): boolean =>
  part.innerLine !== undefined && part.outline !== true

/**
 * The paint of a `Meter` part, its key and a `StatCell` row key: its outline, else its fill (a tone
 * by the quiet rule), with its inner line.
 */
export const partPaint = (part: PartInk, common?: Tone | undefined): Paint => {
  const paint = inkPaint(part, common)
  if (!isLined(part)) return paint
  return {
    className: `${paint.className} inset-ring inset-ring-(--basalt-chart-part-line)`,
    style: { ...paint.style, '--basalt-chart-part-line': part.innerLine } as CSSProperties,
  }
}

/** The tick that marks a target on a bar, in `Meter` and `StepRail`: the caller places it at `--tick`. */
export const TARGET_TICK = 'absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-foreground'
