import { afterEach, describe, expect, mock, test } from 'bun:test'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { StatCell } from '../cards/stat-cell'
import { ChartCard } from '../charts/parts/chart-card'
import { col } from '../table/core/kinds'
import { DataTable } from '../table/parts/data-table'
import { useDataTable } from '../table/use-data-table'
import { Card, CardPhase } from '../ui/card'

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
