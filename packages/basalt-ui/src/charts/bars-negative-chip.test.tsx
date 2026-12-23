import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { settle } from '../../tests/support/settle'
import { useChartFocus } from './focus'
import { Bars } from './parts/bars'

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
  await settle()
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

const DELTA = [
  { key: 'delta', label: 'Delta', color: COLOR, mark: 'bar' as const, y: (d: Day) => d.delta },
]
/** Two bars a day, both below zero on Tue: the focus lands on the one on the baseline. */
const STACKED = [
  { key: 'base', label: 'Base', color: COLOR, mark: 'bar' as const, y: () => -1 },
  ...DELTA,
]

type Props = { series?: typeof DELTA; layout?: 'stacked' | 'grouped'; reach?: number }

function SignedBars({ series = DELTA, layout = 'stacked', reach = 8 }: Props) {
  const focus = useChartFocus(DAYS, { announce: (d) => d.day })
  return (
    <Bars<Day>
      label="Delta"
      data={DAYS}
      x={{ value: (d) => d.day }}
      y={{ domain: { floor: -reach, ceil: reach }, ticks: 2 }}
      series={series}
      layout={layout}
      cursor="bars-negative-chip"
      focus={focus}
    />
  )
}

/** The y chip with the focus on the `n`th day. */
async function chipAt(node: ReactElement, n: number): Promise<string | undefined> {
  const el = await mount(node)
  const wrap = el.querySelector('[data-chart-focus]') as Element
  for (let i = 0; i < n; i += 1) await press(wrap, 'ArrowRight')
  return yChip(el)
}

const yChip = (el: HTMLElement) =>
  el.querySelector('.ts-chart__crosshair-label--y')?.textContent ?? undefined

describe('a focused negative bar reads its own value on the y chip', () => {
  test('the chip reads the negative bar value, not the zero baseline it stands on', async () => {
    expect(await chipAt(<SignedBars />, 2)).toBe('-4')
  })

  test('a positive bar still reads its value', async () => {
    expect(await chipAt(<SignedBars />, 1)).toBe('3')
  })

  test('a grouped bar below zero reads its value', async () => {
    expect(await chipAt(<SignedBars layout="grouped" />, 2)).toBe('-4')
  })

  test('a bar under a px tall reads its value, above and below zero', async () => {
    expect(await chipAt(<SignedBars reach={10_000} />, 1)).toBe('3')
    act(() => root?.unmount())
    expect(await chipAt(<SignedBars reach={10_000} />, 2)).toBe('-4')
  })

  test('a column of two bar series prints no unnamed segment on the y axis', async () => {
    expect(await chipAt(<SignedBars series={STACKED} />, 2)).toBeUndefined()
    act(() => root?.unmount())
    expect(await chipAt(<SignedBars series={STACKED} />, 1)).toBeUndefined()
  })

  test('a column of zeros keeps the chip: 0 names every segment', async () => {
    const zero = STACKED.map((s) => ({ ...s, y: () => 0 }))
    expect(await chipAt(<SignedBars series={zero} />, 2)).toBe('0')
  })

  test('two grouped bar series keep the chip: each bar stands alone', async () => {
    expect(await chipAt(<SignedBars series={STACKED} layout="grouped" />, 2)).toBe('-1')
  })
})
