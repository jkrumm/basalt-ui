import type { MeterProps } from './meter'

/**
 * Hand-authored guard for `meter` (docs/v3/ARCHITECTURE.md 4.2). `requires` survives eject;
 * `closed` is dropped on eject. Zones are `MeterSpec` from `src/core/ports.ts`: two or more, each
 * with a `label`, because a verdict is never color alone.
 */

// basalt:guard requires
type Called = {
  tone?: 'neutral' | 'accent' | 'good' | 'warn' | 'bad' | 'info'
  sentence: string
  value: number | null
  min?: number
  max: number
}

export const requires = (
  c: Called,
): Pick<
  Extract<MeterProps, { value: number | null }>,
  'tone' | 'sentence' | 'value' | 'min' | 'max'
> => c

// basalt:guard closed
// The guard is also imported at run time, so the ref is a cast and not a declaration.
const toolsSeries = 'var(--basalt-chart-1)' as import('../tokens/core').GroupRef

// @ts-expect-error a part is a state or a category, never both
export const tonedSeries: import('./meter').MeterPart = {
  label: 'Tools',
  value: 1,
  tone: 'good',
  series: toolsSeries,
}

export const rawSeries: import('./meter').MeterPart = {
  label: 'Tools',
  value: 1,
  // @ts-expect-error a series is a `groupTokens` ref, never a raw color
  series: '#2f6fed',
}

export const rawInnerLine: import('./meter').MeterPart = {
  label: 'Tools',
  value: 1,
  tone: 'neutral',
  // @ts-expect-error the inner line is a `groupTokens` ref, never a raw color
  innerLine: '#7d7d83',
}

// @ts-expect-error tone is a closed union, not a free string
export const closedTone: Pick<MeterProps, 'tone'> = { tone: 'purple' }

export const unlabelledZone: Pick<MeterProps, 'zones'> = {
  zones: [
    { to: 1, tone: 'good', label: 'Fine' },
    // @ts-expect-error a zone without a label is color alone
    { to: 2, tone: 'bad' },
  ],
}

// @ts-expect-error a zoned meter has at least two zones
export const oneZone: Pick<MeterProps, 'zones'> = { zones: [{ to: 2, tone: 'good', label: 'All' }] }

// @ts-expect-error ticks are a range's two ends or one limit, never a scale
export const threeTicks: Pick<MeterProps, 'ticks'> = { ticks: [1, 2, 3] }

const FINE_HIGH: NonNullable<MeterProps['zones']> = [
  { to: 1, tone: 'good', label: 'Fine' },
  { to: 2, tone: 'bad', label: 'High' },
]

// @ts-expect-error a bare scale has no zone word, so no zones: a verdict is never color alone
export const bareZones: MeterProps = {
  bare: true,
  sentence: 'Load',
  value: 1,
  max: 2,
  zones: FINE_HIGH,
}

// @ts-expect-error a bare scale prints nothing, so no caption
export const bareCaption: MeterProps = {
  bare: true,
  sentence: 'Load',
  value: 1,
  max: 2,
  caption: 'spent',
}

export const zonesAndBands: MeterProps = {
  sentence: 'Load',
  value: 1,
  max: 2,
  zones: FINE_HIGH,
  // @ts-expect-error zones and bands are two readings of one track
  bands: [1],
}

// @ts-expect-error a meter needs its sentence
export const unnamed: MeterProps = { value: 1, max: 2 }

// @ts-expect-error a label is not the meter's sentence
export const labelled: MeterProps = { label: 'Load', value: 1, max: 2 }

// @ts-expect-error segments need their count
export const uncounted: MeterProps = { sentence: 'Goals', segments: [] }

// @ts-expect-error a meter is one form, never a value and segments
export const twoForms: MeterProps = { sentence: 'Goals', segments: [], caption: '0/0', value: 1 }
