/**
 * The paint of a small mark (`MiniBars`, the `Meter` segments and parts, the sparkline's breaches),
 * closed to the tone set. The common state is drawn quiet and the exception at full strength, so
 * twenty good runs read as texture and the one failed run stands out. No new token: the tone inks at
 * `MARK_QUIET_PCT` clear 2:1 on card and inset and at full clear 3:1 (`mark-tone.contrast.test.ts`).
 * `accent` paints with the `brand` ink: `brand-fill` fails 3:1 on a dark card.
 */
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

/** The paint of a `Meter` part and of its key: its outline, else its fill by the quiet rule. */
export const partPaint = (
  part: { tone: Tone; quiet?: boolean | undefined; outline?: boolean | undefined },
  common?: Tone | undefined,
): string =>
  part.outline === true ? MARK_OUTLINE[part.tone] : markFill(part.tone, common, part.quiet)
