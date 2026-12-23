/**
 * `enterDelay`: a row, a bar or a mark that arrives on the app's own clock (Issue 5087). A part wears the
 * enter class and the delay only for a datum the app gave one; an absent or bad delay leaves it there at once.
 */
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { RowList } from '../cards/row-list'
import { Bars } from '../charts/parts/bars'
import { MiniBars } from './spark/mini-bars'
import { enterOf } from './enter'
import { DataTable } from '../table/parts/data-table'
import { col } from '../table/core/kinds'
import { useDataTable } from '../table/use-data-table'

afterEach(cleanup)

describe('enterOf', () => {
  test('a delay is the enter class and an animation-delay in ms', () => {
    expect(enterOf(120)).toEqual({
      className: 'animate-enter-item',
      style: { animationDelay: '120ms' },
    })
    expect(enterOf(0)?.style).toEqual({ animationDelay: '0ms' })
  })
  test('no delay, a negative or a non-finite one leaves the row as it is', () => {
    for (const bad of [undefined, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(enterOf(bad)).toBeUndefined()
  })
})

describe('RowList', () => {
  const items = [{ label: 'a' }, { label: 'b' }, { label: 'c' }]
  test('a row enters at the delay the app gives it; a row without one is there at once', () => {
    const { container } = render(
      <RowList
        title="Votes"
        items={items}
        enterDelay={(item) => (item.label === 'c' ? undefined : item.label === 'a' ? 0 : 300)}
      />,
    )
    const rows = [...container.querySelectorAll<HTMLElement>('[data-slot="row-list-row"]')]
    expect(rows.map((r) => r.className.includes('animate-enter-item'))).toEqual([true, true, false])
    expect(rows.map((r) => r.style.animationDelay)).toEqual(['0ms', '300ms', ''])
  })
  test('without enterDelay no row wears an enter', () => {
    const { container } = render(<RowList title="Votes" items={items} />)
    expect(container.querySelector('.animate-enter-item')).toBeNull()
  })
})

describe('MiniBars', () => {
  test('an item enters at the delay for its point and its place', () => {
    const html = renderToString(
      <MiniBars
        points={[4, 6, 9]}
        sentence="S"
        height={40}
        enterDelay={(point, index) => (point === 6 ? undefined : 100 * (index + 1))}
      />,
    )
    const el = document.createElement('div')
    el.innerHTML = html
    const slots = [...el.querySelectorAll<HTMLElement>('[data-index]')]
    expect(slots.map((s) => s.className.includes('animate-enter-item'))).toEqual([
      true,
      false,
      true,
    ])
    expect(slots.map((s) => s.style.animationDelay)).toEqual(['100ms', '', '300ms'])
  })
})

describe('DataTable', () => {
  type Row = { id: string; name: string }
  const rows: Row[] = [
    { id: 'a', name: 'Alpha' },
    { id: 'b', name: 'Beta' },
  ]
  const c = col<Row>()
  const columns = [c.entity('name', { header: 'Name' })]
  function Subject({ delayed }: { delayed: boolean }) {
    const t = useDataTable({
      id: delayed ? 'enter-on' : 'enter-off',
      label: 'Votes',
      columns,
      data: rows,
      getRowId: (r) => r.id,
      mode: { kind: 'client' },
      ...(delayed && { enterDelay: (r: Row) => (r.id === 'a' ? 50 : undefined) }),
    })
    return <DataTable table={t} />
  }
  test('a row enters at the delay the app gives it', () => {
    const { container } = render(<Subject delayed />)
    const body = [...container.querySelectorAll<HTMLElement>('tbody tr')]
    expect(body.map((r) => r.className.includes('animate-enter-item'))).toEqual([true, false])
    expect(body[0]?.style.animationDelay).toBe('50ms')
  })
  test('without enterDelay no row wears an enter', () => {
    const { container } = render(<Subject delayed={false} />)
    expect(container.querySelector('tbody .animate-enter-item')).toBeNull()
  })
})

describe('Bars with enterDelay', () => {
  let root: ReturnType<typeof createRoot> | undefined
  afterEach(() => {
    act(() => root?.unmount())
    root = undefined
    document.body.innerHTML = ''
  })
  const data = [1, 2, 3].map((n) => ({ bin: String(n), n }))
  const color = { light: 'var(--basalt-accent)', dark: 'var(--basalt-accent)' }

  test('each bar carries its delay; one with none, or a bad one, is there at once', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () => {
      root?.render(
        <Bars
          label="Votes"
          data={data}
          x={{ value: (d) => d.bin }}
          height={160}
          series={[
            {
              mark: 'bar',
              key: 'n',
              label: 'Votes',
              color,
              y: (d) => d.n,
              enterDelay: (d) => (d.n === 3 ? -5 : d.n * 100),
            },
          ]}
        />,
      )
    })
    await waitFor(() => expect(el.querySelector('rect[style]')).not.toBeNull())
    const delays = [...el.querySelectorAll<SVGElement>('.ts-chart__bar-y rect')].map(
      (bar) => bar.style.animationDelay,
    )
    expect(delays).toEqual(['100ms', '200ms', ''])
  })
})
