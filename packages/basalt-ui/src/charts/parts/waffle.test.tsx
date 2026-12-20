import { afterEach, describe, expect, test } from 'bun:test'
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../focus'
import { Waffle, wafflePaints } from './waffle'
import type { WaffleProps } from './waffle'

type Part = { key: string; label: string; n: number }
const DATA: readonly Part[] = [
  { key: 'a', label: 'Direct', n: 40.4 },
  { key: 'b', label: 'Search', n: 30.3 },
  { key: 'c', label: 'Referral', n: 29.3 },
]
const SIX: readonly Part[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((key) => ({
  key,
  label: key.toUpperCase(),
  n: 10,
}))
const id = (d: Part): string => d.key
const name = (d: Part): string => d.label
const value = (d: Part): number => d.n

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

function chart(props: Partial<WaffleProps<Part>> = {}): ReactElement {
  return (
    <Waffle
      label="Visits by source"
      data={DATA}
      id={id}
      name={name}
      value={value}
      height={400}
      {...(props as object)}
    />
  )
}

const cells = (el: HTMLElement) => [...el.querySelectorAll('[data-ts-key*=":unit:"]')]
const cellsOf = (el: HTMLElement, key: string) =>
  cells(el).filter((c) => c.getAttribute('data-ts-key')?.includes(`${key}:unit:`))
const attr = (nodes: Element[], key: string) => [...new Set(nodes.map((n) => n.getAttribute(key)))]
const spoken = (el: HTMLElement) => el.querySelector('svg')?.getAttribute('aria-label') ?? ''
const legend = (el: HTMLElement) =>
  el.querySelector('[data-basalt-chart-legend]')?.textContent ?? ''

describe('Waffle', () => {
  test('a hundred cells, allocated by the engine cumulative rounding', async () => {
    const el = await mount(chart({ unit: 1, columns: 10 }))
    expect(cells(el)).toHaveLength(100)
    expect([cellsOf(el, 'a'), cellsOf(el, 'b'), cellsOf(el, 'c')].map((c) => c.length)).toEqual([
      40, 31, 29,
    ])
  })

  test('a cell is a hundredth of the total by default', async () => {
    const el = await mount(chart({ data: DATA.map((d) => ({ ...d, n: d.n * 7 })) }))
    expect(cells(el)).toHaveLength(100)
  })

  test('the first category takes the first series token and no hex is written', async () => {
    const el = await mount(chart())
    expect(attr(cellsOf(el, 'a'), 'fill')).toEqual(['var(--basalt-chart-1)'])
    expect(attr(cellsOf(el, 'b'), 'fill')).toEqual(['var(--basalt-chart-2)'])
    expect(el.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b/i)
  })

  test('accent moves the first series token, null leaves every category neutral', () => {
    const ids = DATA.map(id)
    expect(wafflePaints(ids, 'b').get('b')?.color).toBe('var(--basalt-chart-1)')
    expect(wafflePaints(ids, 'b').get('a')?.color).toBe('var(--basalt-chart-2)')
    for (const paint of wafflePaints(ids, null).values()) expect(paint.color).toContain('color-mix')
  })

  test('neutrals alternate solid and framed cells', async () => {
    const el = await mount(chart({ data: SIX }))
    // a is the accent, b to d the next series colors, e to h the neutrals.
    const neutrals = ['e', 'f', 'g', 'h'].map((key) => cellsOf(el, key))
    expect(neutrals.map((c) => attr(c, 'fill')[0] === 'transparent')).toEqual([
      false,
      true,
      false,
      true,
    ])
    expect(attr(neutrals[0]!, 'fill')[0]).toContain('var(--basalt-ink) 40%')
    expect(attr(neutrals[1]!, 'stroke')[0]).toContain('var(--basalt-ink) 60%')
    expect(attr(neutrals[2]!, 'fill')[0]).toContain('var(--basalt-ink) 30%')
    expect(attr(neutrals[3]!, 'stroke')[0]).toContain('var(--basalt-ink) 40%')
    expect(attr(cellsOf(el, 'd'), 'fill')).toEqual(['var(--basalt-chart-4)'])
  })

  test('a zero or negative value draws nothing and stays in the legend', async () => {
    const el = await mount(
      chart({
        data: [...DATA, { key: 'z', label: 'Zero', n: 0 }, { key: 'm', label: 'Minus', n: -5 }],
      }),
    )
    expect(cells(el)).toHaveLength(100)
    expect(cellsOf(el, 'z')).toHaveLength(0)
    expect(cellsOf(el, 'm')).toHaveLength(0)
    expect(legend(el)).toContain('Zero0%')
    expect(spoken(el)).toContain('Minus 0%')
  })

  test('empty data prints the empty state, a stated cause its own line', async () => {
    const el = await mount(chart({ data: [] }))
    expect(el.textContent).toContain('Nothing plotted in this range')
    expect(cells(el)).toHaveLength(0)
    await act(async () => root?.render(chart({ data: [], empty: { cause: 'No visits yet' } })))
    expect(el.textContent).toContain('No visits yet')
  })

  test('the spoken name lists every category with its share', async () => {
    const el = await mount(chart())
    expect(spoken(el)).toBe('Visits by source: Direct 40%, Search 30%, and Referral 29%')
    expect(legend(el)).toBe('Direct40%Search30%Referral29%')
  })

  test('Escape lets go without reaching what holds the chart, and passes with nothing focused', async () => {
    let escapes = 0
    const el = await mount(
      <div role="presentation" onKeyDown={(event) => (escapes += event.key === 'Escape' ? 1 : 0)}>
        {chart()}
      </div>,
    )
    const svg = el.querySelector('svg') as SVGSVGElement
    const escape = async () => {
      await act(async () => {
        svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
      await settle()
    }
    await act(async () => svg.focus())
    await settle()
    await escape()
    expect(escapes).toBe(0)
    await escape()
    expect(escapes).toBe(1)
  })

  test('arrow keys step one category at a time, the rest dims and Escape lets go', async () => {
    let focused: Part | null = null
    function Probe(): ReactElement {
      const focus = useChartFocus(DATA, { announce: name })
      focused = focus.datum
      return chart({ focus })
    }
    const el = await mount(<Probe />)
    const svg = el.querySelector('svg') as SVGSVGElement
    await act(async () => svg.focus())
    await settle()
    const first = focused as Part | null
    expect(first).not.toBeNull()
    expect(cellsOf(el, first!.key)[0]?.getAttribute('fill')).not.toContain('transparent)')
    const other = DATA.find((d) => d !== first)!
    expect(cellsOf(el, other.key)[0]?.getAttribute('fill')).toContain('transparent)')
    await act(async () => {
      svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    })
    await settle()
    expect(focused).not.toBe(first)
    await act(async () => {
      svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await settle()
    expect(focused).toBeNull()
  })
})
