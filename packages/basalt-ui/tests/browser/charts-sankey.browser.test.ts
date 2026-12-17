/**
 * `Sankey` (plan row cl-bu-sankey) in real Chrome at 1440 px: ribbon widths follow the values, no two
 * nodes of a column overlap, no label leaves the plot, the focused node has a visible outline and no
 * node is drawn under 4 px.
 *
 * The page is the gallery story `charts-sankey` (`gallery.tsx`).
 */
import { describe, expect, test } from 'vitest'
import { FLOWS, NODES } from '../layout/fixture/charts-sankey-data'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

const NODE = 'rect[data-ts-key*=":node:"]'
const CARD = '[data-testid="sk-main"]'

async function open(): Promise<LayoutPage> {
  const page = await openStory('charts-sankey', DESKTOP_1440, 'reduce', 'fine')
  await page.raw.waitForSelector(`${CARD} svg ${NODE}`)
  await page.settle()
  return page
}

type Box = { l: number; t: number; r: number; b: number }
type Probe = {
  svg: Box
  /** How many drawn px one svg unit is: the box over its viewBox. */
  scale: number
  nodes: (Box & { key: string })[]
  labels: (Box & { text: string })[]
  flows: { from: string; to: string; width: number }[]
}

const probe = (page: LayoutPage): Promise<Probe> =>
  page.raw.evaluate(
    ({ card, node }) => {
      const box = (el: Element) => {
        const r = el.getBoundingClientRect()
        return { l: r.left, t: r.top, r: r.right, b: r.bottom }
      }
      const svg = document.querySelector(`${card} svg.ts-chart`) as SVGSVGElement
      const [, , viewWidth] = (svg.getAttribute('viewBox') ?? '0 0 1 1').split(' ').map(Number)
      const name = (part: string) => part.replace(/^string:\d+:/, '')
      return {
        svg: box(svg),
        scale: svg.getBoundingClientRect().width / (viewWidth || 1),
        nodes: [...svg.querySelectorAll(node)].map((el) => ({
          ...box(el),
          key: el.getAttribute('data-ts-key') ?? '',
        })),
        labels: [...svg.querySelectorAll('text[data-ts-key*=":labels"]')].map((el) => ({
          ...box(el),
          text: el.textContent ?? '',
        })),
        flows: [...svg.querySelectorAll('path[data-ts-key*=":flows"]')].map((el) => {
          const [from, to] = JSON.parse(
            /link:(\[.*\]):\d+$/.exec(el.getAttribute('data-ts-key') ?? '')?.[1] ?? '[]',
          ) as string[]
          return {
            from: name(from ?? ''),
            to: name(to ?? ''),
            width: Number(el.getAttribute('stroke-width')),
          }
        }),
      }
    },
    { card: CARD, node: NODE },
  )

describe('sankey', () => {
  test('every node and flow is drawn and ribbon widths follow the values within 2 percent', async () => {
    const page = await open()
    const { nodes, flows, scale } = await probe(page)
    expect(nodes).toHaveLength(NODES.length)
    expect(flows).toHaveLength(FLOWS.length)
    const perUnit = flows.map((f) => {
      const count = FLOWS.find((x) => x.from === f.from && x.to === f.to)!.count
      return (f.width * scale) / count
    })
    const reference = perUnit.toSorted((a, b) => a - b)[Math.floor(perUnit.length / 2)]!
    for (const [i, ratio] of perUnit.entries())
      expect(Math.abs(ratio / reference - 1), `flow ${i}`).toBeLessThan(0.02)
  })

  test('no two nodes of a column overlap', async () => {
    const page = await open()
    const { nodes } = await probe(page)
    const columns = new Map<number, typeof nodes>()
    for (const n of nodes)
      columns.set(Math.round(n.l), [...(columns.get(Math.round(n.l)) ?? []), n])
    expect(columns.size).toBeGreaterThanOrEqual(3)
    for (const [left, column] of columns) {
      const sorted = column.toSorted((a, b) => a.t - b.t)
      for (const [i, node] of sorted.entries()) {
        const next = sorted[i + 1]
        if (next) expect(node.b, `column ${left}: ${node.key}`).toBeLessThanOrEqual(next.t + 0.5)
      }
    }
  })

  test('no label leaves the plot box', async () => {
    const page = await open()
    const { svg, labels } = await probe(page)
    expect(labels.length).toBeGreaterThan(0)
    for (const label of labels) {
      expect(label.l, label.text).toBeGreaterThanOrEqual(svg.l - 0.5)
      expect(label.r, label.text).toBeLessThanOrEqual(svg.r + 0.5)
      expect(label.t, label.text).toBeGreaterThanOrEqual(svg.t - 0.5)
      expect(label.b, label.text).toBeLessThanOrEqual(svg.b + 0.5)
    }
  })

  test('the arrowed node has a visible outline and Escape lets go', async () => {
    const page = await open()
    const svg = `${CARD} svg.ts-chart`
    await page.raw.focus(svg)
    await page.raw.keyboard.press('ArrowRight')
    const ring = `${svg} rect[data-ts-key$=":ring"]`
    await page.raw.waitForSelector(ring)
    // The tooltip follows the arrowed node: two steps right of the total is the second column's node.
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.waitForFunction(() =>
      document.querySelector('.ts-chart-tooltip')?.textContent?.includes('Payments'),
    )
    const outline = await page.raw.evaluate((selector) => {
      const style = getComputedStyle(document.querySelector(selector)!)
      return { stroke: style.stroke, width: parseFloat(style.strokeWidth) }
    }, ring)
    expect(outline.stroke).not.toBe('none')
    expect(outline.width).toBeGreaterThanOrEqual(2)
    await page.raw.keyboard.press('Escape')
    await page.raw.waitForSelector(ring, { state: 'detached' })
  })

  test('no node is drawn under 4 px', async () => {
    const page = await open()
    const { nodes } = await probe(page)
    for (const node of nodes) expect(node.b - node.t, node.key).toBeGreaterThanOrEqual(3.95)
  })
})
