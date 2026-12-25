import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { ReactElement } from 'react'
import type { HeadControls } from '../core/phase'
import { DataPanel } from './data-panel'
import type { StatCellProps } from './contract'
import { StatCell } from './stat-cell'
import { StatGroup } from './stat-group'
import { resetCardWarnings } from './stat-group-shared'

// A slot over the cap does not compile in a page; the dev warning still holds one a cast lets through.
const slot = (count: number): HeadControls =>
  ({ kind: 'controls-slot', count, render: () => null }) as unknown as HeadControls

const row = (label: string): { label: string; value: number } => ({ label, value: 1 })

const panel = (children: ReactElement | null = null, controls?: HeadControls): ReactElement => (
  <DataPanel
    title="Open"
    bodySize={{ rows: 3 }}
    {...(controls !== undefined && { controls })}
    body={() => children}
  />
)

let warn: ReturnType<typeof spyOn<Console, 'warn'>>

beforeEach(() => {
  resetCardWarnings()
  warn = spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  warn.mockRestore()
})

describe('dev assertions', () => {
  test('more than two inline controls warn once', () => {
    render(panel(null, slot(3)))
    render(panel(null, slot(4)))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('3 inline controls')
  })

  test('two inline controls are fine', () => {
    render(panel(null, slot(2)))
    expect(warn).not.toHaveBeenCalled()
  })

  test('a group of three bare numbers warns once, naming the fix', () => {
    render(
      <StatGroup variant="strip" label="Fleet">
        <StatCell title="Services" value={6} sub="1 not healthy" />
        <StatCell title="Deploys" value={164} sub="Last 7 days" />
        <StatCell title="Runs" value={9} sub="Today" />
      </StatGroup>,
    )
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('bare numbers')
  })

  test('three cells that still load are silent, and bare once they show their figures', () => {
    const group = (phase: 'loading' | 'ready'): ReactElement => (
      <StatGroup variant="strip" label="Fleet">
        <StatCell title="Services" value={6} phase={phase} />
        <StatCell title="Deploys" value={164} phase={phase} />
        <StatCell title="Runs" value={9} phase={phase} />
      </StatGroup>
    )
    const { rerender } = render(group('loading'))
    expect(warn).not.toHaveBeenCalled()
    rerender(group('ready'))
    expect(warn).toHaveBeenCalledTimes(1)
  })

  test('a failed cell neither counts as a bare number nor silences three that are', () => {
    const failed = <StatCell key="d" title="Errors" value={0} phase={{ tag: 'error' }} />
    const ready = ['Services', 'Deploys', 'Runs'].map((title) => (
      <StatCell key={title} title={title} value={6} />
    ))
    const group = (cells: ReactElement<StatCellProps>[]): ReactElement => (
      <StatGroup variant="strip" label="Fleet">
        {cells}
      </StatGroup>
    )
    render(group([...ready.slice(0, 2), failed]))
    expect(warn).not.toHaveBeenCalled()
    render(group([...ready, failed]))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('3 bare numbers')
  })

  test('a two-cell group of bare numbers is silent', () => {
    render(
      <StatGroup variant="strip" label="Fleet">
        <StatCell title="Swap in use" value={41} unit="%" sub="of 8 GB" />
        <StatCell title="Fullest disk" value={76} unit="%" sub="of 1 TB" />
      </StatGroup>,
    )
    expect(warn).not.toHaveBeenCalled()
  })

  test('one cell with a baseline is not a bare group', () => {
    render(
      <StatGroup variant="strip" label="Fleet">
        <StatCell title="Services" value={6} status={{ tone: 'warn', label: '1 degraded' }} />
        <StatCell title="Deploys" value={164} />
      </StatGroup>,
    )
    expect(warn).not.toHaveBeenCalled()
  })

  test('more than four rows warn once and draw the first four', () => {
    const rows = ['a', 'b', 'c', 'd', 'e'].map(row)
    const { container } = render(<StatCell title="Recovery" rows={rows} />)
    render(<StatCell title="Sleep" rows={rows} />)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('5 rows')
    expect(container.querySelectorAll('[data-slot="stat-row"]')).toHaveLength(4)
  })

  test('four rows are fine', () => {
    render(<StatCell title="Recovery" rows={[row('a'), row('b'), row('c'), row('d')]} />)
    expect(warn).not.toHaveBeenCalled()
  })

  test('nesting depth over two warns once', () => {
    render(panel(panel(panel())))
    render(panel(panel(panel())))
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('2 frames deep')
  })

  test('a group inside a panel inside a panel is over depth', () => {
    render(
      panel(
        panel(
          <StatGroup variant="strip">
            <StatCell title="A" />
          </StatGroup>,
        ),
      ),
    )
    expect(warn).toHaveBeenCalledTimes(1)
  })

  test('depth two is fine', () => {
    render(panel(panel()))
    expect(warn).not.toHaveBeenCalled()
  })

  test('each assertion has its own once', () => {
    render(panel(panel(panel()), slot(5)))
    expect(warn).toHaveBeenCalledTimes(2)
  })

  test('the gate is the literal NODE_ENV read, silent in production', () => {
    const env = process.env.NODE_ENV ?? 'test'
    process.env.NODE_ENV = 'production'
    try {
      render(panel(panel(panel()), slot(5)))
      expect(warn).not.toHaveBeenCalled()
    } finally {
      process.env.NODE_ENV = env
    }
  })
})

test('tiles takes figures with no base: no warning, one tinted tile per cell', () => {
  const { container } = render(
    <StatGroup variant="tiles" label="The change in numbers">
      <StatCell title="Build time" value={42} unit="s" />
      <StatCell title="Bundle" value={118} unit="kB" />
    </StatGroup>,
  )
  expect(warn).not.toHaveBeenCalled()
  const cells = [...container.querySelectorAll('[data-slot="stat-cell"]')]
  expect(cells).toHaveLength(2)
  for (const cell of cells) expect(cell.className).toContain('bg-inset')
})
