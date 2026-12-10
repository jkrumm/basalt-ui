/**
 * `initialSize`: a chart whose box the page knows is drawn at that size in the server HTML, so its
 * labels are at the scale's size and hydration redraws the same picture.
 */
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import type { SeriesColor } from './contract'
import { Bars } from './parts/bars'
import type { BarsSeries } from './parts/bars'
import { Waterfall } from './parts/waterfall'

type Row = { card: string; votes: number }
const data: Row[] = [
  { card: '3', votes: 1 },
  { card: '5', votes: 4 },
  { card: '8', votes: 2 },
]
const color: SeriesColor = { light: 'var(--basalt-line)', dark: 'var(--basalt-line)' }
const series: BarsSeries<Row>[] = [
  { mark: 'bar', key: 'votes', label: 'Votes', color, y: (d) => d.votes },
]

const chart = (
  <div style={{ width: 330, height: 90 }}>
    <Bars
      label="Distribution"
      data={data}
      x={{ value: (d) => d.card }}
      series={series}
      axes="x"
      height="fill"
      initialSize={{ width: 330, height: 90 }}
    />
  </div>
)

/** The svg's own geometry: its viewBox, and every bar's and tick label's place and size. */
function picture(root: ParentNode): { viewBox: string | null; marks: string[] } {
  const svg = root.querySelector('svg.ts-chart')
  const marks = [...(svg?.querySelectorAll('rect, path, text') ?? [])].map((el) =>
    ['d', 'x', 'y', 'width', 'height', 'font-size', 'textContent']
      .map((name) => (name === 'textContent' ? el.textContent : el.getAttribute(name)))
      .join('|'),
  )
  return { viewBox: svg?.getAttribute('viewBox') ?? null, marks }
}

let unmount: (() => void) | undefined
afterEach(() => {
  act(() => unmount?.())
  unmount = undefined
  document.body.innerHTML = ''
})

describe('initialSize', () => {
  test('the server svg is the stated box, and hydration draws the same picture', async () => {
    const el = document.createElement('div')
    el.innerHTML = renderToString(chart)
    document.body.append(el)
    const server = picture(el)
    expect(server.viewBox).toBe('0 0 330 90')

    const rect = spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 330, 90),
    )
    await act(async () => {
      const root = hydrateRoot(el, chart as ReactElement)
      unmount = () => root.unmount()
    })
    rect.mockRestore()
    expect(picture(el)).toEqual(server)
  })

  test('Waterfall hands it on to the plot', () => {
    const el = document.createElement('div')
    el.innerHTML = renderToString(
      <Waterfall
        label="Bridge"
        data={data}
        step={(d) => d.card}
        value={(d) => d.votes}
        height="fill"
        initialSize={{ width: 330, height: 90 }}
      />,
    )
    expect(picture(el).viewBox).toBe('0 0 330 90')
  })

  test('a stated height wins over the initial one', () => {
    const el = document.createElement('div')
    el.innerHTML = renderToString(
      <Bars
        label="Distribution"
        data={data}
        x={{ value: (d) => d.card }}
        series={series}
        height={72}
        initialSize={{ width: 330, height: 90 }}
      />,
    )
    expect(picture(el).viewBox).toBe('0 0 330 72')
  })
})
