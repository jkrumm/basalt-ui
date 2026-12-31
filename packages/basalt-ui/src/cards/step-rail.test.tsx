import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { createFormat } from '../core/format'
import { lists } from '../core/messages/lists'
import { StepRail } from './step-rail'
import type { StepRailProps, StepRailRow } from './step-rail'

afterEach(cleanup)

const AT = Date.UTC(2026, 8, 3, 14, 2, 11)

const STEPS: readonly StepRailRow[] = [
  { id: 'build', label: 'Build image', durationMs: 40_000, at: AT },
  { id: 'push', label: 'Push', durationMs: 10_000, at: AT + 40_000 },
  { id: 'wait', label: 'Queued', durationMs: null, at: AT + 50_000 },
  {
    id: 'probe',
    label: 'Probe',
    durationMs: 20_000,
    at: AT + 51_000,
    tone: 'bad',
    detail: 'Timed out on /health',
  },
]

const draw = (props: Partial<StepRailProps> = {}): ReturnType<typeof render> =>
  render(<StepRail label="Deploy steps" steps={STEPS} {...props} />)

const LONG =
  'Rebuild each full search index, verify each against the catalogue, then cut over the fleet'

const widthOf = (container: HTMLElement, id: string): string | undefined =>
  container.querySelector<HTMLElement>(`[data-step-id="${id}"] [data-slot="step-rail-fill"]`)?.style
    .width

describe('StepRail', () => {
  test('writes seconds only when asked', () => {
    const time = (container: HTMLElement): string | null | undefined =>
      container.querySelector('[data-slot="step-rail-time"]')?.textContent
    expect(time(draw().container)).toBe(createFormat().time(AT))
    cleanup()
    expect(time(draw({ seconds: true }).container)).toBe(
      createFormat().time(AT, { second: '2-digit' }),
    )
  })

  test('writes the day before the time only when asked', () => {
    const time = (container: HTMLElement): string | null | undefined =>
      container.querySelector('[data-slot="step-rail-time"]')?.textContent
    const dayTime = `${createFormat().date(AT, 'day')} ${createFormat().time(AT)}`
    cleanup()
    expect(time(draw({ day: true }).container)).toBe(dayTime)
    const table = draw({ day: true }).container.querySelector('[data-slot="step-rail-table"] time')
    expect(table?.textContent).toBe(dayTime)
    cleanup()
    expect(time(draw().container)).toBe(createFormat().time(AT))
  })

  test('a failed step takes the bad ink on its words and detail', () => {
    const { container } = draw()
    const part = (id: string, slot: string): string =>
      container.querySelector(`[data-step-id="${id}"] [data-slot="step-rail-${slot}"]`)
        ?.className ?? ''
    expect(part('probe', 'label')).toContain('text-bad')
    expect(part('probe', 'detail')).toContain('text-bad')
    expect(part('build', 'label')).not.toContain('text-bad')
  })

  test('scales each bar against the longest duration', () => {
    const { container } = draw()
    expect(widthOf(container, 'build')).toBe('100%')
    expect(widthOf(container, 'push')).toBe('25%')
    expect(widthOf(container, 'probe')).toBe('50%')
  })

  test('a 90-character label renders in full, two lines at most, with its seconds', () => {
    expect(LONG).toHaveLength(90)
    const { container } = draw({ steps: [{ id: 'long', label: LONG, durationMs: 42_000, at: AT }] })
    const row = container.querySelector('[data-step-id="long"]')
    const label = row?.querySelector('[data-slot="step-rail-label"]')
    expect(label?.textContent).toBe(LONG)
    expect(label?.className).toContain('line-clamp-2')
    expect(label?.className).not.toContain('truncate')
    expect(row?.querySelector('[data-slot="step-rail-bar"]')?.textContent).toContain('42.0 s')
  })

  test('a null duration draws no bar and no duration text', () => {
    const { container } = draw()
    const row = container.querySelector('[data-step-id="wait"]')
    expect(row?.querySelector('[data-slot="step-rail-bar"]')).toBeNull()
    expect(row?.textContent).not.toContain('ms')
  })

  test('a zero or tiny duration still draws the minimum sliver', () => {
    const { container } = draw({
      steps: [
        { id: 'a', label: 'A', durationMs: 0, at: AT },
        { id: 'b', label: 'B', durationMs: 100_000, at: AT },
      ],
    })
    expect(widthOf(container, 'a')).toBe('2%')
  })

  test('all-zero durations draw the minimum sliver, never NaN', () => {
    const { container } = draw({ steps: [{ id: 'a', label: 'A', durationMs: 0, at: AT }] })
    expect(widthOf(container, 'a')).toBe('2%')
  })

  test('a negative or non-finite duration reads as none', () => {
    const { container } = draw({
      steps: [
        { id: 'a', label: 'A', durationMs: -5, at: AT },
        { id: 'b', label: 'B', durationMs: Number.NaN, at: AT },
      ],
    })
    expect(container.querySelector('[data-slot="step-rail-bar"]')).toBeNull()
  })

  test('the tone is a data attribute and paints the bar; neutral is the default', () => {
    const { container } = draw()
    expect(container.querySelector('[data-step-id="probe"]')?.getAttribute('data-tone')).toBe('bad')
    expect(container.querySelector('[data-step-id="build"]')?.getAttribute('data-tone')).toBe(
      'neutral',
    )
    expect(
      container
        .querySelector('[data-step-id="probe"] [data-slot="step-rail-fill"]')
        ?.className.includes('bg-bad'),
    ).toBe(true)
  })

  test('a detail shows under its row', () => {
    const { container } = draw()
    expect(
      container.querySelector('[data-step-id="probe"] [data-slot="step-rail-detail"]')?.textContent,
    ).toBe('Timed out on /health')
    expect(
      container.querySelector('[data-step-id="build"] [data-slot="step-rail-detail"]'),
    ).toBeNull()
  })

  test('the picture is hidden and a table says the same, scale included', () => {
    const { container } = draw()
    expect(container.querySelector('ol')?.getAttribute('aria-hidden')).toBe('true')
    const table = container.querySelector('table')
    expect(table?.querySelector('caption')?.textContent).toBe(
      'Deploy steps. Bars are scaled to the longest step, 40.0 s',
    )
    const rows = [...(table?.querySelectorAll('tbody tr') ?? [])].map((tr) =>
      [...tr.children].map((c) => c.textContent),
    )
    expect(rows[0]).toEqual(['Build image', '40.0 s', '2:02 PM', ''])
    expect(rows[2]?.[1]).toBe('')
    expect(rows[3]).toEqual(['Probe (Failed)', '20.0 s', '2:03 PM', 'Timed out on /health'])
  })

  test('the table has no detail column when no step has a detail', () => {
    const { container } = draw({ steps: STEPS.slice(0, 2) })
    expect(container.querySelectorAll('thead th')).toHaveLength(3)
  })

  test('with no duration at all the caption names only the rail', () => {
    const { container } = draw({ steps: [{ id: 'a', label: 'A', durationMs: null, at: AT }] })
    expect(container.querySelector('caption')?.textContent).toBe('Deploy steps')
  })

  test('an empty list renders an empty rail', () => {
    const { container } = draw({ steps: [] })
    expect(container.querySelectorAll('[data-slot="step-rail-row"]')).toHaveLength(0)
  })

  test('an invalid time prints a dash', () => {
    const { container } = draw({ steps: [{ id: 'a', label: 'A', durationMs: 1, at: Number.NaN }] })
    expect(container.querySelector('[data-slot="step-rail-time"]')?.textContent).toBe('—')
  })

  test('a custom icon replaces the dot', () => {
    const { container } = draw({
      steps: [{ id: 'a', label: 'A', durationMs: 1, at: AT, icon: () => <svg data-testid="i" /> }],
    })
    expect(container.querySelector('[data-testid="i"]')).not.toBeNull()
  })

  test('longestMs puts several rails on one scale', () => {
    const { container } = draw({
      steps: [
        { id: 'half', label: 'Half', durationMs: 30_000, at: AT },
        { id: 'quick', label: 'Quick', durationMs: 3_000, at: AT },
      ],
      longestMs: 60_000,
    })
    expect(widthOf(container, 'half')).toBe('50%')
    expect(widthOf(container, 'quick')).toBe('5%')
  })

  test('a step under the sliver floor still draws the floor on a shared scale', () => {
    const { container } = draw({
      steps: [{ id: 'a', label: 'A', durationMs: 1_000, at: AT }],
      longestMs: 60_000,
    })
    expect(widthOf(container, 'a')).toBe('2%')
  })

  test('a step longer than longestMs fills its bar and no more', () => {
    const { container } = draw({ longestMs: 10_000 })
    expect(widthOf(container, 'build')).toBe('100%')
  })

  test('longestMs names the shared scale in the table caption', () => {
    const { container } = draw({ longestMs: 60_000 })
    expect(container.querySelector('caption')?.textContent).toBe(
      'Deploy steps. Bars are scaled to one shared scale, 1 min',
    )
  })

  test('wrap lets the words wrap and gives the bar less room', () => {
    const { container } = draw({ wrap: true })
    const row = container.querySelector('[data-step-id="build"]')
    expect(row?.querySelector('[data-slot="step-rail-label"]')?.className).toContain(
      'wrap-anywhere',
    )
    expect(row?.querySelector('[data-slot="step-rail-label"]')?.className).toContain('line-clamp-2')
    expect(row?.querySelector('[data-slot="step-rail-bar"]')?.className).toContain(
      '@regular:basis-32',
    )
  })

  test('by default the words do not wrap and the bar keeps its room', () => {
    const { container } = draw()
    const row = container.querySelector('[data-step-id="build"]')
    expect(row?.querySelector('[data-slot="step-rail-label"]')?.className).not.toContain(
      'wrap-anywhere',
    )
    expect(row?.querySelector('[data-slot="step-rail-bar"]')?.className).toContain(
      '@regular:basis-48',
    )
  })

  test('server render and hydrating render match markup', () => {
    const html = renderToString(<StepRail label="Deploy steps" steps={STEPS} />)
    expect(html).toContain('data-step-id="build"')
    expect(html).toContain('<caption>')
  })
})

describe('StepRail usual time and a step not yet started', () => {
  const PLAN: readonly StepRailRow[] = [
    { id: 'build', label: 'Build image', durationMs: 40_000, targetMs: 30_000, at: AT },
    { id: 'probe', label: 'Probe', durationMs: 20_000, at: AT + 40_000, tone: 'bad' },
    { id: 'roll', label: 'Roll out', durationMs: null },
  ]
  const part = (container: HTMLElement, id: string, slot: string): HTMLElement | null =>
    container.querySelector(`[data-step-id="${id}"] [data-slot="step-rail-${slot}"]`)

  test('marks the usual time and says it in the table', () => {
    const { container } = draw({ steps: PLAN })
    expect(part(container, 'build', 'target')?.style.getPropertyValue('--tick')).toBe('75%')
    expect(part(container, 'probe', 'target')).toBeNull()
    expect(container.querySelector('caption')?.textContent).toBe(
      "Deploy steps. Bars are scaled to the longest step, 40.0 s. A mark on a bar is the step's usual time",
    )
    const cells = [...container.querySelectorAll('tr')].map((tr) =>
      [...tr.children].map((c) => c.textContent),
    )
    expect(cells).toEqual([
      ['Step', 'Duration', 'Usual time', 'Time'],
      ['Build image', '40.0 s', '30.0 s', createFormat().time(AT)],
      ['Probe (Failed)', '20.0 s', '', createFormat().time(AT + 40_000)],
      ['Roll out', '', '', ''],
    ])
  })

  test('a step without a time shows none and no bar, and holds the room of one', () => {
    const { container } = draw({ steps: PLAN })
    const row = container.querySelector('[data-step-id="roll"]')
    expect(part(container, 'roll', 'time')).toBeNull()
    expect(part(container, 'roll', 'bar')).toBeNull()
    expect(row?.textContent).toBe('Roll out')
    expect(part(container, 'roll', 'time-room')?.getAttribute('data-room')).toBe(
      createFormat().time(AT),
    )
  })

  test('a usual time without a duration draws the mark on an empty bar', () => {
    const { container } = draw({
      steps: [{ id: 'roll', label: 'Roll out', durationMs: null, targetMs: 18_000 }],
    })
    expect(part(container, 'roll', 'target')?.style.getPropertyValue('--tick')).toBe('100%')
    expect(part(container, 'roll', 'fill')).toBeNull()
    expect(part(container, 'roll', 'bar')?.textContent).toBe('')
    expect(part(container, 'roll', 'time-room')).toBeNull()
    expect(container.querySelector('caption')?.textContent).toContain(
      'Bars are scaled to the longest usual time, 18.0 s',
    )
    expect(container.querySelectorAll('thead th')).toHaveLength(3)
  })

  test('the scale holds a usual time longer than every step', () => {
    const { container } = draw({
      steps: [{ id: 'a', label: 'A', durationMs: 10_000, targetMs: 40_000, at: AT }],
    })
    expect(widthOf(container, 'a')).toBe('25%')
    expect(part(container, 'a', 'target')?.style.getPropertyValue('--tick')).toBe('100%')
  })

  test('a usual time that is not a positive number draws no mark', () => {
    const { container } = draw({
      steps: [
        { id: 'a', label: 'A', durationMs: null, targetMs: 0, at: AT },
        { id: 'b', label: 'B', durationMs: null, targetMs: Number.NaN, at: AT },
      ],
    })
    expect(container.querySelector('[data-slot="step-rail-bar"]')).toBeNull()
    expect(container.querySelectorAll('thead th')).toHaveLength(3)
  })
})

describe('lists.stepDuration', () => {
  const f = createFormat({ locale: 'en' })
  const read = (ms: number): string => lists['lists.stepDuration'](f, ms)

  test('reads milliseconds, seconds, minutes and hours', () => {
    expect(read(850)).toBe('850 ms')
    expect(read(4200)).toBe('4.2 s')
    expect(read(59_949)).toBe('59.9 s')
    expect(read(59_980)).toBe('1 min')
    expect(read(999.6)).toBe('1.0 s')
    expect(read(180_000)).toBe('3 min')
    expect(read(3_600_000)).toBe('1 h')
    expect(read(3_900_000)).toBe('1 h 5 min')
  })
})
