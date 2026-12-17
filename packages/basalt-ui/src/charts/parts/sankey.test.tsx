import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../focus'
import { Sankey, sankeyModel, sankeyPaths, sankeyStep, wrapLabel } from './sankey'
import type { SankeyProps } from './sankey'

type Stage = { id: string; name: string; tone?: 'good' | 'bad' }
type Flow = { from: string; to: string; n: number }
const NODES: readonly Stage[] = [
  { id: 'all', name: 'All items', tone: 'good' },
  { id: 'open', name: 'Open', tone: 'good' },
  { id: 'parked', name: 'Parked', tone: 'bad' },
  { id: 'login', name: 'Login', tone: 'good' },
  { id: 'billing', name: 'Billing', tone: 'good' },
  { id: 'search', name: 'Search', tone: 'bad' },
]
const FLOWS: readonly Flow[] = [
  { from: 'all', to: 'open', n: 60 },
  { from: 'all', to: 'parked', n: 30 },
  { from: 'open', to: 'login', n: 40 },
  { from: 'open', to: 'billing', n: 20 },
  { from: 'parked', to: 'search', n: 30 },
  { from: 'parked', to: 'billing', n: 0 },
  { from: 'open', to: 'search', n: -5 },
]
const nodeId = (n: Stage): string => n.id
const nodeName = (n: Stage): string => n.name
const source = (l: Flow): string => l.from
const target = (l: Flow): string => l.to
const value = (l: Flow): number => l.n

let root: ReturnType<typeof createRoot> | undefined
afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

const settle = () => act(async () => new Promise((r) => setTimeout(r, 30)))

async function mount(node: ReactElement): Promise<HTMLElement> {
  const el = document.createElement('div')
  // A stilled subtree does not tween, so the scene is final at once.
  el.dataset['motion'] = 'reduced'
  document.body.append(el)
  root = createRoot(el)
  await act(async () => root?.render(node))
  await settle()
  return el
}

function chart(props: Partial<SankeyProps<Stage, Flow>> = {}): ReactElement {
  return (
    <Sankey
      label="Items by stage"
      nodes={NODES}
      links={FLOWS}
      nodeId={nodeId}
      nodeName={nodeName}
      source={source}
      target={target}
      value={value}
      height={400}
      {...(props as object)}
    />
  )
}

const svg = (el: HTMLElement) => el.querySelector('svg') as SVGSVGElement
const nodeRects = (el: HTMLElement) => [...el.querySelectorAll('rect[data-ts-key*=":node:"]')]
const flowPaths = (el: HTMLElement) => [...el.querySelectorAll('[data-ts-key*="flows"]')]
const press = async (target: Element, key: string) => {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
  await settle()
}

const point = (target: Element, clientX: number, clientY: number) =>
  act(async () => {
    target.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, clientX, clientY, pointerType: 'mouse' }),
    )
  })
const tooltip = () => document.querySelector('.ts-chart-tooltip')?.textContent ?? ''
const tone = (n: Stage) =>
  n.tone === 'bad'
    ? { light: 'var(--basalt-bad)', dark: 'var(--basalt-bad)' }
    : { light: 'var(--basalt-good)', dark: 'var(--basalt-good)' }

/** The centre of a node's rect, where a pointer reads that node. */
const centreOf = (el: HTMLElement, id: string): [number, number] => {
  const rect = nodeRects(el).find((r) => r.getAttribute('data-ts-key')?.endsWith(`:${id}`))!
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((a) => Number(rect.getAttribute(a)))
  return [x! + w! / 2, y! + h! / 2]
}

describe('Sankey', () => {
  test('one node per id and one link per positive value', async () => {
    const el = await mount(chart())
    expect(nodeRects(el)).toHaveLength(NODES.length)
    expect(flowPaths(el).filter((p) => p.tagName === 'path')).toHaveLength(5)
    expect([...el.querySelectorAll('svg text')].map((t) => t.textContent)).toContain('All items 90')
  })

  test('zero and negative values draw no link', async () => {
    const el = await mount(chart())
    const keys = flowPaths(el).map((p) => p.getAttribute('data-ts-key') ?? '')
    expect(keys.some((k) => k.includes('parked') && k.includes('billing'))).toBe(false)
    expect(keys.some((k) => k.includes('open') && k.includes('search'))).toBe(false)
    const model = sankeyModel({ nodes: NODES, links: FLOWS, nodeId, source, target, value })
    expect(model.out.flat()).toHaveLength(5)
  })

  test('a per-node color is used and no hex is written', async () => {
    const el = await mount(chart({ color: tone }))
    const fills = nodeRects(el).map((r) => r.getAttribute('fill') ?? '')
    expect(fills.filter((f) => f.includes('--basalt-good'))).toHaveLength(4)
    expect(fills.filter((f) => f.includes('--basalt-bad'))).toHaveLength(2)
    // A flow takes the color of its target node: parked and search are bad, the rest good.
    const strokes = flowPaths(el)
      .filter((p) => p.tagName === 'path')
      .map((p) => p.getAttribute('stroke') ?? '')
    expect(strokes.filter((s) => s.includes('--basalt-bad'))).toHaveLength(2)
    expect(strokes.filter((s) => s.includes('--basalt-good'))).toHaveLength(3)
    expect(svg(el).outerHTML).not.toMatch(/(fill|stroke)="#[0-9a-f]{3,8}"/i)
  })

  test('loading phase shows the placeholder, empty shows its cause', async () => {
    const loading = await mount(chart({ phase: 'loading' }))
    expect(nodeRects(loading)).toHaveLength(0)
    expect(loading.innerHTML).toContain('Loading chart')
    act(() => root?.unmount())
    const none = await mount(
      chart({ nodes: [], links: [], empty: { cause: 'No items this week.' } }),
    )
    expect(nodeRects(none)).toHaveLength(0)
    expect(none.textContent).toContain('No items this week')
  })

  test('node and link tooltip rows come after the value row', async () => {
    const el = await mount(
      chart({
        tooltip: {
          valueLabel: 'Items',
          nodeRows: (n) => [{ label: 'Tone', value: n.tone ?? '' }],
          linkRows: (l) => [{ label: 'Via', value: l.from }],
        },
      }),
    )
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    expect(tooltip()).toMatch(/All items.*Items.*90.*Tone.*good/s)
    // Between the first two columns, on the ribbon from All to Open.
    const [ax] = centreOf(el, 'all')
    const [bx] = centreOf(el, 'open')
    const [, ay] = centreOf(el, 'all')
    await point(svg(el), (ax! + bx!) / 2, ay! - 40)
    expect(tooltip()).toMatch(/All items to Open.*Items.*60.*Share of source.*67%.*Via.*all/s)
  })

  test('ArrowRight follows the largest outgoing link and ArrowDown steps within the column', async () => {
    const seen: { id: string | null } = { id: null }
    function Probe() {
      const focus = useChartFocus(NODES, { announce: (d) => `${d.name}, 1` })
      seen.id = focus.datum?.id ?? null
      return chart({ focus })
    }
    const el = await mount(<Probe />)
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    expect(seen.id).toBe('all')
    await press(svg(el), 'ArrowRight')
    expect(seen.id).toBe('open')
    await press(svg(el), 'ArrowRight')
    expect(seen.id).toBe('login')
    expect(el.querySelector('[data-chart-focus-live]')?.textContent).toBe('Login, 1')
    await press(svg(el), 'ArrowDown')
    expect(seen.id).toBe('billing')
    await press(svg(el), 'ArrowLeft')
    expect(seen.id).toBe('open')
    await press(svg(el), 'ArrowDown')
    expect(seen.id).toBe('parked')
    await press(svg(el), 'ArrowUp')
    expect(seen.id).toBe('open')
    await press(svg(el), 'ArrowRight')
    await press(svg(el), 'End')
    expect(seen.id).toBe('search')
    await press(svg(el), 'Home')
    expect(seen.id).toBe('login')
    expect(el.querySelectorAll('rect[data-ts-key$=":ring"]')).toHaveLength(1)
    await press(svg(el), 'Escape')
    expect(seen.id).toBeNull()
    expect(el.querySelectorAll('rect[data-ts-key$=":ring"]')).toHaveLength(0)
  })

  test('pointing at a node focuses it and dims the links off its paths', async () => {
    const seen: { id: string | null } = { id: null }
    function Probe() {
      const focus = useChartFocus(NODES, { announce: (d) => d.name })
      seen.id = focus.datum?.id ?? null
      return chart({ focus, color: tone })
    }
    const el = await mount(<Probe />)
    const [x, y] = centreOf(el, 'parked')
    await point(svg(el), x!, y!)
    expect(seen.id).toBe('parked')
    const alphas = flowPaths(el)
      .filter((p) => p.tagName === 'path')
      .map((p) => [p.getAttribute('data-ts-key') ?? '', p.getAttribute('stroke') ?? ''] as const)
    const on = alphas.filter(([k]) => k.includes('parked'))
    const off = alphas.filter(([k]) => !k.includes('parked'))
    expect(on).toHaveLength(2)
    expect(on.every(([, s]) => s.includes(' 50%'))).toBe(true)
    expect(off).toHaveLength(3)
    expect(off.every(([, s]) => s.includes(' 15%'))).toBe(true)
    const dimmed = nodeRects(el).filter((r) => r.getAttribute('fill')?.includes(' 50%'))
    expect(dimmed).toHaveLength(3)
    expect(el.querySelectorAll('rect[data-ts-key$=":ring"]')).toHaveLength(1)
  })

  test('Escape with nothing focused is left to the dialog around the chart', async () => {
    const el = await mount(chart())
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    await act(async () => {
      svg(el).dispatchEvent(key)
    })
    expect(key.defaultPrevented).toBe(false)
  })

  test('label becomes the accessible name', async () => {
    const el = await mount(chart())
    expect(svg(el).getAttribute('aria-label')).toBe('Items by stage')
    expect(el.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
  })
})

describe('the graph the keys and paths read', () => {
  const model = sankeyModel({ nodes: NODES, links: FLOWS, nodeId, source, target, value })

  test('columns are the longest path from a start, in input order', () => {
    expect(model.depth).toEqual([0, 1, 1, 2, 2, 2])
    expect(model.columns.map((c) => c.map((i) => NODES[i]!.id))).toEqual([
      ['all'],
      ['open', 'parked'],
      ['login', 'billing', 'search'],
    ])
    expect(model.value).toEqual([90, 60, 30, 40, 20, 30])
  })

  test('paths run up to the first column and down to the last', () => {
    const paths = sankeyPaths(model, 4)
    expect([...paths.nodes].map((i) => NODES[i]!.id).toSorted()).toEqual(['all', 'billing', 'open'])
    expect(paths.links.size).toBe(2)
  })

  test('a key steps along the largest flow and clamps at the ends', () => {
    expect(sankeyStep(model, 'ArrowDown', null)).toBe(0)
    expect(sankeyStep(model, 'ArrowRight', 0)).toBe(1)
    expect(sankeyStep(model, 'ArrowRight', 5)).toBe(5)
    expect(sankeyStep(model, 'ArrowLeft', 5)).toBe(2)
    expect(sankeyStep(model, 'ArrowDown', 5)).toBe(5)
    expect(sankeyStep(model, 'Tab', 5)).toBeUndefined()
    expect(sankeyStep(model, 'Escape', 5)).toBeNull()
  })

  test('a label wraps after a space at most twice and is dropped when a word will not fit', () => {
    expect(wrapLabel('Open 60', 200, 12)).toEqual(['Open 60'])
    expect(
      wrapLabel('Checkout errors in the payment form 412', 130, 12)?.length,
    ).toBeLessThanOrEqual(3)
    expect(wrapLabel('Checkout errors in the payment form 412', 130, 12)).toBeDefined()
    expect(wrapLabel('Checkout errors in the payment form 412', 40, 12)).toBeUndefined()
    expect(wrapLabel('Internationalisation 12', 20, 12)).toBeUndefined()
  })
})
