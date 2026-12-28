import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { act, useEffect } from 'react'
import type { ReactElement } from 'react'
import { settled } from '../../testing/settled'
import { col } from '../core/kinds'
import { modelOf, useDataTable } from '../use-data-table'
import type { TableModel } from '../use-data-table'
import { NumberRangeEditor } from './range-editor'
import type { FilterableSpec } from './toolbar-filters'
import type { KindSpec } from '../core/kinds-spec'

type Row = { id: string; amount: number }
const c = col<Row>()

let latest: TableModel<Row>

afterEach(cleanup)

function Editor({
  bounds = [5, 5000],
}: {
  bounds?: readonly [number, number]
}): ReactElement | null {
  const t = useDataTable<Row>({
    id: 'range',
    label: 'Rows',
    columns: [c.number('amount', { header: 'Amount', filter: 'range', bounds })],
    data: [{ id: 'a', amount: 15 }],
    getRowId: (r) => r.id,
    mode: { kind: 'client' },
  })
  const model = modelOf(t)
  useEffect(() => {
    latest = model
  })
  const spec = model.specs[0] as KindSpec<Row> & FilterableSpec
  return <NumberRangeEditor model={model} spec={spec} />
}

describe('the range editor slider', () => {
  test('an off-step minimum survives a drag of the other thumb', async () => {
    render(<Editor />)
    latest.state.setRequest({ filters: [{ id: 'amount', op: 'range', values: ['15', ''] }] })
    await settled()
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Max' }), { key: 'ArrowLeft' })
    await settled()
    expect(latest.state.request.filters[0]?.values[0]).toBe('15')
  })
})

/** Drags the Max thumb to the right end of a track laid out 100 px wide. */
function dragMaxToTheEnd(): void {
  const control = document.querySelector('[data-slot="slider"]')!.firstElementChild as HTMLElement
  // UI SDK measures the track, not the control around it.
  control.querySelector<HTMLElement>('[data-slot="slider-track"]')!.getBoundingClientRect = () =>
    new DOMRect(0, 0, 100, 20)
  act(() => {
    fireEvent.pointerDown(control, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      isPrimary: true,
      clientX: 100,
    })
  })
  // A controlled value renders between a press and its release, as in a browser.
  act(() => {
    fireEvent.pointerUp(control, { button: 0, pointerId: 1, isPrimary: true, clientX: 100 })
  })
}

describe('bounds off the slider step', () => {
  for (const bounds of [
    [7, 5000],
    [0, 1234],
  ] as const) {
    test(`a drag to the right end of ${bounds.join('..')} leaves the maximum open`, async () => {
      render(<Editor bounds={bounds} />)
      latest.state.setRequest({
        filters: [{ id: 'amount', op: 'range', values: ['', '100'] }],
      })
      await settled()
      dragMaxToTheEnd()
      await settled()
      expect(latest.state.request.filters[0]?.values[1] ?? '').toBe('')
    })
  }

  test('bounds longer than the float precision keep the maximum open', async () => {
    const bounds = [1700000000123, 1800000000123] as const
    render(<Editor bounds={bounds} />)
    latest.state.setRequest({
      filters: [{ id: 'amount', op: 'range', values: ['', '1750000000000'] }],
    })
    await settled()
    dragMaxToTheEnd()
    await settled()
    expect(latest.state.request.filters[0]?.values[1] ?? '').toBe('')
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Min' }), { key: 'ArrowRight' })
    await settled()
    expect(latest.state.request.filters[0]?.values[0]).not.toBe('')
    expect(latest.state.request.filters[0]?.values[1] ?? '').toBe('')
  })

  test('a typed maximum below the bound survives a move of the minimum', async () => {
    render(<Editor bounds={[0, 5000]} />)
    latest.state.setRequest({ filters: [{ id: 'amount', op: 'range', values: ['', '4998'] }] })
    await settled()
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Min' }), { key: 'ArrowRight' })
    await settled()
    expect(latest.state.request.filters[0]?.values[1]).toBe('4998')
  })
})
