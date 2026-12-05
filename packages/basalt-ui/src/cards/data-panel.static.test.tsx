/**
 * `DataPanel` draws one picture on the server and in the browser: the height a phone gives the
 * panel is CSS (a container query on the panel), never a width measured after mount.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { col } from '../table/core/kinds'
import { DataTable } from '../table/parts/data-table'
import { useDataTable } from '../table/use-data-table'
import { DataPanel } from './data-panel'

afterEach(cleanup)

type Knot = { id: string; name: string }

function NoKnots() {
  const table = useDataTable<Knot>({
    id: 'knots',
    label: 'Knots',
    columns: [col<Knot>().entity('name', { header: 'Knot' })],
    data: [],
    getRowId: (k) => k.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={table} />
}

const list = () => (
  <ul>
    <li>one</li>
  </ul>
)

describe('DataPanel: the server HTML is the final layout', () => {
  test('a loading rows frame floors its height on a phone by CSS: a custom property and a container variant', () => {
    const html = renderToString(
      <DataPanel title="Open tasks" phase="loading" bodySize={{ rows: 6 }} body={list} />,
    )
    // the five data rows, one tallest row each
    expect(html).toContain('--panel-cards:370px')
    expect(html).toContain('@max-regular:min-h-(--panel-cards)')
    expect(html).toContain('height:calc(6 * var(--basalt-row-h, 2rem))')
  })

  test('cardHeight sizes the phone floor: five 66 px rows, not five 74 px ones', () => {
    const html = renderToString(
      <DataPanel
        title="Open tasks"
        phase="loading"
        bodySize={{ rows: 6, cardHeight: 66 }}
        body={list}
      />,
    )
    expect(html).toContain('--panel-cards:330px')
  })

  test('the loading skeleton folds to cards by container query, one markup for both widths', () => {
    const html = renderToString(
      <DataPanel title="Open tasks" phase="loading" bodySize={{ rows: 3 }} body={list} />,
    )
    const bars = html.match(/@max-regular:flex-1/g) ?? []
    expect(bars).toHaveLength(3)
  })

  test('the loading bars shrink into the box, so the last one is whole', () => {
    const html = renderToString(
      <DataPanel title="Open tasks" phase="loading" bodySize={{ rows: 4 }} body={list} />,
    )
    expect(html.match(/h-8 min-h-0/g) ?? []).toHaveLength(4)
    expect(html).not.toContain('h-8 shrink-0')
  })

  test("a table's own empty row is not measured, so the box keeps its declared height", () => {
    const { container } = render(
      <DataPanel title="Knots" bodySize={{ rows: 6 }} body={() => <NoKnots />} />,
    )
    expect(container.querySelector('[data-message]')).not.toBeNull()
    expect(
      container.querySelector<HTMLElement>('[data-slot="data-panel-rows"]')?.style.height,
    ).toBe('')
  })

  test('a ready frame holds the declared rows at the row token, whatever the pointer, and the same phone floor as loading', () => {
    const html = renderToString(<DataPanel title="Open tasks" bodySize={{ rows: 6 }} body={list} />)
    expect(html).toContain('--panel-cards:370px')
    expect(html).toContain('@max-regular:min-h-(--panel-cards)')
    // the row token is CSS: a coarse pointer's taller row is the server's height too
    expect(html).toContain('height:calc(6 * var(--basalt-row-h, 2rem))')
  })

  test('the first client render is the server render (no measured width changes the height)', () => {
    const server = renderToString(
      <DataPanel title="Open tasks" bodySize={{ rows: 6 }} body={list} />,
    )
    const { container } = render(
      <DataPanel title="Open tasks" bodySize={{ rows: 6 }} body={list} />,
    )
    const box = container.querySelector<HTMLElement>('[data-slot="card-phase"]')
    expect(server).toContain(`height:${box?.style.height}`)
  })
})
