import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from './focus'
import { CartesianChart } from './parts/cartesian'

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

async function mount(node: ReactElement): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => root?.render(node))
  await act(async () => new Promise((r) => setTimeout(r, 20)))
  return el
}

const press = (target: Element, key: string) =>
  act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })

const COLOR = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }

type Day = { day: string; delta: number }
const DAYS: readonly Day[] = [
  { day: 'Mon', delta: 3 },
  { day: 'Tue', delta: -4 },
  { day: 'Wed', delta: -2 },
]

function SignedBars({ data }: { data: readonly Day[] }) {
  const focus = useChartFocus(data, { announce: (d) => d.day })
  return (
    <CartesianChart<Day>
      label="Delta"
      data={data}
      x={{ value: (d) => d.day }}
      series={[{ key: 'delta', label: 'Delta', color: COLOR, mark: 'bar', y: (d) => d.delta }]}
      cursor="bars-negative-chip"
      focus={focus}
    />
  )
}

const yChip = (el: HTMLElement) =>
  el.querySelector('.ts-chart__crosshair-label--y')?.textContent ?? undefined

describe('a focused negative bar reads its own value on the y chip', () => {
  test('the chip reads the negative bar value, not the zero baseline it stands on', async () => {
    const el = await mount(<SignedBars data={DAYS} />)
    const wrap = el.querySelector('[data-chart-focus]') as Element
    await press(wrap, 'ArrowRight')
    await press(wrap, 'ArrowRight')
    expect(yChip(el)).toBe('-4')
  })
})
