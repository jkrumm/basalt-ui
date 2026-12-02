/**
 * Trial 3 (`rc-t3-charts` 19): a `Sparkline` joined to the page's focus draws a held run as a band over its
 * days, as `Lines` does, not a guide on the first one.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from './focus'
import type { ChartFocus } from './focus'
import { Sparkline } from './index'

type Day = { v: number }
const DAYS: readonly Day[] = [3, 5, 4, 8, 6, 7, 2].map((v) => ({ v }))
let handle: ChartFocus<Day> | undefined
let root: ReturnType<typeof createRoot> | undefined

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

function Linked() {
  const focus = useChartFocus(DAYS, { announce: (d) => String(d.v) })
  useEffect(() => {
    handle = focus
  })
  return <Sparkline points={DAYS.map((d) => d.v)} sentence="Per day" height={40} focus={focus} />
}

const span = () => document.querySelector('[data-slot="spark-span"]')
const guide = () => document.querySelector('[data-slot="spark-guide"]')

describe('a held run on a Sparkline', () => {
  test('draws one band over the run and no guide on its first day', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () => root?.render(<Linked />))
    expect(span()).toBeNull()
    await act(async () => handle?.hold([2, 3, 4]))
    const band = span()
    expect(band).not.toBeNull()
    expect(Number(band?.getAttribute('width'))).toBeGreaterThan(1)
    expect(guide()).toBeNull()
  })

  test('a single item is the focused point, with its guide and no band', async () => {
    const el = document.createElement('div')
    document.body.append(el)
    root = createRoot(el)
    await act(async () => root?.render(<Linked />))
    await act(async () => handle?.hold([3]))
    expect(span()).toBeNull()
    expect(guide()).not.toBeNull()
    await act(async () => handle?.hold([2, 3, 4]))
    await act(async () => handle?.hold([]))
    expect(span()).toBeNull()
  })
})
