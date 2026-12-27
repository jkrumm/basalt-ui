import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { ReactElement } from 'react'
import type { UseDataTable } from './contract'
import { col } from './core/kinds'
import type { EntityOptions } from './core/kinds'
import { DataTable } from './parts/data-table'
import { useDataTable } from './use-data-table'

afterEach(cleanup)

type Row = { id: string; name: string; note: string }
const ROWS: Row[] = [
  { id: 'r1', name: 'Merchant', note: 'a 90 character descriptor of the booking' },
]

function Subject({ entity }: { entity: Partial<EntityOptions<Row>> }): ReactElement {
  const c = col<Row>()
  const t = useDataTable<Row>({
    id: 'entity-sub-wrap',
    label: 'Bookings',
    columns: [c.entity('name', { header: 'Merchant', sub: (r) => r.note, ...entity })],
    data: ROWS,
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  } as UseDataTable<Row>)
  return <DataTable table={t} />
}

const subClass = (): string =>
  document.querySelector<HTMLElement>('[data-slot="table-entity-sub"]')?.className ?? ''

describe('entity name link', () => {
  test('a one-line name link is clipped to the name box', () => {
    render(
      <Subject entity={{ href: (r) => `https://example.com/bookings/${r.id}`, wrap: false }} />,
    )
    const link = document.querySelector<HTMLElement>('[data-slot="table-entity-name"] a')
    expect(link?.className).toContain('block')
    expect(link?.className).toContain('truncate')
    expect(link?.className).toContain('min-h-6')
  })
})

describe('entity name wrap', () => {
  const entity = (): Element | null => document.querySelector('[data-slot="table-entity"]')

  test('is marked for the sheet only when asked', () => {
    render(<Subject entity={{}} />)
    expect(entity()?.hasAttribute('data-wrap-name')).toBe(false)
    cleanup()
    render(<Subject entity={{ wrap: true }} />)
    expect(entity()?.hasAttribute('data-wrap-name')).toBe(true)
  })

  test('a tagged stacked name wraps when asked', () => {
    render(<Subject entity={{ wrap: true, stacked: true, tag: () => ({ label: 'Paused' }) }} />)
    expect(document.querySelector('[data-slot="table-entity-name"][data-one-line]')).toBeNull()
  })
})

describe('entity sub line', () => {
  test('truncates to one line by default', () => {
    render(<Subject entity={{}} />)
    expect(subClass()).toContain('truncate')
    expect(subClass()).not.toContain('wrap-break-word')
  })

  test("subLines 'all' lets the sub wrap whole", () => {
    render(<Subject entity={{ subLines: 'all' }} />)
    expect(subClass()).toContain('wrap-break-word')
    expect(subClass()).not.toContain('truncate')
  })

  test('a number of lines clamps the sub to that many', () => {
    render(<Subject entity={{ subLines: 2 }} />)
    expect(subClass()).toContain('line-clamp-2')
    expect(subClass()).not.toContain('truncate')
  })
})
