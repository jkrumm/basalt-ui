import { afterEach, describe, expect, mock, test } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { StatCell } from '../cards/stat-cell'
import { ChartCard } from '../charts/parts/chart-card'
import { col } from '../table/core/kinds'
import { DataTable } from '../table/parts/data-table'
import { useDataTable } from '../table/use-data-table'
import { Card, CardPhase } from '../ui/card'
import { BarList } from '../cards/bar-list'
import { SHOT_FLAG } from './shot-flag'

afterEach(cleanup)

const ready = { isPending: false, isError: false, error: null, data: [1] }

describe('data-phase is printed only when the caller gave a phase', () => {
  test('Card: no phase, no data-phase; a phase prints ready', () => {
    const bare = render(
      <Card>
        <CardPhase height={72}>{() => <p>body</p>}</CardPhase>
      </Card>,
    )
    expect(
      bare.container.querySelector('[data-slot="card-phase"]')?.hasAttribute('data-phase'),
    ).toBe(false)
    cleanup()
    const given = render(
      <Card>
        <CardPhase phase={ready} height={72}>
          {() => <p>body</p>}
        </CardPhase>
      </Card>,
    )
    expect(
      given.container.querySelector('[data-slot="card-phase"]')?.getAttribute('data-phase'),
    ).toBe('ready')
  })

  test('ChartCard: no phase, no data-phase on the card or the box; a phase prints ready', () => {
    const bare = render(<ChartCard title="Requests" chart={() => <svg />} />)
    expect(bare.container.querySelector('[data-slot="card"]')?.hasAttribute('data-phase')).toBe(
      false,
    )
    expect(
      bare.container.querySelector('[data-slot="chart-box"]')?.hasAttribute('data-phase'),
    ).toBe(false)
    cleanup()
    const given = render(<ChartCard title="Requests" chart={() => <svg />} phase={ready} />)
    expect(given.container.querySelector('[data-slot="card"]')?.getAttribute('data-phase')).toBe(
      'ready',
    )
    expect(
      given.container.querySelector('[data-slot="chart-box"]')?.getAttribute('data-phase'),
    ).toBe('ready')
  })

  test('StatCell: no phase, no data-phase; a phase prints ready', () => {
    const bare = render(<StatCell title="Revenue" value={42} />)
    expect(
      bare.container.querySelector('[data-slot="stat-cell"]')?.hasAttribute('data-phase'),
    ).toBe(false)
    cleanup()
    const given = render(<StatCell title="Revenue" value={42} phase={ready} />)
    expect(
      given.container.querySelector('[data-slot="stat-cell"]')?.getAttribute('data-phase'),
    ).toBe('ready')
  })

  test('DataTable: a phase prints ready', () => {
    const c = col<{ id: string; name: string }>()
    function Table({ phase }: { phase?: 'ready' }): ReactElement {
      const t = useDataTable<{ id: string; name: string }>({
        id: 'given',
        label: 'Runs',
        columns: [c.entity('name', { header: 'Run' })],
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
        ...(phase !== undefined && { phase }),
      })
      return <DataTable table={t} />
    }
    const { container } = render(<Table phase="ready" />)
    expect(container.querySelector('[data-slot="table-root"]')?.getAttribute('data-phase')).toBe(
      'ready',
    )
  })
})

const dotIn = (root: ParentNode): Element | null => root.querySelector('[data-slot="error-dot"]')

describe('every error arm draws the error dot before its title', () => {
  test('Card', () => {
    const { container } = render(
      <Card>
        <CardPhase phase={{ tag: 'error', message: 'boom' }} height={72}>
          {() => null}
        </CardPhase>
      </Card>,
    )
    const dot = dotIn(container)
    expect(dot?.getAttribute('aria-hidden')).toBe('true')
    expect(dot?.closest('[role="alert"]')).not.toBeNull()
  })

  test('ChartCard', () => {
    const { container } = render(
      <ChartCard title="Requests" chart={() => <svg />} phase={{ tag: 'error' }} />,
    )
    expect(dotIn(container)?.closest('[data-slot="chart-box"]')).not.toBeNull()
  })

  test('StatCell', () => {
    const { container } = render(
      <StatCell title="Revenue" phase={{ tag: 'error', retry: () => undefined }} />,
    )
    expect(dotIn(container)?.closest('[data-slot="stat-error"]')).not.toBeNull()
  })

  test('DataTable draws the dot and its Retry for a refetchable failed query', () => {
    const refetch = mock(() => undefined)
    const c = col<{ id: string; name: string }>()
    function Table(): ReactElement {
      const t = useDataTable<{ id: string; name: string }>({
        id: 'failed',
        label: 'Runs',
        columns: [c.entity('name', { header: 'Run' })],
        phase: { isPending: false, isError: true, error: new Error('x'), refetch },
        getRowId: (r) => r.id,
        mode: { kind: 'client' },
      })
      return <DataTable table={t} />
    }
    const { container, getByRole } = render(<Table />)
    expect(dotIn(container)?.closest('[data-slot="table-error"]')).not.toBeNull()
    fireEvent.click(getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})

describe('under the shot runner a frame obeys ?shot-state on its own query', () => {
  const at = (search: string): void =>
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(
      `http://localhost/page${search}`,
    )
  const mark = (on: boolean): void => {
    ;(window as unknown as Record<string, unknown>)[SHOT_FLAG] = on ? true : undefined
  }
  afterEach(() => {
    mark(false)
    at('')
  })

  type Run = { id: string; name: string }
  const rows: Run[] = [{ id: 'a', name: 'Morning' }]
  const loaded = { isPending: false, isError: false, error: null, data: rows }
  const pending = { isPending: true, isError: false, error: null, data: undefined }
  const c = col<Run>()

  function Table({ phase }: { phase: typeof loaded | typeof pending }): ReactElement {
    const t = useDataTable<Run>({
      id: 'shot',
      label: 'Runs',
      columns: [c.entity('name', { header: 'Run' })],
      data: phase.data,
      phase,
      getRowId: (r) => r.id,
      mode: { kind: 'client' },
    })
    return <DataTable table={t} />
  }

  const frames: [string, string, (phase: typeof loaded | typeof pending) => ReactElement][] = [
    ['StatCell', 'stat-cell', (phase) => <StatCell title="Revenue" value={42} phase={phase} />],
    [
      'ChartCard',
      'card',
      (phase) => <ChartCard title="Runs" chart={() => <svg />} phase={phase} />,
    ],
    [
      'BarList',
      'card-phase',
      (phase) => <BarList title="Runs" items={[{ label: 'Morning', value: 1 }]} phase={phase} />,
    ],
    ['DataTable', 'table-root', (phase) => <Table phase={phase} />],
  ]
  const printed = (slot: string, node: ReactElement): string | null | undefined =>
    render(node).container.querySelector(`[data-slot="${slot}"]`)?.getAttribute('data-phase')

  for (const [name, slot, frame] of frames) {
    test(`${name}: each forced state prints, ready without the flag`, () => {
      for (const state of ['loading', 'empty', 'error']) {
        at(`?shot-state=${state}`)
        mark(true)
        expect(printed(slot, frame(loaded))).toBe(state)
        cleanup()
        mark(false)
        expect(printed(slot, frame(loaded))).toBe('ready')
        cleanup()
      }
    })

    test(`${name}: a pending query stays loading under empty`, () => {
      mark(true)
      at('?shot-state=empty')
      expect(printed(slot, frame(pending))).toBe('loading')
    })
  }

  test('a phase that is no query is not forced', () => {
    mark(true)
    at('?shot-state=error')
    expect(printed('stat-cell', <StatCell title="Revenue" value={42} phase="ready" />)).toBe(
      'ready',
    )
  })

  test('a forced empty counts no rows on a server table', () => {
    mark(true)
    at('?shot-state=empty')
    function Server(): ReactElement {
      const t = useDataTable<Run>({
        id: 'server',
        label: 'Runs',
        columns: [c.entity('name', { header: 'Run' })],
        data: rows,
        phase: loaded,
        getRowId: (r) => r.id,
        mode: { kind: 'server', rowCount: 1204 },
      })
      return <DataTable table={t} />
    }
    expect(render(<Server />).container.textContent).not.toContain('1,204')
    cleanup()
    mark(false)
    expect(render(<Server />).container.textContent).toContain('1,204')
  })

  test('a forced empty reads no rows in a table', () => {
    mark(true)
    at('?shot-state=empty')
    const { container } = render(<Table phase={loaded} />)
    expect(container.textContent).not.toContain('Morning')
    // The table's own cause, not the frame's fallback: it saw no rows.
    expect(container.textContent).toContain('The source returned no rows.')
  })
})
