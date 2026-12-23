/**
 * The unit mode of a bar series (Issue 9423): whole blocks on the solid bar's scale and readout, the
 * solid bar past the limit, and a delay per block that holds back that block alone.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { waitFor } from '@testing-library/react'
import { Bars } from './index'
import type { BarsSeries } from './index'

type Row = { card: string; votes: number }
const rows: Row[] = [
  { card: '5', votes: 3 },
  { card: '8', votes: 2 },
]
const color = { light: '#345', dark: '#cde' }
type Extra = Partial<Extract<BarsSeries<Row>, { mark: 'bar' }>>

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

async function draw(extra: Extra, data = rows): Promise<HTMLElement> {
  act(() => root?.unmount())
  document.body.innerHTML = ''
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => {
    root?.render(
      <Bars
        label="Votes per card"
        data={data}
        x={{ value: (d) => d.card }}
        y={{ domain: [0, 3] }}
        height={160}
        series={[{ mark: 'bar', key: 'votes', label: 'Votes', color, y: (d) => d.votes, ...extra }]}
      />,
    )
  })
  await waitFor(() => expect(painted(el).length).toBeGreaterThan(0), { timeout: 3000 })
  return el
}

/** The painted bar rects (the unpainted bar under the blocks holds the points alone). */
const painted = (el: HTMLElement): Element[] =>
  [...el.querySelectorAll('.ts-chart__bar-y > *')].filter(
    (node) => node.getAttribute('fill') !== 'transparent',
  )
const heights = (el: HTMLElement): number[] =>
  painted(el).map((node) => Number(node.getAttribute('height')))

const text = (el: HTMLElement): string => el.textContent ?? ''

describe('Bars with a unit', () => {
  test('draws one block per unit, all of one height, under the same axis and summary', async () => {
    const solid = await draw({})
    const [three] = heights(solid)
    const solidText = text(solid)
    const solidBox = solid.querySelector('svg')?.getAttribute('viewBox')
    const el = await draw({ unit: 1 })
    const blocks = heights(el)
    expect(blocks).toHaveLength(5)
    for (const h of blocks) expect(h).toBeCloseTo((three ?? 0) / 3 - 2, 1)
    expect(text(el)).toBe(solidText)
    expect(el.querySelector('svg')?.getAttribute('viewBox')).toBe(solidBox ?? null)
  })

  test('a value over the limit draws the solid bars', async () => {
    expect(heights(await draw({ unit: 1, unitMax: 2 }))).toHaveLength(2)
  })

  test('a value that is no whole number of units draws the solid bars', async () => {
    expect(heights(await draw({ unit: 2 }))).toHaveLength(2)
  })

  test('each block waits its own delay, by datum and block index', async () => {
    const el = await draw({
      unit: 1,
      enterDelay: (d, block) =>
        block === 0 ? undefined : (block ?? 0) * 100 + (d.card === '8' ? 5 : 0),
    })
    expect(painted(el).map((node) => (node as SVGElement).style.animationDelay)).toEqual([
      '',
      '100ms',
      '200ms',
      '',
      '105ms',
    ])
  })
})
