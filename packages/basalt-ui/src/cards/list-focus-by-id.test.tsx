/**
 * `BarList` and `RowList` follow a chart by id (reach-focus): a row maps to the focus item whose id
 * is the row's key, never to the item at its position, so a list sorted another way than the chart,
 * or re-sorted while linked, still marks the record the chart focuses and focuses the record it shows.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { useChartFocus } from '../charts/focus'
import type { ChartFocus } from '../charts/focus'
import { BarList } from './bar-list'
import { RowList } from './row-list'

afterEach(cleanup)

type Region = { region: string; hits: number }
/** The chart's items, in its own order (by region). */
const REGIONS: readonly Region[] = [
  { region: 'ams', hits: 12 },
  { region: 'fra', hits: 40 },
  { region: 'lon', hits: 25 },
]
const byHits = (order: 'desc' | 'asc'): Region[] =>
  REGIONS.toSorted((a, b) => (order === 'desc' ? b.hits - a.hits : a.hits - b.hits))

let handle: ChartFocus<Region> | undefined

function Lists({ order }: { order: 'desc' | 'asc' }): ReactElement {
  const focus = useChartFocus(REGIONS, { announce: (d) => d.region })
  useEffect(() => {
    handle = focus
  })
  const rows = byHits(order)
  return (
    <>
      <BarList
        title="Hits by region"
        items={rows.map((r) => ({ key: r.region, label: r.region.toUpperCase(), value: r.hits }))}
        focus={{ focus, id: (d) => d.region }}
      />
      <RowList
        title="Regions"
        items={rows.map((r) => ({ key: r.region, label: r.region.toUpperCase() }))}
        focus={{ focus, id: (d) => d.region }}
      />
    </>
  )
}

const rowsOf = (root: ParentNode, slot: string): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
]
const marked = (root: ParentNode, slot: string): string[] =>
  rowsOf(root, slot)
    .filter((r) => r.hasAttribute('data-focused'))
    .map((r) => r.textContent ?? '')

describe('a list follows a chart by id', () => {
  for (const slot of ['bar-list-row', 'row-list-row']) {
    test(`${slot}: an item the chart focuses marks the row with its id, whatever the row's place`, () => {
      const { container } = render(<Lists order="desc" />)
      // `fra` is the chart's item 1 and the list's first row.
      act(() => handle?.set(1))
      expect(marked(container, slot)).toHaveLength(1)
      expect(marked(container, slot)[0]).toContain('FRA')
      expect(rowsOf(container, slot)[0]?.hasAttribute('data-focused')).toBe(true)
      expect(rowsOf(container, slot).filter((r) => r.hasAttribute('data-dimmed'))).toHaveLength(2)
    })

    test(`${slot}: pointing at a row focuses its own record, and a re-sort keeps the link`, () => {
      const { container, rerender } = render(<Lists order="desc" />)
      fireEvent.pointerEnter(rowsOf(container, slot)[2] as HTMLElement)
      // The last row is `ams`, the chart's item 0.
      expect(handle?.index).toBe(0)
      rerender(<Lists order="asc" />)
      // Ascending, `ams` is the first row: the mark moved with its record.
      expect(rowsOf(container, slot)[0]?.hasAttribute('data-focused')).toBe(true)
      expect(marked(container, slot)[0]).toContain('AMS')
      fireEvent.pointerEnter(rowsOf(container, slot)[2] as HTMLElement)
      expect(handle?.index).toBe(1)
    })
  }
})

function Pinned(): ReactElement {
  const focus = useChartFocus(REGIONS, { announce: (d) => d.region, pinBy: (d) => d.region })
  useEffect(() => {
    handle = focus
  })
  const rows = byHits('desc')
  return (
    <>
      <BarList
        title="Hits by region"
        items={rows.map((r) => ({ key: r.region, label: r.region.toUpperCase(), value: r.hits }))}
        focus={{ focus, id: (d) => d.region }}
      />
      <RowList
        title="Regions"
        items={rows.map((r) => ({ key: r.region, label: r.region.toUpperCase() }))}
        focus={{ focus, id: (d) => d.region }}
      />
    </>
  )
}

describe('a list row linked by id pins its record', () => {
  for (const slot of ['bar-list-row', 'row-list-row']) {
    test(`${slot}: a click pins the record the row shows, a second lets go`, () => {
      const { container } = render(<Pinned />)
      // The first row by hits is FRA, the chart's second item.
      const fra = rowsOf(container, slot)[0] as HTMLElement
      act(() => {
        fireEvent.click(fra)
      })
      expect(handle?.pinned).toBe(1)
      act(() => {
        fireEvent.click(fra)
      })
      expect(handle?.pinned).toBeNull()
    })
  }
})
