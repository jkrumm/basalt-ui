import { afterEach, describe, expect, test } from 'bun:test'
import { act, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { useChartFocus } from '../focus'
import type { ChartFocus } from '../contract'
import { Treemap, treemapSelection } from './treemap'
import type { TreemapProps } from './treemap'
import { fitLabel, fitLines, textWidth, treemapRows, wrapName } from './treemap-layout'

type Item = { id: string; team: string; count: number | null }
const ITEMS: readonly Item[] = [
  { id: 'alpha', team: 'one', count: 10 },
  { id: 'bravo', team: 'two', count: 40 },
  { id: 'charlie', team: 'one', count: 20 },
  { id: 'none', team: 'two', count: null },
  { id: 'zero', team: 'two', count: 0 },
  { id: 'negative', team: 'one', count: -5 },
]
const id = (d: Item): string => d.id
const count = (d: Item): number | null => d.count
const team = (d: Item): string => d.team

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

function chart(props: Partial<TreemapProps<Item>> = {}): ReactElement {
  return (
    <Treemap
      label="Items by count"
      data={ITEMS}
      id={id}
      name={id}
      value={count}
      height={400}
      {...(props as object)}
    />
  )
}

const tiles = (el: HTMLElement) => [
  ...el.querySelectorAll<SVGRectElement>(
    'rect[data-ts-key^="basalt-treemap:node"]:not([data-ts-key$=":ring"])',
  ),
]
const texts = (el: HTMLElement) => [...el.querySelectorAll('svg text')].map((t) => t.textContent)
const svg = (el: HTMLElement) => el.querySelector('svg') as SVGSVGElement
const press = async (target: Element, key: string) => {
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
  await settle()
}
const tooltip = () => document.querySelector('.ts-chart-tooltip')?.textContent ?? ''

describe('Treemap selection', () => {
  const rows = treemapRows(ITEMS, { id, parent: team, name: id, value: count })
  const rowOf = (key: string) => rows.find((r) => r.key === key)!
  const pointOf = (key: string) => ({ datum: { data: rowOf(key), value: 1 } }) as never

  test('a click or Enter on a tile proposes its datum, a blank click proposes null', () => {
    const calls: (Item | null)[] = []
    const held = ITEMS[1]!
    const controller = treemapSelection(rows, { selected: held, onSelect: (d) => calls.push(d) })
    controller.change(pointOf('tile:charlie'), 'pointer')
    controller.change(pointOf('tile:alpha'), 'keyboard')
    controller.change(null, 'pointer')
    expect(calls).toEqual([ITEMS[2]!, ITEMS[0]!, null])
  })

  test('a group and the root are not selectable, the held datum is the selected key', () => {
    const controller = treemapSelection(rows, { selected: ITEMS[1]!, onSelect: () => {} })
    expect(
      controller.key(rowOf('root') as never, { point: pointOf('root') } as never),
    ).toBeUndefined()
    expect(controller.matches(pointOf('tile:bravo'))).toBe(true)
    expect(controller.matches(pointOf('tile:alpha'))).toBe(false)
  })

  test('Enter on an arrowed tile reaches onSelect through the chart, and mounting proposes nothing', async () => {
    const calls: (Item | null)[] = []
    const selection = { selected: null, onSelect: (d: Item | null) => calls.push(d) }
    const el = await mount(chart({ selection }))
    expect(tiles(el)).toHaveLength(3)
    expect(calls).toEqual([])
    await act(async () => {
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    await press(svg(el), 'ArrowRight')
    await press(svg(el), 'Enter')
    expect(calls.map((d) => d?.id)).toEqual(['charlie'])
  })
})

describe('Treemap', () => {
  test('one tile per positive value', async () => {
    const el = await mount(chart())
    expect(tiles(el)).toHaveLength(3)
    expect(texts(el)).toContain('bravo')
  })

  test('zero, negative and null values draw no tile', async () => {
    const el = await mount(chart())
    for (const name of ['none', 'zero', 'negative']) expect(texts(el)).not.toContain(name)
    const rows = treemapRows(ITEMS, { id, parent: undefined, name: id, value: count })
    expect(rows.map((r) => r.key)).toEqual(['root', 'tile:alpha', 'tile:bravo', 'tile:charlie'])
  })

  test('a per-tile color is used and no hex is written', async () => {
    const color = (d: Item) =>
      d.team === 'one'
        ? { light: 'var(--basalt-good)', dark: 'var(--basalt-good)' }
        : { light: 'var(--basalt-bad)', dark: 'var(--basalt-bad)' }
    const el = await mount(chart({ color }))
    const fills = tiles(el).map((t) => t.getAttribute('fill'))
    expect(fills.filter((f) => f?.includes('--basalt-good'))).toHaveLength(2)
    expect(fills.filter((f) => f?.includes('--basalt-bad'))).toHaveLength(1)
    expect(svg(el).outerHTML).not.toMatch(/(fill|stroke)="#[0-9a-f]{3,8}"/i)
  })

  test('loading phase shows the placeholder, empty shows its cause', async () => {
    const loading = await mount(chart({ phase: 'loading' }))
    expect(tiles(loading)).toHaveLength(0)
    expect(loading.innerHTML).toContain('Loading chart')
    act(() => root?.unmount())
    const none = await mount(chart({ data: [], empty: { cause: 'No items this week.' } }))
    expect(tiles(none)).toHaveLength(0)
    expect(none.textContent).toContain('No items this week')
  })

  test('tooltip rows come from rows(d) after the value row', async () => {
    const el = await mount(
      chart({
        tooltip: { valueLabel: 'Open', rows: (d) => [{ label: 'Team', value: d.team }] },
      }),
    )
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    expect(tooltip()).toMatch(/bravo.*Open.*40.*Team.*two/s)
  })

  test('ArrowRight moves the focus to the next tile in value order and Home goes to the first', async () => {
    const seen: { id: string | null } = { id: null }
    function Probe() {
      const focus = useChartFocus(ITEMS, { announce: (d) => `${d.id}, ${d.count}` })
      seen.id = focus.datum?.id ?? null
      return chart({ focus })
    }
    const el = await mount(<Probe />)
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    expect(seen.id).toBe('bravo')
    await press(svg(el), 'ArrowRight')
    expect(seen.id).toBe('charlie')
    expect(el.querySelector('[data-chart-focus-live]')?.textContent).toBe('charlie, 20')
    await press(svg(el), 'ArrowDown')
    expect(seen.id).toBe('alpha')
    await press(svg(el), 'Home')
    expect(seen.id).toBe('bravo')
    await press(svg(el), 'End')
    expect(seen.id).toBe('alpha')
    await press(svg(el), 'ArrowUp')
    expect(seen.id).toBe('charlie')
    expect(el.querySelectorAll('[data-ts-key$=":ring"]')).toHaveLength(1)
    const dimmed = tiles(el).filter((t) => t.getAttribute('fill-opacity') === '0.5')
    expect(dimmed).toHaveLength(2)
    await press(svg(el), 'Escape')
    expect(seen.id).toBeNull()
  })

  test('Escape on a focused tile stops at the chart; with nothing focused it reaches the parent', async () => {
    const reached: string[] = []
    function Probe() {
      const focus = useChartFocus(ITEMS, { announce: (d) => `${d.id}, ${d.count}` })
      return (
        <div
          role="presentation"
          onKeyDown={(e) => {
            reached.push(e.key)
          }}
        >
          {chart({ focus })}
        </div>
      )
    }
    const el = await mount(<Probe />)
    await press(svg(el), 'Escape')
    expect(reached).toEqual(['Escape'])
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    await press(svg(el), 'ArrowRight')
    expect(el.querySelectorAll('[data-ts-key$=":ring"]')).toHaveLength(1)
    reached.length = 0
    await press(svg(el), 'Escape')
    expect(reached).toEqual([])
  })

  test('label becomes the accessible name', async () => {
    const el = await mount(chart())
    expect(svg(el).getAttribute('aria-label')).toBe('Items by count')
    expect(el.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
  })

  test('two levels through parent draw leaves only, grouped by parent', async () => {
    const el = await mount(chart({ parent: team }))
    expect(tiles(el)).toHaveLength(3)
    const headers = [...el.querySelectorAll('[data-ts-key*=":header"]')].map((n) => n.textContent)
    expect(headers).toEqual(['two', '40', 'one', '30'])
    const linked = treemapRows(
      [
        { id: 'group', team: '', count: 99 },
        { id: 'child', team: 'group', count: 1 },
      ],
      { id, parent: (d) => d.team || null, name: (d) => d.id.toUpperCase(), value: count },
    )
    expect(linked.map((r) => [r.key, r.parent, r.name])).toEqual([
      ['root', null, ''],
      ['group:group', 'root', 'GROUP'],
      ['tile:child', 'group:group', 'CHILD'],
    ])
  })

  test('a shade colors the ramp, legends it and adds its tooltip row', async () => {
    const shade = { value: (d: Item) => d.count, label: 'Days open' }
    const el = await mount(chart({ shade }))
    expect(tiles(el)).toHaveLength(3)
    const levels = tiles(el).map((t) => Number(t.getAttribute('fill-opacity')))
    expect(Math.max(...levels)).toBe(1)
    expect(Math.min(...levels)).toBeLessThan(1)
    expect(texts(el)).toContain('Days open')
  })

  test('a long tail in a group and an extreme ratio still paint every tile', async () => {
    const tail = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, team: 'tail', count: 1 }))
    const big = [
      { id: 'alpha', team: 'one', count: 5000 },
      { id: 'bravo', team: 'two', count: 4000 },
    ]
    const painted = async (data: readonly Item[], parent?: (d: Item) => string) => {
      const el = await mount(chart({ data, ...(parent && { parent }) }))
      const rects = tiles(el).map((t) => [
        Number(t.getAttribute('width')),
        Number(t.getAttribute('height')),
      ])
      act(() => root?.unmount())
      expect(rects).toHaveLength(data.length)
      for (const [width, height] of rects)
        expect(Math.min(width!, height!)).toBeGreaterThanOrEqual(4)
    }
    await painted([...big, ...tail], team)
    await painted([
      { id: 'alpha', team: 'one', count: 10000 },
      { id: 'bravo', team: 'one', count: 1 },
    ])
  })

  test('an arrow key on a tile scrolls its row into view', async () => {
    const box = (top: number): DOMRect => ({ top, bottom: top + 10, left: 0, right: 10 }) as DOMRect
    function Probe() {
      const focus = useChartFocus(ITEMS, { announce: (d) => d.id })
      return (
        <>
          {chart({ focus })}
          <div
            data-testid="rows"
            style={{ overflowY: 'auto' }}
            ref={(el) => {
              if (el === null) return
              Object.defineProperty(el, 'scrollHeight', { value: 100, configurable: true })
              Object.defineProperty(el, 'clientHeight', { value: 10, configurable: true })
              el.getBoundingClientRect = () => box(0)
            }}
          >
            {ITEMS.map((d, i) => (
              <span
                key={d.id}
                {...focus.item(i)}
                ref={(el) => {
                  focus.item(i).ref(el)
                  if (el === null) return
                  el.getBoundingClientRect = () => box(50)
                  // happy-dom draws no box, and a mark with none is never scrolled to.
                  el.getClientRects = () => [box(50)] as unknown as DOMRectList
                }}
              />
            ))}
          </div>
        </>
      )
    }
    const el = await mount(<Probe />)
    const rows = el.querySelector('[data-testid="rows"]') as HTMLElement
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    // A pointer over the chart drops the key flag focus set: the arrow key alone must set it.
    await act(async () => {
      svg(el).dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))
    })
    await press(svg(el), 'ArrowRight')
    expect(rows.scrollTop).toBeGreaterThan(0)
  })

  test('rebuilt data keeps the arrowed tile ringed and leaves a row focus alone', async () => {
    let hold: ((index: number) => void) | undefined
    let rebuild: (() => void) | undefined
    let seen: ChartFocus<Item> | undefined
    function Probe() {
      const [round, setRound] = useState(0)
      const data = ITEMS.map((d) => ({ ...d }))
      const focus = useChartFocus(data, { announce: (d) => d.id })
      seen = focus
      hold = focus.set
      rebuild = () => setRound(round + 1)
      return chart({ data, focus })
    }
    const el = await mount(<Probe />)
    await act(async () => {
      svg(el).focus()
      svg(el).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    await act(async () => hold?.(0))
    await settle()
    await act(async () => rebuild?.())
    await settle()
    expect(seen?.datum?.id).toBe('alpha')

    act(() => root?.unmount())
    const own = await mount(chart())
    await act(async () => {
      svg(own).focus()
      svg(own).dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await settle()
    await act(async () => root?.render(chart({ data: ITEMS.map((d) => ({ ...d })) })))
    await settle()
    expect(own.querySelectorAll('[data-ts-key$=":ring"]')).toHaveLength(1)
  })

  test('a label drops its last lines as the tile shrinks, never cutting text', () => {
    const lines = [
      { text: 'Payments', size: 12, weight: 600 },
      { text: '40', size: 11, weight: 400 },
    ]
    expect(fitLines(lines, 100, 40)).toHaveLength(2)
    expect(fitLines(lines, 100, 20)).toHaveLength(1)
    expect(fitLines(lines, 20, 40)).toHaveLength(0)
  })

  describe('a long name', () => {
    const name = { text: 'SF_APPLICATION_ID_MISSING', size: 12, weight: 600 }
    const count = { text: '12', size: 11, weight: 400 }
    const note = { text: 'two weeks old', size: 11, weight: 400 }
    const at = (text: string) => textWidth({ ...name, text })
    const texts = (lines: readonly { text: string }[]) => lines.map((l) => l.text)

    test('wraps after an underscore, a dot and a space, never inside a word', () => {
      const room = at('SF_APPLICATION_ID_') + 1
      expect(texts(wrapName(name, room)!)).toEqual(['SF_APPLICATION_ID_', 'MISSING'])
      const three = Math.max(at('SF_'), at('APPLICATION_'), at('ID_MISSING')) + 1
      expect(texts(wrapName(name, three)!)).toEqual(['SF_', 'APPLICATION_', 'ID_MISSING'])
      expect(texts(wrapName({ ...name, text: 'orders.total count' }, at('orders.') + 1)!)).toEqual([
        'orders.',
        'total',
        'count',
      ])
      expect(texts(wrapName(name, at(name.text) + 1)!)).toEqual([name.text])
    })

    test('a piece wider than the box leaves the name blank', () => {
      expect(wrapName(name, at('APPLICATION_') - 1)).toBeUndefined()
    })

    test('the label shrinks to the name alone, then the count alone, then nothing', () => {
      const width = at('SF_APPLICATION_ID_') + 1
      const tall = (lines: number) => lines * 16 + 1
      expect(texts(fitLabel(name, [count, note], width, tall(4)))).toEqual([
        'SF_APPLICATION_ID_',
        'MISSING',
        '12',
        'two weeks old',
      ])
      expect(texts(fitLabel(name, [count, note], width, tall(3)))).toEqual([
        'SF_APPLICATION_ID_',
        'MISSING',
        '12',
      ])
      expect(texts(fitLabel(name, [count, note], width, tall(2)))).toEqual([
        'SF_APPLICATION_ID_',
        'MISSING',
      ])
      expect(texts(fitLabel(name, [count, note], width, tall(1)))).toEqual(['12'])
      expect(fitLabel(name, [count, note], width, 10)).toEqual([])
      expect(texts(fitLabel(name, [count, note], at('APPLICATION_') - 1, tall(4)))).toEqual(['12'])
    })

    test('a line after the name that is wider than the box is dropped, not drawn past it', () => {
      const ops = { text: 'Ops', size: 12, weight: 600 }
      const wide = { text: '1,204 items waiting for review', size: 11, weight: 400 }
      const room = textWidth(ops) + 1
      expect(texts(fitLabel(ops, [wide, count], room, 100))).toEqual(['Ops'])
      expect(texts(fitLabel(ops, [count, wide], room, 100))).toEqual(['Ops', '12'])
    })
  })
})
