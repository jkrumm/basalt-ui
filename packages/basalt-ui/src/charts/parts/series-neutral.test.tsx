/**
 * A series that gives no color (Issue 7365): a lone one draws in neutral ink, several take the
 * categorical steps, and an explicit pair always wins.
 */
import { describe, expect, test } from 'bun:test'
import { CV } from '../core/theme'
import type { Series } from '../contract'
import { inksOf, toEngineSeries, toEngineSpec } from './cartesian-adapt'

type Row = { at: number; a: number; b: number }
const DATA: readonly Row[] = [0, 1, 2].map((at) => ({ at, a: at, b: at * 2 }))
const PAIR = { light: '#0077bd', dark: '#5fb4f0' }

const line = (key: 'a' | 'b', color?: typeof PAIR): Series<Row> => ({
  key,
  label: key,
  mark: 'line',
  y: (d) => d[key],
  ...(color !== undefined && { color }),
})

describe('series with no color', () => {
  test('a lone series is neutral ink', () => {
    const spec = toEngineSpec<Row>({
      label: 'Sessions',
      data: DATA,
      x: { value: (d) => d.at },
      series: [line('a')],
    })
    expect(spec.series[0]!.color).toBe(CV.seriesNeutral)
    expect(CV.seriesNeutral).toBe('var(--basalt-ink-muted)')
  })

  test('two series with no color reach the spec in the categorical steps', () => {
    const spec = toEngineSpec<Row>({
      label: 'Both',
      data: DATA,
      x: { value: (d) => d.at },
      series: [line('a'), line('b')],
    })
    expect(spec.series.map((s) => s.color)).toEqual([
      'var(--basalt-chart-1)',
      'var(--basalt-chart-2)',
    ])
  })

  test('an explicit pair wins on a lone series', () => {
    expect(toEngineSeries(line('a', PAIR)).color).toBe('light-dark(#0077bd, #5fb4f0)')
  })

  test('several series take the categorical steps in order; a given pair keeps its place out', () => {
    expect(inksOf([line('a'), line('b')])).toEqual([
      'var(--basalt-chart-1)',
      'var(--basalt-chart-2)',
    ])
    expect(inksOf([line('a', PAIR), line('b')])).toEqual([undefined, 'var(--basalt-chart-1)'])
  })

  test('an overlay beside one series of its own leaves that series neutral', () => {
    const overlay: Series<Row> = { ...line('b'), role: 'overlay' }
    expect(inksOf([line('a'), overlay])).toEqual([CV.seriesNeutral, CV.seriesNeutral])
  })
})
