/**
 * Compile-time proof of the IntervalTrack series color, checked by `tsc --noEmit`. A series takes a
 * `{ light, dark }` pair or a `groupTokens` ref; a raw string is refused. Remove a `@ts-expect-error`
 * line and the file stops compiling.
 */
import type { IntervalSeries } from './interval-track'
import { groupTokens } from '../../tokens'

const app = groupTokens('app', { sessions: { light: '#2871c7', dark: '#5190f7' } })

export const pairSeries: IntervalSeries = {
  key: 'sessions',
  label: 'Sessions',
  color: { light: '#2871c7', dark: '#5190f7' },
}

export const refSeries: IntervalSeries = {
  key: 'sessions',
  label: 'Sessions',
  color: app.sessions,
}

export const rawSeries: IntervalSeries = {
  key: 'sessions',
  label: 'Sessions',
  // @ts-expect-error a span series takes a pair or a groupTokens ref, never a raw string
  color: 'var(--basalt-chart-1)',
}
