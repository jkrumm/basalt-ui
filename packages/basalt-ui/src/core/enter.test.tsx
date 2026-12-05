/**
 * `enterDelay`: a row, a bar or a mark that arrives on the app's own clock (Issue 5087). A part wears the
 * enter class and the delay only for a datum the app gave one; an absent or bad delay leaves it there at once.
 */
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { RowList } from '../cards/row-list'
import { barMotion } from '../charts/parts/bars-marks'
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

describe('barMotion', () => {
  const delayOf = (d: { n: number }, key: string): number | undefined =>
    key === 'a' ? d.n * 10 : undefined
  const motion = barMotion<{ n: number }>(delayOf).motion
  const row = (n: number, series: string) => ({ datum: { n }, series }) as never

  test('a chart whose series set no enterDelay gets no motion option', () => {
    expect(barMotion(undefined)).toEqual({})
  })
  test('the enter waits the delay the app gave, over the base step, easing out', () => {
    expect(motion?.({ phase: 'enter', datum: row(3, 'a') })).toEqual({
      delay: 30,
      transition: { type: 'tween', duration: 250, easing: 'ease-out' },
    })
  })
  test("a datum with no delay is drawn at once; update and exit take the chart's own (off)", () => {
    expect(motion?.({ phase: 'enter', datum: row(3, 'b') })).toBe(false)
    expect(motion?.({ phase: 'update', datum: row(3, 'a') })).toBeUndefined()
    expect(motion?.({ phase: 'exit', datum: row(3, 'a') })).toBeUndefined()
  })
  test('a bad delay is drawn at once', () => {
    const bad = barMotion<{ n: number }>(() => -5).motion
    expect(bad?.({ phase: 'enter', datum: row(1, 'a') })).toBe(false)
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

  test('the chart draws once the motion renderer has loaded, one bar per datum', async () => {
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
              enterDelay: (d) => d.n * 100,
            },
          ]}
        />,
      )
      await new Promise((done) => setTimeout(done, 100))
    })
    expect(el.querySelector('svg')).not.toBeNull()
  })
})
