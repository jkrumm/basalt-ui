/**
 * A linked `RowList` scrolls its own body to the row a focus set from outside marks. happy-dom lays
 * out nothing, so the body and its rows report boxes here; the real geometry is the layout suite's.
 */
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { engineFocusHandler, useChartFocus } from '../charts/focus'
import type { ChartFocus } from '../charts/focus'
import { RowList } from './row-list'

afterEach(cleanup)

type Row = { id: string }
const ROWS: readonly Row[] = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}` }))
const ROW = 40
const PORT = 8 * ROW

let handle: ChartFocus<Row> | undefined

function List(): ReactElement {
  const focus = useChartFocus(ROWS, { announce: (d) => d.id })
  useEffect(() => {
    handle = focus
  })
  return (
    <RowList
      title="Deploys"
      items={ROWS.map((r) => ({ key: r.id, label: r.id }))}
      bodyRows={8}
      focus={{ focus, id: (d) => d.id }}
    />
  )
}

const box = (top: number, height: number): DOMRect =>
  ({ top, bottom: top + height, height }) as DOMRect

/** The list's body, with the boxes a browser would give it and its rows. */
function mount(): HTMLElement {
  const { container } = render(<List />)
  const body = container.querySelector<HTMLElement>('[data-slot="list-scroll"]')!
  body.getBoundingClientRect = () => box(0, PORT)
  container.querySelectorAll('li').forEach((row, i) => {
    row.getBoundingClientRect = () => box(i * ROW - body.scrollTop, ROW)
  })
  return body
}

/** A chart engine's report of a pointer. The list's observer answers in a microtask. */
const pointAt = (i: number): Promise<void> => act(async () => engineFocusHandler(handle)?.(ROWS[i]))

describe('a linked RowList', () => {
  test('scrolls its body by the least distance to a row a chart points at', async () => {
    const body = mount()
    await pointAt(24)
    expect(body.scrollTop).toBe(25 * ROW - PORT)
    await pointAt(20)
    expect(body.scrollTop).toBe(25 * ROW - PORT)
    await pointAt(2)
    expect(body.scrollTop).toBe(2 * ROW)
  })

  test('holds still while the pointer is in it', async () => {
    const body = mount()
    Object.defineProperty(body, 'matches', { value: (selector: string) => selector === ':hover' })
    await pointAt(24)
    expect(body.scrollTop).toBe(0)
  })
})
