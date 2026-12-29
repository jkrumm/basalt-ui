/**
 * A stale phase with an age or a cause: the body stays, the head says both, and no second stale line.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { ChartCard } from '../charts/parts/chart-card'
import { resolvePhase } from '../core/phase'
import { DataPanel } from './data-panel'
import { StatCard } from './stat-card'

afterEach(cleanup)

const CAUSE = 'no answer within 5 s'
const phase = { tag: 'stale', dataAt: Date.now() - 7_200_000, message: CAUSE } as const

const kept = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-slot="card-kept"]')

const frames = {
  DataPanel: (
    <DataPanel title="Jobs" phase={phase} bodySize={{ height: 96 }} body={() => <p>old rows</p>} />
  ),
  StatCard: <StatCard title="Jobs" phase={phase} value="old rows" />,
  ChartCard: <ChartCard title="Jobs" phase={phase} chart={() => <p>old rows</p>} />,
}

describe('kept data in a frame head', () => {
  for (const [name, frame] of Object.entries(frames)) {
    test(`${name} keeps the body and says the age and the cause in its head, once`, () => {
      const { container } = render(frame)
      expect(container.textContent).toContain('old rows')
      const note = kept(container)
      expect(note?.closest('[data-slot="card-band"]')).not.toBeNull()
      expect(note?.textContent).toContain('2 hr. ago')
      expect(note?.textContent).toContain(CAUSE)
      expect(container.textContent?.split('Could not refresh')).toHaveLength(4)
    })
  }

  test('a failed refetch brings the query data age and error to the head', () => {
    const query = {
      isPending: false,
      isError: true,
      isRefetchError: true,
      error: new Error(CAUSE),
      dataUpdatedAt: 1000,
    }
    expect(resolvePhase({ phase: query })).toMatchObject({ dataAt: 1000, message: CAUSE })
  })

  test('a bare stale phase keeps the line over the body', () => {
    const { container } = render(
      <DataPanel title="Jobs" phase="stale" bodySize={{ height: 96 }} body={() => <p>rows</p>} />,
    )
    expect(kept(container)).toBeNull()
    expect(container.textContent).toContain('Updating')
  })
})
