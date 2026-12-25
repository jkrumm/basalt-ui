/**
 * Test support for `range`: mount into the document and speak to the chart as a pointer and keys do.
 * happy-dom lays nothing out, so the box sits at (0, 0) and a client px is a chart px.
 */
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { settle } from './settle'

let root: ReturnType<typeof createRoot> | undefined

export function unmountRange(): void {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
}

export async function mountRange(node: ReactElement): Promise<HTMLElement> {
  const el = document.createElement('div')
  document.body.append(el)
  root = createRoot(el)
  await act(async () => root?.render(node))
  await settle()
  // The brush is a chunk of its own, asked for after the first paint.
  await act(() => import('../../src/charts/parts/range-brush'))
  await settle()
  return el
}

export const chartsIn = (el: HTMLElement): HTMLElement[] => [
  ...el.querySelectorAll<HTMLElement>('[data-basalt-chart]'),
]

/** The px of the middle of datum `i` of `n`, read off the plot the engine laid out. */
export function xOf(chart: Element, i: number, n: number): number {
  const clip = chart.querySelector('svg clipPath rect') as SVGRectElement
  const [left, width] = [Number(clip.getAttribute('x')), Number(clip.getAttribute('width'))]
  return left + (i / (n - 1)) * width
}

export const yOf = (chart: Element): number => {
  const clip = chart.querySelector('svg clipPath rect') as SVGRectElement
  return Number(clip.getAttribute('y')) + Number(clip.getAttribute('height')) / 2
}

const fire = (target: Element, event: Event): Promise<void> =>
  act(async () => {
    target.dispatchEvent(event)
  })

export const pointer = (
  target: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  x: number,
  y: number,
  pointerType = 'mouse',
): Promise<void> =>
  fire(
    target,
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      pointerType,
    }),
  )

export async function drag(chart: Element, from: number, to: number, type = 'mouse') {
  const y = yOf(chart)
  await pointer(chart, 'pointerdown', from, y, type)
  await pointer(chart, 'pointermove', to, y, type)
  await pointer(chart, 'pointerup', to, y, type)
}

export async function press(chart: Element, x: number, type = 'mouse') {
  const y = yOf(chart)
  await pointer(chart, 'pointerdown', x, y, type)
  await pointer(chart, 'pointerup', x, y, type)
}

export const key = (target: Element, name: string, shiftKey = false): Promise<void> =>
  fire(
    target,
    new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true, cancelable: true }),
  )

export const said = (chart: Element): string =>
  chart.querySelector('[data-range-live]')?.textContent ?? ''
