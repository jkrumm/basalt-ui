/**
 * The regions of the three frames (footer, legend, tabs, tiles, strip, headline figure) in each phase:
 * a figure prints only while the frame shows its data. The page passes the same props throughout, as
 * one that derives them from `data ?? 0` does.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import { ChartCard } from '../charts/parts/chart-card'
import { enumSpec } from '../core/frame-spec.test-support'
import { frameTabs, frameTiles } from '../core/frame-regions'
import type { RegionPhase } from '../core/frame-regions'
import type { FrameFooter, FrameState, FrameStrip } from '../core/phase'
import { DataPanel } from './data-panel'
import { CardFigure, CardFooter, CardStrip, CardTabs } from './frame-kit'
import { StatCard } from './stat-card'

afterEach(cleanup)

const settled = { isPending: false, isError: false, error: null }
const STATES: readonly (FrameState & { name: string; shows: boolean })[] = [
  { name: 'ready', shows: true, phase: 'ready' },
  { name: 'stale', shows: true, phase: { ...settled, isError: true, isRefetchError: true } },
  { name: 'loading', shows: false, phase: 'loading' },
  {
    name: 'offline',
    shows: false,
    phase: { ...settled, isPending: true, fetchStatus: 'paused' } as never,
  },
  { name: 'error', shows: false, phase: { tag: 'error' } },
  { name: 'empty', shows: false, phase: 'ready', empty: { cause: 'None yet' } },
]

const INK = { light: 'currentColor', dark: 'currentColor' }
const legend = [{ key: 'a', label: 'Legend', color: INK, value: 7101 }]
const strip: FrameStrip = [
  {
    label: 'Strip',
    value: 7201,
    sub: 'sub 7202',
    delta: { value: '+7203', polarity: 'up-good' as const },
  },
  { label: 'Second', value: null },
]
const footer: FrameFooter = [{ label: 'Foot', value: 7301 }]
const tabs = (): ReturnType<typeof frameTabs> =>
  frameTabs(enumSpec([{ value: 'high', count: 7401 }]).spec)
const tiles = (): ReturnType<typeof frameTiles> =>
  frameTiles(enumSpec([{ value: 'high', count: 7501 }]).spec)

/** Every figure the page passed that the frame prints, by its number. */
const figures = (root: HTMLElement): string[] =>
  [...(root.textContent ?? '').replaceAll(',', '').matchAll(/7\d0\d/g)].map(([n]) => n)

describe.each(STATES)('$name', ({ name, shows, phase, empty }) => {
  const state: FrameState = { phase, empty }

  test('StatCard', () => {
    const { container } = render(
      <StatCard title="Merges" value={7001} footer={footer} legend={legend} {...state} />,
    )
    expect(figures(container)).toEqual(shows ? ['7001', '7101', '7301'] : [])
    expect(container.textContent).toContain('Foot')
    expect(container.querySelector('dd')?.getAttribute('data-state')).toBe(shows ? null : name)
  })

  test('DataPanel', () => {
    const { container } = render(
      <DataPanel
        title="Merges"
        bodySize={{ rows: 3 }}
        legend={legend}
        tiles={tiles()}
        tabs={tabs()}
        strip={strip}
        footer={footer}
        body={() => null}
        {...state}
      />,
    )
    expect(figures(container)).toEqual(
      shows ? ['7101', '7501', '7401', '7201', '7203', '7202', '7301'] : [],
    )
    expect(container.querySelector('[data-slot="card-strip"]')?.getAttribute('data-phase')).toBe(
      shows ? null : name,
    )
  })

  test('ChartCard', () => {
    const { container } = render(
      <ChartCard
        title="Merges"
        figure={{ value: 7001 }}
        legend={legend}
        tabs={tabs()}
        strip={strip}
        footer={footer}
        chart={() => null}
        {...state}
      />,
    )
    // A loading chart legend prints its values: the one region that does not wait for the data.
    expect(figures(container)).toEqual(
      shows
        ? ['7401', '7001', '7101', '7201', '7203', '7202', '7301']
        : name === 'loading'
          ? ['7101']
          : [],
    )
  })
})

describe('the frame kit', () => {
  const kit = (phase: RegionPhase): ReactElement => (
    <>
      <CardTabs tabs={tabs()} phase={phase} />
      <CardStrip stats={strip} phase={phase} />
      <CardFigure figure={{ label: 'Lead', value: 7001 }} phase={phase} />
      <CardFooter footer={footer} legend={legend} phase={phase} />
    </>
  )

  test('offline prints no figure and keeps the labels', () => {
    const { container } = render(kit('offline'))
    expect(figures(container)).toEqual([])
    expect(container.querySelector('[data-slot="chart-figure"] [data-basalt-figure]')).toBeNull()
    for (const label of ['Strip', 'Lead', 'Foot', 'Legend'])
      expect(container.textContent).toContain(label)
  })

  test('other prints them all', () => {
    const { container } = render(kit('other'))
    expect(figures(container)).toEqual(['7401', '7201', '7203', '7202', '7001', '7101', '7301'])
  })
})
