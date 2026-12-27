/**
 * The reading look a monitoring table needs (docs/v3/issues/bench/bench-table-reading.json): a
 * stacked meter, a meter fraction, a duration with a trend, a number fraction, an age beside the
 * first value, a status lamp, a spark total and a header info mark. Cells go through `spec.render`
 * with a fixed env; sorting goes through a real table, by each column's value and never its text.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { createFormat } from '../../core/format'
import { DataTable } from '../parts/data-table'
import { modelOf, useDataTable } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { col, specOf } from './kinds'
import { shownText } from './kinds-spec'
import { footerValue } from '../parts/footer-model'
import type { KindColumn } from '../contract'
import { cellAttributes, durationText } from './kinds-cells'
import type { CellEnv } from './kinds-spec'

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

const HOUR = 3_600_000
const NOW = Date.parse('2026-11-22T12:00:00Z')

type Project = {
  id: string
  name: string
  open: number
  running: number
  paused: number
  ready: number
  cycleMs: number | null
  cycleBeforeMs: number | null
  production: 'incident' | 'regressed' | 'quiet'
  productionAt: string | null
  clean: number
  probes: number
  planDone: number
  planTotal: number
  shipped: number[]
}

const ROWS: Project[] = [
  {
    id: 'a',
    name: 'argo',
    open: 5,
    running: 2,
    paused: 1,
    ready: 2,
    cycleMs: 0.5 * HOUR,
    cycleBeforeMs: 4.2 * HOUR,
    production: 'quiet',
    productionAt: null,
    clean: 11,
    probes: 12,
    planDone: 9,
    planTotal: 10,
    shipped: [1, 0, 2],
  },
  {
    id: 'b',
    name: 'basalt',
    open: 12,
    running: 4,
    paused: 0,
    ready: 8,
    cycleMs: 9 * HOUR,
    cycleBeforeMs: 3 * HOUR,
    production: 'incident',
    productionAt: new Date(NOW - 3 * HOUR).toISOString(),
    clean: 12,
    probes: 12,
    planDone: 455,
    planTotal: 472,
    shipped: [4, 3, 5],
  },
  {
    id: 'c',
    name: 'cobalt',
    open: 0,
    running: 0,
    paused: 0,
    ready: 0,
    cycleMs: 2 * HOUR,
    cycleBeforeMs: 2.1 * HOUR,
    production: 'regressed',
    productionAt: new Date(NOW - 2 * 24 * HOUR).toISOString(),
    clean: 3,
    probes: 12,
    planDone: 1,
    planTotal: 4,
    shipped: [0, 0, 0],
  },
]

const ENV: CellEnv = {
  format: createFormat(),
  now: NOW,
  zone: 'UTC',
  box: { height: 24, phase: 'ready' },
}

const c = col<Project>()

const COLUMNS = {
  name: c.entity('name', { header: 'Project' }),
  now: c.meter('open', {
    header: 'Now',
    max: 12,
    parts: [
      { label: 'Running', tone: 'accent', value: (r) => r.running },
      { label: 'Paused', tone: 'warn', value: (r) => r.paused },
      { label: 'Ready', tone: 'neutral', value: (r) => r.ready },
    ],
  }),
  cycle: c.number('cycleMs', {
    header: 'Cycle',
    duration: 'ms',
    trend: { before: (r) => r.cycleBeforeMs, better: 'lower', against: 'the 7 days before' },
    info: 'Median filed to closed over 7 days, against the 7 before.',
  }),
  production: c.status('production', {
    header: 'Production',
    options: ['incident', 'regressed', 'quiet'],
    labels: { incident: 'Incident open', regressed: 'Regressed in 7 days', quiet: 'Quiet' },
    tone: (v) => (v === 'incident' ? 'bad' : v === 'regressed' ? 'warn' : 'neutral'),
    lamp: true,
    age: { at: (r) => r.productionAt, label: 'since' },
  }),
  hygiene: c.number('clean', {
    header: 'Hygiene',
    of: (r) => r.probes,
    warnBelow: 1,
    badBelow: 0.5,
  }),
  plan: c.meter('planDone', { header: 'Plan', max: (r) => r.planTotal, fraction: true }),
  shipped: c.spark('shipped', {
    header: 'Shipped 7 d',
    sentence: (r) => `Shipped per day: ${r.shipped.join(', ')}`,
    value: (r) => r.shipped.reduce((a, b) => a + b, 0),
    points: (r) => r.shipped,
  }),
}

function cell(column: KindColumn<Project>, row: Project): HTMLElement {
  const spec = specOf(column)
  function Cell(): ReactNode {
    return (
      <table>
        <tbody>
          <tr>
            <td {...cellAttributes(spec)}>{spec.render?.(row, ENV)}</td>
          </tr>
        </tbody>
      </table>
    )
  }
  return render(<Cell />).container.querySelector('td') as HTMLElement
}

const [ARGO, BASALT, COBALT] = ROWS as [Project, Project, Project]

describe('a stacked meter', () => {
  test('draws one part per non-zero count, names each for assistive tech, and the total beside it', () => {
    const td = cell(COLUMNS.now, ARGO)
    const track = within(td).getByRole('img')
    expect(track.getAttribute('aria-label')).toBe('Now: 5; Running 2, Paused 1, Ready 2')
    // no tooltip of its own: the parts are in the mark's name, and in words for the phone field
    expect(td.querySelector('[title]')).toBeNull()
    expect(td.querySelector('[data-slot="table-meter-parts"]')?.textContent).toBe(
      'Running 2, Paused 1, Ready 2',
    )
    const parts = [...td.querySelectorAll('[data-part]')]
    expect(parts.map((p) => p.getAttribute('data-tone'))).toEqual(['accent', 'warn', 'neutral'])
    expect((parts[0] as HTMLElement).style.getPropertyValue('--part')).toBe(`${(2 / 12) * 100}%`)
    expect(td.textContent).toBe('5Running 2, Paused 1, Ready 2')
  })

  test('a part of zero draws nothing', () => {
    const td = cell(COLUMNS.now, BASALT)
    expect([...td.querySelectorAll('[data-part]')].map((p) => p.getAttribute('data-part'))).toEqual(
      ['Running', 'Ready'],
    )
  })
})

describe('a meter fraction', () => {
  test('writes the value of its own whole', () => {
    const td = cell(COLUMNS.plan, BASALT)
    expect(td.textContent).toContain('455/472')
  })

  test('a per-row whole sorts by the share', () => {
    const spec = specOf(COLUMNS.plan)
    expect(spec.value(ARGO)).toBe(0.9)
    expect(spec.value(COBALT)).toBe(0.25)
  })
})

describe('durationText', () => {
  test('writes the one largest unit, a decimal below ten from an hour up', () => {
    const f = ENV.format
    expect(durationText(f, 45_000)).toBe('45 sec')
    expect(durationText(f, 30 * 60_000)).toBe('30 min')
    expect(durationText(f, 59 * 60_000 + 50_000)).toBe('1 hr')
    expect(durationText(f, 1.4 * HOUR)).toBe('1.4 hr')
    expect(durationText(f, 13 * HOUR)).toBe('13 hr')
    expect(durationText(f, 23.4 * HOUR)).toBe('23 hr')
    expect(durationText(f, 23.6 * HOUR)).toBe('1 day')
    expect(durationText(f, 2.1 * 24 * HOUR)).toBe('2.1 days')
    expect(durationText(f, 12 * 24 * HOUR)).toBe('12 days')
    expect(durationText(f, Number.NaN)).toBe('–')
  })
})

describe('a duration with a trend', () => {
  test('writes the one largest unit and an arrow toned by the rule, with the comparison in words', () => {
    const faster = cell(COLUMNS.cycle, ARGO)
    expect(faster.querySelector('[data-slot="table-figure"] > span')?.textContent).toBe('30 min')
    const arrow = faster.querySelector('[data-slot="table-trend"]')
    expect(arrow?.getAttribute('data-direction')).toBe('down')
    expect(arrow?.getAttribute('data-tone')).toBe('good')
    expect(faster.textContent).toContain('down from 4.2 hr the 7 days before')
    expect(faster.querySelector('[data-slot="table-figure"]')?.getAttribute('title')).toBe(
      '30 min, down from 4.2 hr the 7 days before',
    )

    const slower = cell(COLUMNS.cycle, BASALT)
    const up = slower.querySelector('[data-slot="table-trend"]')
    expect(up?.getAttribute('data-direction')).toBe('up')
    expect(up?.getAttribute('data-tone')).toBe('bad')
  })

  test('a change within a tenth is flat and neutral', () => {
    const td = cell(COLUMNS.cycle, COBALT)
    const arrow = td.querySelector('[data-slot="table-trend"]')
    expect(arrow?.getAttribute('data-direction')).toBe('flat')
    expect(arrow?.getAttribute('data-tone')).toBe('neutral')
    expect(td.textContent).toContain('unchanged from 2.1 hr')
  })

  test('an absent figure draws its dash in the figure place and keeps the trailing slots', () => {
    const td = cell(COLUMNS.cycle, { ...ARGO, cycleMs: null })
    const figure = td.querySelector('[data-slot="table-figure"]')
    expect(figure?.querySelector('[data-slot="table-absent"]')).not.toBeNull()
    expect(figure?.children).toHaveLength(2)
  })

  test('the header of a figure with slots ends where the figures end', () => {
    expect(specOf(COLUMNS.cycle).trail).toBe('trend')
    expect(specOf(COLUMNS.hygiene).trail).toBeUndefined()
    expect(specOf(c.number('clean', { of: (r) => r.probes, age: { at: () => null } })).trail).toBe(
      'age',
    )
  })

  test('without a value before, the arrow keeps its slot and says nothing', () => {
    const td = cell(COLUMNS.cycle, { ...ARGO, cycleBeforeMs: null })
    expect(td.querySelector('[data-slot="table-trend"]')).toBeNull()
    expect(td.textContent).toBe('30 min')
  })
})

describe('a number fraction', () => {
  test('writes 11/12, is heard as 11 of 12, and takes the warn ink under its threshold', () => {
    const td = cell(COLUMNS.hygiene, ARGO)
    const figure = td.querySelector('[data-slot="table-figure"]') as HTMLElement
    expect(figure.getAttribute('data-tone')).toBe('warn')
    expect(figure.querySelector('[aria-hidden="true"]')?.textContent).toBe('11/12')
    expect(figure.querySelector('.sr-only')?.textContent).toBe('11 of 12')
    expect(figure.querySelector('.text-warn')).not.toBeNull()
  })

  test('full is quiet, under the bad threshold is bad', () => {
    expect(
      cell(COLUMNS.hygiene, BASALT)
        .querySelector('[data-slot="table-figure"]')
        ?.hasAttribute('data-tone'),
    ).toBe(false)
    cleanup()
    expect(
      cell(COLUMNS.hygiene, COBALT)
        .querySelector('[data-slot="table-figure"]')
        ?.getAttribute('data-tone'),
    ).toBe('bad')
  })

  test('sorts by the share and refuses a footer', () => {
    expect(specOf(COLUMNS.hygiene).value(COBALT)).toBe(0.25)
    expect(() => c.number('clean', { of: (r) => r.probes, footer: 'sum' })).toThrow(
      /takes no "footer"/,
    )
    expect(() => c.number('clean', { warnBelow: 1 })).toThrow(/needs "of"/)
  })
})

describe('a status lamp with an age', () => {
  test('draws the toned dot alone, its word for assistive tech and on hover, and the age after it', () => {
    const td = cell(COLUMNS.production, BASALT)
    const lamp = td.querySelector('[data-slot="table-lamp"]') as HTMLElement
    expect(lamp.getAttribute('data-tone')).toBe('bad')
    expect(lamp.getAttribute('title')).toBe('Incident open')
    expect(lamp.querySelector('.sr-only')?.textContent).toBe('Incident open')
    const age = td.querySelector('[data-slot="table-age"]') as HTMLElement
    expect(age.querySelector('[aria-hidden="true"]')?.textContent).toBe('3 hr')
    expect(age.querySelector('.sr-only')?.textContent).toBe(', since 3 hours ago')
  })

  test('a row with no age keeps the slot, so the next ages line up', () => {
    const td = cell(COLUMNS.production, ARGO)
    expect(td.querySelector('[data-slot="table-age"]')).toBeNull()
    expect(td.querySelectorAll('[data-slot="table-lamp"] > span')).toHaveLength(3)
  })
})

describe('a spark total', () => {
  test('draws the line and its total, and sorts by the total', () => {
    const td = cell(COLUMNS.shipped, BASALT)
    expect(td.querySelector('[data-slot="spark-line"]')).not.toBeNull()
    expect(td.querySelector('[data-slot="table-spark-total"]')?.textContent).toContain('12')
    const spec = specOf(COLUMNS.shipped)
    expect(spec.sort).toEqual({ fn: 'basic' })
    expect(spec.value(BASALT)).toBe(12)
  })
})

describe('the small marks as cell data', () => {
  const marks = col<Project>()

  test('a target and a row tone draw a bullet bar named with both numbers', () => {
    const td = cell(
      marks.meter('planDone', {
        header: 'Plan',
        max: 500,
        target: () => 480,
        tone: (v) => (v < 480 ? 'warn' : 'good'),
      }),
      BASALT,
    )
    const meter = within(td).getByRole('meter')
    expect(meter.getAttribute('aria-label')).toBe('Plan: 455 against a target of 480')
    expect(meter.className).toContain('bg-warn')
    expect(td.querySelector('[data-meter-target]')).not.toBeNull()
  })

  test('segments draw a state each under their count, and a part takes its tone per row', () => {
    const status = cell(
      marks.meter('open', {
        header: 'Goals',
        segments: (r) => [
          { label: 'Running', tone: r.running > 0 ? 'good' : 'bad' },
          { label: 'Ready', tone: 'good' },
        ],
        verdict: () => 'On track',
        caption: () => '2/2 met',
      }),
      ARGO,
    )
    expect(status.querySelectorAll('[data-segment]')).toHaveLength(2)
    expect(status.textContent).toBe('On track2/2 met')
    cleanup()
    const stacked = cell(
      marks.meter('open', {
        parts: [
          {
            label: 'Running',
            tone: (r) => (r.running > 1 ? 'bad' : 'good'),
            value: (r) => r.running,
          },
        ],
      }),
      ARGO,
    )
    expect(stacked.querySelector('[data-part]')?.getAttribute('data-tone')).toBe('bad')
  })

  test('a spark with no points keeps its total, and a strip of states needs a numeric max', () => {
    const empty = cell(
      marks.spark('trend', {
        sentence: () => 'No runs yet',
        points: () => [],
        value: () => 0,
      }),
      ARGO,
    )
    expect(empty.querySelector('[data-slot="table-spark-reading"]')?.textContent).toBe('0')
    expect(() => marks.meter('open', { segments: () => [], filter: 'range' })).toThrow(/max/)
  })

  test('every meter of a column keeps one readout width, whatever its value reads', () => {
    const room = (column: Parameters<typeof cell>[0], row: Parameters<typeof cell>[1]): string => {
      const width = within(cell(column, row)).getByRole('meter').style.getPropertyValue('--readout')
      cleanup()
      return width
    }
    const plain = marks.meter('open', { max: 100, format: (v) => `${v} %` })
    expect(room(plain, { ...ARGO, open: 4 })).toBe('6ch')
    expect(room(plain, { ...ARGO, open: 90 })).toBe('6ch')
    // a value past the scale does not move its row's track, and rows with their own `max` keep 3rem
    expect(room(plain, { ...ARGO, open: 12000 })).toBe('6ch')
    const own = marks.meter('open', { max: () => 9 })
    expect(room(own, ARGO)).toContain('max(3rem,')
    // progress and target columns keep at least 3rem
    expect(room(marks.progress('open'), ARGO)).toContain('max(3rem,')
    const untargeted = marks.meter('planDone', { max: 500, target: () => undefined })
    expect(room(untargeted, BASALT)).toContain('max(3rem,')
  })

  test('a walked tracker writes the focused run in the figure beside it', () => {
    const td = cell(
      marks.spark('shipped', {
        header: 'Runs',
        form: 'capsules',
        points: (r) =>
          r.shipped.map((v, i) => ({ value: v, label: `#${i + 1}`, text: `${v} shipped` })),
        value: (r) => r.shipped.length,
        sentence: () => 'Runs, oldest first',
      }),
      BASALT,
    )
    const slot = (name: string): string | undefined =>
      td.querySelector(`[data-slot="table-spark-${name}"]`)?.textContent ?? undefined
    const reading = (): string => slot('step') ?? slot('reading') ?? ''
    const total = reading()
    const strip = td.querySelector('[data-slot="mini-bars"]') as HTMLElement
    expect(strip.getAttribute('tabindex')).toBe('0')
    act(() => void fireEvent.keyDown(strip, { key: 'Home' }))
    expect(reading()).toBe(`${BASALT.shipped[0]} shipped · #1`)
    // the figure the step replaces is held for a phone card, which keeps it and floats the step
    expect(slot('held')).toBe(total)
    act(() => void fireEvent.keyDown(strip, { key: 'ArrowRight' }))
    expect(reading()).toBe(`${BASALT.shipped[1]} shipped · #2`)
    act(() => void fireEvent.blur(strip))
    expect(reading()).toBe(total)
    expect(slot('held')).toBeUndefined()
  })

  test('a reading held on a walked tracker follows the row data', () => {
    const column = marks.spark('shipped', {
      form: 'capsules',
      points: (r) => r.shipped.map((v) => ({ value: v, text: `${v} shipped`, label: 'run' })),
      sentence: () => 'Runs, oldest first',
    })
    const spec = specOf(column)
    function Cell(props: { row: Project }): ReactNode {
      return <>{spec.render?.(props.row, ENV)}</>
    }
    const view = render(<Cell row={BASALT} />)
    const strip = view.container.querySelector('[data-slot="mini-bars"]') as HTMLElement
    act(() => void fireEvent.keyDown(strip, { key: 'Home' }))
    view.rerender(<Cell row={{ ...BASALT, shipped: [99, ...BASALT.shipped.slice(1)] }} />)
    expect(view.container.querySelector('[data-slot="table-spark-reading"]')?.textContent).toBe(
      '99 shipped · run',
    )
  })

  test('a line cell takes a comparison, and a delta sits beside it', () => {
    const td = cell(
      marks.spark('shipped', {
        points: (r) => r.shipped,
        compare: (r) => r.shipped.map((v) => v + 1),
        delta: () => ({ value: '+5%', polarity: 'up-good' }),
        sentence: () => 'Shipped against the week before, up 5%',
      }),
      BASALT,
    )
    expect(td.querySelector('[data-slot="spark-compare"]')).not.toBeNull()
    expect(td.querySelector('[data-slot="table-spark-total"]')?.textContent).toContain('+5%')
  })

  test('the name of a segment meter says its verdict, which is drawn hidden', () => {
    const named = (verdict?: (r: Project) => string | undefined): string | null | undefined => {
      const td = cell(
        marks.meter('open', {
          header: 'Goals',
          segments: () => [{ label: 'Running', tone: 'good' }],
          caption: () => '1/1 met',
          ...(verdict !== undefined && { verdict }),
        }),
        ARGO,
      )
      const name = td
        .querySelector('[data-name="meter"][data-form="segments"]')
        ?.getAttribute('aria-label')
      cleanup()
      return name
    }
    expect(named(() => 'On track')).toBe('Goals: On track, 1/1 met')
    expect(named(() => undefined)).toBe('Goals: 1/1 met')
    expect(named()).toBe('Goals: 1/1 met')
  })

  test('two meter forms, and a line option on a strip, throw naming the column', () => {
    expect(() =>
      marks.meter('open', { parts: [], segments: () => [] } as unknown as { parts: [] }),
    ).toThrow(`c.meter('open') has "parts" and "segments"`)
    expect(() =>
      marks.spark('x', {
        form: 'ticks',
        points: () => [],
        sentence: () => '',
        compare: () => [],
      } as never),
    ).toThrow(`c.spark('x') has "compare"`)
  })
})

const walked = col<Project>()
const WALKED = [
  walked.entity('name', { header: 'Project' }),
  walked.spark('shipped', {
    header: 'Runs',
    form: 'ticks',
    points: (r) => r.shipped,
    sentence: () => 'Runs',
  }),
]

function Walked({ variant }: { variant: 'reading' | 'grid' }): ReactElement {
  const t = useDataTable<Project>({
    id: 'walked',
    label: 'Projects',
    columns: WALKED,
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    variant,
    onRowActivate: () => undefined,
  })
  return <DataTable table={t} />
}

const strips = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('tbody [data-slot="mini-bars"]'),
]
const stripStops = (): (string | null)[] => strips().map((s) => s.getAttribute('tabindex'))

describe('a walked strip in a table', () => {
  test('in the reading look only the strip of the roving row is a Tab stop', () => {
    render(<Walked variant="reading" />)
    expect(stripStops()).toEqual(['0', '-1', '-1'])
    const first = strips()[0]!.closest('tr') as HTMLElement
    act(() => first.focus())
    act(() => void fireEvent.keyDown(first, { key: 'ArrowDown' }))
    expect(stripStops()).toEqual(['-1', '0', '-1'])
  })

  test('in the grid look no strip is a Tab stop, and Enter and F2 go from the cell into it', () => {
    render(<Walked variant="grid" />)
    expect(stripStops()).toEqual(['-1', '-1', '-1'])
    const strip = strips()[0]!
    const td = strip.closest('td') as HTMLElement
    for (const key of ['Enter', 'F2']) {
      act(() => td.focus())
      expect(document.activeElement).toBe(td)
      act(() => void fireEvent.keyDown(td, { key }))
      expect(document.activeElement).toBe(strip)
    }
  })
})

describe('header info', () => {
  test('every kind carries it, an own cell too', () => {
    const plain = specOf(c.cell('note', { value: () => 0, text: String, render: () => null }))
    const helped = specOf(
      c.cell('note', {
        info: 'What the note says',
        value: () => 0,
        text: String,
        render: () => null,
      }),
    )
    expect(helped.info).toBe('What the note says')
    expect(plain.info).toBeUndefined()
    expect(specOf(c.number('cycleMs', { info: 'Median cycle' })).info).toBe('Median cycle')
  })
})

describe('status definitions', () => {
  type Run = { id: string; verdict: 'pass' | 'warn' | 'fail' }
  const v = col<Run>()
  const LABELS = { pass: 'Passed', warn: 'Warned', fail: 'Failed' } as const
  const DEFINITIONS = {
    pass: 'Every check ran and held.',
    warn: 'A check held with a caveat.',
    fail: 'At least one check did not hold.',
  } as const
  const verdict = (extra: { info?: string; labels?: boolean; definitions?: boolean } = {}) =>
    v.status('verdict', {
      header: 'Verdict',
      options: ['pass', 'warn', 'fail'],
      ...(extra.labels !== false && { labels: LABELS }),
      ...(extra.definitions !== false && { definitions: DEFINITIONS }),
      ...(extra.info !== undefined && { info: extra.info }),
    })

  function Runs({ column }: { column: ReturnType<typeof verdict> }): ReactElement {
    const t = useDataTable<Run>({
      id: 'runs',
      label: 'Runs',
      columns: [column],
      data: [{ id: 'a', verdict: 'pass' }],
      getRowId: (r) => r.id,
      mode: { kind: 'client' },
    })
    return <DataTable table={t} />
  }
  const head = (): HTMLElement => screen.getByRole('columnheader', { name: 'Verdict' })
  const paragraphs = (): string[] =>
    [...head().querySelectorAll('[data-slot="info-paragraph"]')].map((p) => p.textContent ?? '')

  test('definitions alone give the header its info mark', () => {
    const column = verdict()
    expect(specOf(column).info).toBeUndefined()
    expect(specOf(column).definitions).toEqual(DEFINITIONS)
    render(<Runs column={column} />)
    expect(head().querySelectorAll('[data-slot="info-hint"]')).toHaveLength(1)
  })

  test('the hint lists the column info, then one line per option in option order', () => {
    render(<Runs column={verdict({ info: 'How a run ended.' })} />)
    expect(paragraphs()).toEqual([
      'How a run ended.',
      'Passed: Every check ran and held.',
      'Warned: A check held with a caveat.',
      'Failed: At least one check did not hold.',
    ])
  })

  test('without info the hint holds only the value lines', () => {
    render(<Runs column={verdict()} />)
    expect(paragraphs()).toHaveLength(3)
    expect(paragraphs()[0]).toBe('Passed: Every check ran and held.')
  })

  test('an option without a label shows its stored value', () => {
    render(<Runs column={verdict({ labels: false })} />)
    expect(paragraphs()[0]).toBe('pass: Every check ran and held.')
  })

  test('a column with info and no definitions draws the string as before', () => {
    render(<Runs column={verdict({ info: 'How a run ended.', definitions: false })} />)
    expect(head().querySelector('[data-info-panel]')?.textContent).toContain('How a run ended.')
    expect(head().querySelector('[data-slot="info-paragraph"]')).toBeNull()
  })

  test('the mark takes the same header room with definitions as with info', () => {
    const withDefinitions = specOf(verdict()).width
    const withInfo = specOf(verdict({ info: 'x', definitions: false })).width
    expect(withDefinitions).toEqual(withInfo)
  })

  test('definitions is a status option only', () => {
    expect(() => c.number('open', { definitions: {} } as never)).toThrow(
      /unknown option "definitions"/,
    )
  })
})

type Spaced = { id: string; name: string; space: string }
const SPACED: Spaced[] = [
  { id: 'a', name: 'argo', space: 'Apps' },
  { id: 'b', name: 'basalt', space: 'Tooling' },
]
const s = col<Spaced>()
let spaced: TableModel<Spaced> | undefined

function Folded({ fold }: { fold: boolean }): ReactElement {
  const t = useDataTable<Spaced>({
    id: 'folded',
    label: 'Projects',
    columns: [s.entity('name', { header: 'Project' }), s.text('space', { header: 'Space' })],
    data: SPACED,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    group: { by: 'space', fold },
  })
  const built = modelOf(t)
  useEffect(() => {
    spaced = built
  })
  return <DataTable table={t} />
}

const spaceHead = (): HTMLElement | null => screen.queryByRole('columnheader', { name: 'Space' })

describe('a folded grouping', () => {
  test('draws its column in the group rows only, and shows it again when the rows are flat', () => {
    render(<Folded fold />)
    expect(spaceHead()).toBeNull()
    // every part, the columns menu too, reads the folded column as hidden
    expect(spaced?.state.display.visibility['space']).toBe(false)
    expect(document.querySelectorAll('tbody tr[data-group]')).toHaveLength(2)
    act(() => spaced?.setGroupBy(null))
    expect(spaceHead()).not.toBeNull()
  })

  test('without fold the column stays in every row', () => {
    render(<Folded fold={false} />)
    expect(spaceHead()).not.toBeNull()
  })

  test("a reader's choice in the columns menu wins", () => {
    render(<Folded fold />)
    act(() => spaced?.state.setDisplay({ visibility: { space: true } }))
    expect(spaceHead()).not.toBeNull()
    expect(spaced?.state.display.visibility['space']).toBe(true)
  })

  test("writing back the visibility it read does not store the fold's hide", () => {
    render(<Folded fold />)
    const read = spaced?.state.display.visibility ?? {}
    act(() => spaced?.state.setDisplay({ visibility: { ...read, other: false } }))
    act(() => spaced?.setGroupBy(null))
    expect(spaceHead()).not.toBeNull()
    expect(spaced?.state.display.visibility).toEqual({ other: false })
  })
})

let latest: TableModel<Project> | undefined

function Subject(): ReactElement {
  const t = useDataTable<Project>({
    id: 'reading',
    label: 'Projects',
    columns: Object.values(COLUMNS),
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
    now: NOW,
  })
  const built = modelOf(t)
  useEffect(() => {
    latest = built
  })
  return <DataTable table={t} />
}

const order = (): string[] =>
  [...document.querySelectorAll('tbody tr[data-row-id], tbody tr')]
    .map((tr) => tr.querySelector('td[data-col="name"]')?.textContent ?? '')
    .filter((name) => name !== '')

describe('in a table', () => {
  test('a header with info carries one mark that names the column', () => {
    render(<Subject />)
    const cycle = screen.getByRole('columnheader', { name: 'Cycle' })
    const marks = cycle.querySelectorAll('[data-slot="info-hint"]')
    expect(marks).toHaveLength(1)
    expect(marks[0]?.getAttribute('aria-label')).toContain('Cycle')
    expect(
      screen.getByRole('columnheader', { name: 'Plan' }).querySelector('[data-slot="info-hint"]'),
    ).toBeNull()
  })

  const SORTS: [string, boolean, string[]][] = [
    ['open', false, ['cobalt', 'argo', 'basalt']],
    ['cycleMs', false, ['argo', 'cobalt', 'basalt']],
    ['production', false, ['basalt', 'cobalt', 'argo']],
    ['clean', false, ['cobalt', 'argo', 'basalt']],
    ['planDone', true, ['basalt', 'argo', 'cobalt']],
    ['shipped', true, ['basalt', 'argo', 'cobalt']],
  ]
  for (const [id, desc, expected] of SORTS) {
    test(`sorts ${id} by its value, ${desc ? 'descending' : 'ascending'}`, () => {
      render(<Subject />)
      act(() => latest?.state.setRequest({ sort: [{ id, desc }] }))
      expect(order()).toEqual(expected)
    })
  }
})

describe('what a cell says beyond its figure', () => {
  const change = () => ({ value: '+12%', polarity: 'up-good' }) as const

  test('a delta is a toned change under the figure, and the unit stays on the figure line', () => {
    const td = cell(c.number('open', { unit: 'min', delta: change, sub: () => 'this week' }), ARGO)
    expect(td.querySelector('[data-figure-unit]')?.getAttribute('data-figure-unit')).toBe(' min')
    expect(td.querySelector('[data-figure-unit]')?.textContent).toBe('5')
    expect(td.querySelector('[data-slot="delta-badge"]')?.getAttribute('data-tone')).toBe('good')
    expect(td.querySelector('[data-slot="table-cell-stack-sub"]')?.textContent).toBe('this week')
  })

  test('a money figure is compact on request, and a percent unit takes no space', () => {
    const money = cell(c.money('cycleMs', { currency: 'USD', compact: true }), {
      ...ARGO,
      cycleMs: 12_400,
    })
    expect(money.textContent).toBe('12.4K')
    const share = cell(c.number('open', { unit: '%' }), ARGO)
    expect(share.querySelector('[data-figure-unit]')?.getAttribute('data-figure-unit')).toBe('%')
  })

  test('an entity draws a tag beside the name and two lines when stacked', () => {
    const td = cell(
      c.entity('name', {
        stacked: true,
        sub: () => 'main',
        tag: () => ({ label: 'Paused', tone: 'warn' }),
      }),
      ARGO,
    )
    expect(td.querySelector('[data-slot="table-entity"]')?.hasAttribute('data-stacked')).toBe(true)
    expect(td.querySelector('[data-slot="table-tag"]')?.textContent).toBe('Paused')
    expect(td.querySelector('[data-slot="table-entity-lines"]')?.textContent).toBe('argoPausedmain')
  })

  test('a status holds a second value, a progress its digits, a countdown its own word', () => {
    const status = cell(c.status('production', { options: ['quiet'], sub: () => '3m 49s' }), ARGO)
    expect(status.querySelector('[data-slot="table-cell-stack-sub"]')?.textContent).toBe('3m 49s')
    const progress = cell(c.progress('open', { digits: 1 }), { ...ARGO, open: 0.958 })
    expect(progress.textContent).toContain('95.8%')
    const spent = cell(c.countdown('name', { label: (days) => (days < 0 ? 'Spent' : undefined) }), {
      ...ARGO,
      name: '2026-11-10',
    })
    expect(spent.textContent).toBe('Spent')
  })

  test("a countdown counts its own words in the table's zone", () => {
    const spec = specOf(c.countdown('name', { label: (days) => `d${days}` }))
    const late = { ...ARGO, name: '2026-11-23' }
    expect(shownText(spec, late, ENV.format, NOW, 'UTC')).toBe('d1')
    expect(shownText(spec, late, ENV.format, NOW, 'Pacific/Auckland')).toBe('d0')
  })

  test('an own absent rule holds for the engine, the tint and a group heading drops row facts', () => {
    const spec = specOf(
      c.cell('shipped', {
        value: () => [] as readonly number[],
        text: () => 'free',
        render: () => 'free',
        absent: () => false,
        tint: (v) => (v.length === 0 ? 'warn' : undefined),
      }),
    )
    expect(spec.absent?.([])).toBe(false)
    expect(spec.tint?.(ARGO)).toBe('warn')
    const status = specOf(c.status('production', { options: ['quiet'], sub: () => '3m 49s' }))
    const heading = render(<>{status.heading?.(ARGO, ENV)}</>).container
    expect(heading.textContent).toBe('quiet')
  })

  test('a count and a gallery title follow the column, never one row', () => {
    const empty = specOf(
      c.cell('shipped', {
        value: () => [] as readonly number[],
        text: () => 'free',
        render: () => 'free',
        absent: () => false,
      }),
    )
    expect(footerValue(empty, { kind: 'client', rows: ROWS }, 'count')).toEqual({
      kind: 'number',
      value: ROWS.length,
    })
    const due = specOf(c.countdown('name', { label: () => 'Spent' }))
    expect(due.headingText?.({ ...ARGO, name: '2026-11-10' }, ENV.format)).toBe('Nov 10, 2026')
  })

  test('a select writes its labels and sizes to the longest one', () => {
    const column = c.select('name', {
      label: (r) => `Owner of ${r.name}`,
      options: ['argo', 'basalt'],
      labels: { argo: 'Argo', basalt: 'Basalt, the long one' },
      commit: () => undefined,
    })
    const spec = specOf(column)
    expect(shownText(spec, BASALT, ENV.format, NOW)).toBe('Basalt, the long one')
    expect(spec.width).toEqual({ ch: 25, flex: false })
  })

  test('an own cell keeps an empty list as a value under its own absent rule', () => {
    const none = (absent?: () => boolean) =>
      cell(
        c.cell('shipped', {
          value: () => [] as readonly number[],
          text: (v) => `${v.length}`,
          render: () => 'free',
          ...(absent !== undefined && { absent }),
        }),
        ARGO,
      )
    expect(none().textContent).toBe('–')
    expect(none(() => false).textContent).toBe('free')
  })

  test('a run column that neither sorts nor filters takes no room for a state mark', () => {
    const [day] = c.run('day', [1], {
      key: String,
      header: () => ({ label: '12', sub: 'Mon' }),
      column: (id) =>
        c.cell(id, {
          value: (r) => r.open,
          text: String,
          render: String,
          sort: false,
          width: 3,
        }),
    })
    expect(specOf(day as KindColumn<Project>).width).toEqual({ ch: 3, flex: false })
  })
})
