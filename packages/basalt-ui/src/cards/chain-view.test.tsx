/**
 * `ChainView`: one node per record placed by the layout, an edge per known blocker drawn as blocks
 * or done, the warn outline on a node waiting on an open blocker, a node's waits named for a reader,
 * the narrow nested list, and a focus shared with a list of the same records.
 */
import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import type { ReactElement } from 'react'
import { useChartFocus } from '../charts/focus'
import { installLayoutDoubles, restoreLayoutDoubles, resizeTo } from '../page/page.test-support'
import { ChainView } from './chain-view'
import type { ChainViewProps } from './chain-view'

type Task = { id: string; title: string; done: boolean; waitsOn: string[] }

const TASKS: Task[] = [
  { id: 'a', title: 'Provision', done: true, waitsOn: [] },
  { id: 'b', title: 'Network', done: false, waitsOn: ['a'] },
  { id: 'c', title: 'Export', done: false, waitsOn: ['a'] },
  { id: 'd', title: 'Backfill', done: false, waitsOn: ['b', 'c', 'ghost'] },
]

afterEach(cleanup)

const props = (over: Partial<ChainViewProps<Task>> = {}): ChainViewProps<Task> => ({
  label: 'Plan',
  nodes: TASKS,
  getId: (t) => t.id,
  waitsOn: (t) => t.waitsOn,
  face: (t) => ({ title: t.title, sub: t.id, done: t.done }),
  ...over,
})

const graph = (root: HTMLElement): HTMLElement =>
  root.querySelector<HTMLElement>('[data-slot="chain-graph"]')!
const node = (root: HTMLElement, id: string): HTMLElement =>
  graph(root).querySelector<HTMLElement>(`[data-slot="chain-node"][data-id="${id}"]`)!

const Icon = (): ReactElement => <svg data-record-icon="" />

function ReversedFocus(): ReactElement {
  // The focus items run in another order than the nodes: the chain maps them by id.
  const focus = useChartFocus(TASKS.toReversed(), { announce: (t) => t.title })
  return (
    <div data-index={focus.index}>
      <ChainView {...props({ focus })} />
    </div>
  )
}

describe('ChainView node titles', () => {
  test('a long title is one line marked as a meant cut, its full text in title', () => {
    const long = 'Backfill the export of every archived ledger row since the migration'
    const { container } = render(
      <ChainView {...props({ nodes: [{ id: 'x', title: long, done: false, waitsOn: [] }] })} />,
    )
    const title = node(container, 'x').querySelector<HTMLElement>('[data-slot="chain-title"]')!
    expect(title.getAttribute('title')).toBe(long)
    expect(title.getAttribute('data-shot-cut')).toBe(
      'a node name is one line; its full text is in title',
    )
  })
})

describe('ChainView', () => {
  test('one node per record and one edge per known blocker, drawn as blocks or done', () => {
    const { container } = render(<ChainView {...props()} />)
    expect(graph(container).querySelectorAll('[data-slot="chain-node"]')).toHaveLength(4)
    const edges = [...graph(container).querySelectorAll('[data-slot="chain-edge"]')]
    // a>b, a>c (done: a is done), b>d, c>d (blocks); the unknown blocker draws nothing.
    expect(edges.map((e) => e.getAttribute('data-state')).toSorted()).toEqual([
      'blocks',
      'blocks',
      'done',
      'done',
    ])
  })

  test('a node waiting on an open blocker is marked blocked; one whose blockers are done is not', () => {
    const { container } = render(<ChainView {...props()} />)
    const blocked = (id: string) => node(container, id).querySelector('[data-blocked]') !== null
    expect(blocked('d')).toBe(true)
    expect(node(container, 'd').querySelector('[data-blocked]')?.className).toContain('border-warn')
    expect(blocked('b')).toBe(false)
    expect(blocked('a')).toBe(false)
  })

  test('a reader hears what a node waits on', () => {
    const { container } = render(<ChainView {...props()} />)
    expect(node(container, 'd').textContent).toContain('Waits on Network, Export')
  })

  test('the narrow list nests each node under its first blocker and names the rest', () => {
    const { container } = render(<ChainView {...props()} />)
    const list = [...container.querySelectorAll<HTMLElement>('[data-slot="chain-list-node"]')]
    expect(list.map((li) => li.getAttribute('data-level'))).toEqual(['1', '2', '3', '2'])
    expect(list[2]?.textContent).toContain('Also waits on Export')
  })

  test('the narrow list names only the open blocker of a node that has a done one too', () => {
    const { container } = render(
      <ChainView
        {...props({
          nodes: [
            { id: 'a', title: 'Provision', done: true, waitsOn: [] },
            { id: 'b', title: 'Network', done: false, waitsOn: [] },
            { id: 'c', title: 'Export', done: false, waitsOn: ['a', 'b'] },
          ],
        })}
      />,
    )
    const exported = [
      ...container.querySelectorAll<HTMLElement>('[data-slot="chain-list-node"]'),
    ].find((li) => li.textContent.includes('Export'))!
    expect(exported.textContent).not.toContain('Provision')
    expect(exported.textContent).toContain('Also waits on Network')
  })

  test('a node activates through onActivate', () => {
    const onActivate = mock(() => undefined)
    const { container } = render(<ChainView {...props({ onActivate })} />)
    fireEvent.click(node(container, 'c').querySelector('button')!)
    expect(onActivate).toHaveBeenCalledWith(TASKS[2])
  })

  test('record faces carry independent links, metadata and state in both layouts', () => {
    const onActivate = mock(() => undefined)
    const { container } = render(
      <ChainView
        {...props({
          nodes: TASKS.slice(0, 2),
          nodeSize: { width: 320, height: 144 },
          onActivate,
          face: (task) => ({
            title: task.title,
            done: task.done,
            planned: task.id === 'b',
            selected: task.id === 'b',
            href: '#record',
            icon: Icon,
            meta: [{ label: 'Console', href: '#project' }, { label: '#4455' }, { label: 'Lead' }],
            reason: { label: 'Not before Monday', icon: Icon },
            age: '3 days ago',
          }),
        })}
      />,
    )
    const record = node(container, 'b')
    const narrow = container.querySelectorAll('[data-slot="chain-list-node"]')[1]!
    for (const card of [record, narrow]) {
      const link = within(card as HTMLElement).getByRole('link', {
        name: 'Network',
        description: 'Not before Monday. 3 days ago. Planned',
      })
      expect(link.getAttribute('href')).toBe('#record')
      const project = card.querySelector('a[href="#project"]')
      expect(link.getAttribute('aria-current')).toBe('true')
      expect(project?.textContent).toBe('Console')
      expect(project?.parentElement?.closest('a')).toBeNull()
      expect(card.querySelector('[data-selected][data-planned]')?.className).toContain(
        'border-dashed',
      )
      expect(card.querySelectorAll('[data-record-icon]')).toHaveLength(2)
      expect(card.textContent).toContain('#4455Lead')
      expect(card.textContent).toContain('Not before Monday3 days ago')
      fireEvent.click(link, { ctrlKey: true })
      fireEvent(link, new MouseEvent('auxclick', { bubbles: true, button: 1 }))
    }
    expect(onActivate).not.toHaveBeenCalled()
    expect(record.style.width).toBe('320px')
    expect(record.style.height).toBe('144px')
    expect(graph(container).querySelector('[data-slot="chain-edge"]')?.getAttribute('d')).toBe(
      'M 320 72 L 384 72',
    )
    expect(container.querySelector('[data-slot="chain-legend"]')?.textContent).toContain('Planned')
  })

  test('a fit request waits for revealed nodes and runs once per key', () => {
    installLayoutDoubles()
    try {
      const fitRequest = { key: 'opened-1', ids: ['c', 'd'] }
      const { container, rerender } = render(
        <ChainView {...props({ nodes: TASKS.slice(0, 2), fitRequest })} />,
      )
      const viewport = graph(container)
      expect(viewport.hasAttribute('data-fitted')).toBe(true)
      rerender(<ChainView {...props({ fitRequest })} />)
      expect(viewport.hasAttribute('data-fitted')).toBe(false)
      fireEvent.keyDown(viewport, { key: '0' })
      resizeTo(900)
      expect(viewport.hasAttribute('data-fitted')).toBe(true)
      rerender(<ChainView {...props({ fitRequest: { ...fitRequest, key: 'opened-2' } })} />)
      expect(viewport.hasAttribute('data-fitted')).toBe(false)
    } finally {
      cleanup()
      restoreLayoutDoubles()
    }
  })

  test('with a shared focus the graph is one tab stop whose Enter activates the focused node; the narrow list stays tabbable', () => {
    const onActivate = mock(() => undefined)
    function Shared(): ReactElement {
      const focus = useChartFocus(TASKS, { announce: (t) => t.title })
      return <ChainView {...props({ focus, onActivate })} />
    }
    const { container } = render(<Shared />)
    const list = graph(container)
    expect(list.tabIndex).toBe(0)
    expect(node(container, 'b').querySelector('button')?.tabIndex).toBe(-1)
    act(() => {
      fireEvent.pointerEnter(node(container, 'c'))
    })
    act(() => {
      fireEvent.keyDown(list, { key: 'Enter' })
    })
    expect(onActivate).toHaveBeenCalledWith(TASKS[2])
    const narrow = [
      ...container.querySelectorAll<HTMLButtonElement>('[data-slot="chain-list"] button'),
    ]
    expect(narrow.length).toBe(4)
    for (const button of narrow) expect(button.tabIndex).toBe(0)
  })

  test('a shared focus marks the node, dims the edges that do not touch it, and a node sets it', () => {
    const { container } = render(<ReversedFocus />)
    act(() => {
      fireEvent.pointerEnter(node(container, 'b'))
    })
    expect(container.firstElementChild?.getAttribute('data-index')).toBe('2')
    expect(node(container, 'b').hasAttribute('data-focused')).toBe(true)
    const lit = [...graph(container).querySelectorAll('[data-slot="chain-edge"]')].filter(
      (e) => e.getAttribute('opacity') === '1',
    )
    expect(lit).toHaveLength(2)
  })
})
