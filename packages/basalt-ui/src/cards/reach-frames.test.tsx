/**
 * The frame findings of the reach reference pages (`reach-fix-frames`): the strip keeps its figure and
 * takes a chart, a pane reads its focus in a readout and names itself in an error, every frame reads
 * `empty` by one rule, a footer line keeps the page's words, StatCard sizes and names itself, and
 * ChartCard sets its figure beside the chart and can be a link.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import type { ReactElement } from 'react'
import { ChartCard } from '../charts/parts/chart-card'
import type { FramePane } from '../core/phase'
import { DataPanel } from './data-panel'
import { RowList } from './row-list'
import { StatCard } from './stat-card'

afterEach(cleanup)

const settled = (data: unknown) => ({ isPending: false, isError: false, error: null, data })
const failed = { isPending: false, isError: true, error: new Error('down'), data: undefined }
const list = (): ReactElement => (
  <ul>
    <li>one</li>
  </ul>
)
const q = (sel: string): HTMLElement | null => document.querySelector<HTMLElement>(sel)

describe('the strip', () => {
  test('a declared delta has its own slot in every phase, so loading and ready hold one height', () => {
    const strip = [
      {
        label: 'Success rate',
        value: '98.2%',
        delta: { value: '+3.1 pts', polarity: 'up-good' as const },
      },
      { label: 'Runs', value: 412 },
    ] as const
    const { rerender } = render(
      <DataPanel title="Runs" phase="loading" strip={strip} bodySize={{ rows: 3 }} body={list} />,
    )
    expect(document.querySelectorAll('[data-slot="card-strip-delta"]')).toHaveLength(2)
    expect(q('[data-slot="card-strip-delta"] [data-slot="delta-badge"]')).toBeNull()
    rerender(<DataPanel title="Runs" strip={strip} bodySize={{ rows: 3 }} body={list} />)
    expect(document.querySelectorAll('[data-slot="card-strip-delta"]')).toHaveLength(2)
    expect(q('[data-slot="card-strip-delta"] [data-slot="delta-badge"]')?.textContent).toContain(
      '+3.1 pts',
    )
  })

  test('a stat chart is called only while the frame shows its data, in a 24 px box held in every phase', () => {
    const chart = mock((_box: { height: number | 'fill'; phase: string }) => (
      <svg data-testid="bar" />
    ))
    const strip = [
      { label: 'Outcomes', value: 412, chart },
      { label: 'Failing', value: 3 },
    ] as const
    const { rerender } = render(
      <DataPanel title="Runs" phase="loading" strip={strip} bodySize={{ rows: 3 }} body={list} />,
    )
    expect(chart).not.toHaveBeenCalled()
    expect(document.querySelectorAll('[data-slot="card-strip-chart"]')).toHaveLength(2)
    rerender(<DataPanel title="Runs" strip={strip} bodySize={{ rows: 3 }} body={list} />)
    expect(chart.mock.calls[0]?.[0]).toEqual({ height: 24, phase: 'ready' })
    expect(q('[data-slot="card-strip-chart"]')?.style.height).toBe('24px')
  })
})

describe('the pane', () => {
  const pane = (readout: string): FramePane => ({
    title: 'Budget index',
    subtitle: 'Worst first',
    readout,
    chart: () => <svg />,
  })

  test('the focus reading sits in a readout line, never in the subtitle', () => {
    render(
      <DataPanel
        title="SLOs"
        pane={pane('Ledger write -82%')}
        bodySize={{ rows: 3 }}
        body={list}
      />,
    )
    const readout = q('[data-slot="data-panel-pane"] [data-slot="chart-readout"]')
    expect(readout?.textContent).toBe('Ledger write -82%')
    expect(q('[data-slot="data-panel-pane"]')?.textContent).toContain('Worst first')
  })

  test('a failed pane names itself, and the readout holds empty', () => {
    render(
      <DataPanel title="SLOs" phase={failed} pane={pane('x')} bodySize={{ rows: 3 }} body={list} />,
    )
    expect(q('[data-slot="data-panel-pane"]')?.textContent).toContain(
      'Could not load “Budget index”.',
    )
    expect(q('[data-slot="data-panel-pane"] [data-slot="chart-readout"]')?.textContent).toBe('')
  })

  test("in the panel's empty phase the pane holds its box and says no cause of its own", () => {
    render(
      <DataPanel
        title="SLOs"
        phase={settled([])}
        empty={{ cause: 'No SLOs are defined yet.' }}
        pane={pane('')}
        bodySize={{ rows: 3 }}
        body={list}
      />,
    )
    const text = document.body.textContent ?? ''
    expect(text.split('No SLOs are defined yet.')).toHaveLength(2)
    expect(q('[data-slot="data-panel-pane"] [data-phase="empty"]')).not.toBeNull()
  })
})

describe('one empty rule', () => {
  test('DataPanel and StatCard take an unconditional empty with a query: loaded rows are not empty', () => {
    render(
      <>
        <DataPanel
          title="Open"
          phase={settled([1])}
          empty={{ cause: 'Nothing open' }}
          bodySize={{ rows: 3 }}
          body={list}
        />
        <StatCard
          title="Shipped"
          value={3}
          phase={settled([1])}
          empty={{ cause: 'Nothing shipped' }}
        />
      </>,
    )
    expect(document.body.textContent).not.toContain('Nothing open')
    expect(document.body.textContent).not.toContain('Nothing shipped')
  })

  test('a filtered empty holds over loaded rows', () => {
    render(
      <DataPanel
        title="Open"
        phase={settled([1])}
        empty={{ cause: 'No row matches', filtered: { reset: () => undefined } }}
        bodySize={{ rows: 3 }}
        body={() => <p>rows</p>}
      />,
    )
    expect(document.body.textContent).toContain('No row matches')
  })
})

describe('a list measures its empty by its own items', () => {
  test('rows derived to none draw the default empty arm, whatever the query returned', () => {
    render(<RowList title="Open" phase={settled([1, 2])} items={[]} />)
    expect(q('[data-slot="card-phase"]')?.getAttribute('data-phase')).toBe('empty')
  })
})

describe('the footer line', () => {
  test("an empty or failed panel keeps the page's words", () => {
    render(
      <DataPanel
        title="Runs"
        phase="ready"
        empty={{ cause: 'No runs' }}
        bodySize={{ rows: 3 }}
        body={list}
        footer={{ line: 'Bar height is run duration' }}
      />,
    )
    expect(q('[data-slot="footer-line"]')?.textContent).toContain('Bar height is run duration')
  })
})

describe('StatCard', () => {
  test('a failed card names itself', () => {
    render(<StatCard title="Success rate" value={null} phase={failed} />)
    expect(document.body.textContent).toContain('Could not load “Success rate”.')
  })

  test('the line arm wraps a failed or empty card: its words are never truncated', () => {
    render(<StatCard title="Profiles" value={null} phase={failed} />)
    expect(q('[role="alert"]')?.innerHTML).not.toContain('truncate')
    cleanup()
    const cause = 'No runs have been recorded for this window yet, so there is nothing to count'
    render(<StatCard title="Runs" value={null} empty={{ cause }} />)
    const line = [...document.querySelectorAll('p')].find((p) => p.textContent === cause)
    expect(line?.className).not.toContain('truncate')
  })

  test('a number written as text keeps the display size; a word or a long figure steps down', () => {
    render(<StatCard title="Rate" value="98.2%" />)
    expect(q('[data-slot="stat-figure"] > span')?.className).not.toContain('@max-regular:text-lg')
    cleanup()
    render(<StatCard title="Rate" value="1,234,567.89" unit="EUR" />)
    expect(q('[data-slot="stat-figure"] > span')?.className).toContain('@max-regular:text-lg')
    cleanup()
    render(<StatCard title="Flakiest" value="Gate flake" />)
    expect(q('[data-slot="stat-figure"] > span')?.className).toContain('@max-regular:text-lg')
  })

  test('a legend sits in the footer in every phase', () => {
    const legend = [
      { key: 'failed', label: 'Failed', color: { light: 'x', dark: 'y' }, value: 4 },
      { key: 'timeout', label: 'Timed out', color: { light: 'x', dark: 'y' }, value: 2 },
    ]
    render(<StatCard title="Failed runs" value={6} phase="loading" legend={legend} />)
    expect(q('[data-slot="stat-footer"] [data-slot="data-panel-legend"]')?.textContent).toContain(
      'Timed out',
    )
  })
})

describe('ChartCard', () => {
  test('side puts the figure in a column of its own beside the box', () => {
    render(
      <ChartCard
        title="Grid price"
        layout="side"
        figure={{ value: 0.31, unit: '€/kWh' }}
        chart={() => <svg />}
      />,
    )
    const side = q('[data-slot="chart-side"]')
    expect(side?.children[0]?.getAttribute('data-slot')).toBe('chart-side-figure')
    expect(side?.children[0]?.querySelector('[data-slot="chart-figure"]')).not.toBeNull()
    expect(side?.children[1]?.getAttribute('data-slot')).toBe('chart-box')
  })

  test('stack draws no side wrapper', () => {
    render(<ChartCard title="Grid price" figure={{ value: 0.31 }} chart={() => <svg />} />)
    expect(q('[data-slot="chart-side"]')).toBeNull()
  })

  test('href is one stretched link named by the title, under the plot', () => {
    render(
      <ChartCard
        title="Grid price"
        href="https://example.com/energy/price"
        chart={() => <svg />}
      />,
    )
    const link = q('[data-slot="chart-target"]')
    expect(link?.getAttribute('href')).toBe('https://example.com/energy/price')
    expect(link?.getAttribute('aria-label')).toBe('Grid price')
    expect(q('[data-slot="chart-box"]')?.className).toContain('z-2')
  })
})
