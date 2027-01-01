import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { RailListGroup } from '../contract'
import { preloadRichTooltip } from '../../core/rich-tooltip'
import { settle } from '../../../tests/support/settle'
import { listSign, RailList } from './rail-list'
import type { ListBlock } from './rail-list'

afterEach(cleanup)

const Icon = () => null
const href = '#x' as const

const groups: RailListGroup[] = [
  { id: 'talk', rows: [{ id: 't', title: 'Just talk', href }] },
  {
    id: 'argo',
    head: { name: 'Argo', href, work: 3 },
    rows: [{ id: 'm', title: 'Mail', say: 'Start?', end: 'Asks you', fresh: true, href }],
  },
  { id: 'down', head: { name: 'Down', href, sign: 'broken' } },
]

const block: ListBlock = { kind: 'list', id: 'l', label: 'Products', icon: Icon, groups }

const link = (name: string | RegExp) => screen.getByRole('link', { name })

describe('rail list', () => {
  test('the folded sign is the worst of the groups', () => {
    expect(listSign(groups)).toBe('broken')
    expect(listSign(groups.slice(0, 2))).toBe('work')
    expect(listSign(groups.slice(0, 1))).toBeUndefined()
  })

  test('one head carries a lamp and a green count side by side', () => {
    const head = { name: 'Both', href, sign: 'new', work: 2 } as const
    render(<RailList block={{ ...block, groups: [{ id: 'both', head }] }} />)
    const both = link('Both, new, 2 at work')
    expect(both.querySelector('[data-sign="new"]')).not.toBeNull()
    expect(both.querySelector('[data-sign="work"]')?.textContent).toBe('2')
  })

  test('a row keeps its end word in the link name', () => {
    render(<RailList block={block} />)
    const row = link(/Mail.*Asks you/)
    // No CSS loads here, so the class is the guard: `visibility` would drop the word from the name.
    expect(row.innerHTML).not.toContain('invisible')
  })

  test('a head says its number and sign in its name', () => {
    render(<RailList block={block} />)
    expect(link('Argo, 3 at work')).toBeDefined()
    expect(link('Down, broken')).toBeDefined()
  })

  test('is one Tab stop and the arrows move over heads and rows', () => {
    render(<RailList block={block} />)
    const talk = link(/Just talk/)
    const argo = link('Argo, 3 at work')
    const down = link('Down, broken')
    expect(talk.tabIndex).toBe(0)
    expect(argo.tabIndex).toBe(-1)
    act(() => talk.focus())
    fireEvent.keyDown(talk, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(argo)
    expect(argo.tabIndex).toBe(0)
    expect(talk.tabIndex).toBe(-1)
    fireEvent.keyDown(argo, { key: 'End' })
    expect(document.activeElement).toBe(down)
    fireEvent.keyDown(down, { key: 'Home' })
    expect(document.activeElement).toBe(talk)
  })

  test('a sign button runs its act without following the row, Left of its link', () => {
    let pressed = 0
    let followed = 0
    const signAct = { icon: Icon, label: 'Close', onPress: () => (pressed += 1) }
    const rows = [{ id: 't', title: 'Just talk', state: 'ended' as const, signAct, href }]
    render(
      <RailList
        block={{ ...block, groups: [{ id: 'talk', rows }] }}
        onFollow={() => (followed += 1)}
      />,
    )
    const talk = link(/ended.*Just talk/i)
    const close = screen.getByRole('button', { name: 'Close Just talk' })
    expect(talk.contains(close)).toBe(false)
    act(() => talk.focus())
    fireEvent.keyDown(talk, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(close)
    fireEvent.click(close)
    expect([pressed, followed]).toEqual([1, 0])
  })

  test('Right reaches the row\'s "..." and Left returns', () => {
    render(<RailList block={block} />)
    const talk = link(/Just talk/)
    const more = screen.getByRole('button', { name: 'Actions for Just talk' })
    act(() => talk.focus())
    fireEvent.keyDown(talk, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(more)
    fireEvent.keyDown(more, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(talk)
  })

  test('"..." opens the row\'s menu with its actions', async () => {
    const actions = [{ id: 'end', label: 'End the chat', run: () => {} }]
    const row = { id: 't', title: 'Just talk', href, actions }
    render(<RailList block={{ ...block, groups: [{ id: 'talk', rows: [row] }] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Just talk' }))
    expect(await screen.findByRole('menuitem', { name: 'End the chat' })).toBeDefined()
  })

  test('seven signs have seven names for a screen reader', () => {
    const states = ['asks', 'stuck', 'work', 'waits', 'new', 'quiet', 'ended'] as const
    const rows = states.map((state) => ({ id: state, title: `T-${state}`, href, state }))
    render(<RailList block={{ ...block, groups: [{ id: 'g', rows }] }} />)
    const names = screen.getAllByRole('img').map((sign) => sign.getAttribute('aria-label'))
    expect(names).toEqual(['asks', 'stuck', 'at work', 'waits', 'new', 'quiet', 'ended'])
    const shapes = screen.getAllByRole('img').map((sign) => sign.innerHTML)
    expect(new Set(shapes).size).toBe(7)
    expect(link(/stuck.*T-stuck/)).toBeDefined()
  })

  test('Tab enters the list once, with a number and a plus beside the head', () => {
    const head = {
      name: 'Argo',
      href,
      count: { value: 2, label: 'waiting', onPress: () => {} },
      add: { label: 'New chat', onPress: () => {} },
    }
    render(<RailList block={{ ...block, groups: [{ id: 'a', head, rows: groups[0]!.rows! }] }} />)
    const stops = [...screen.queryAllByRole('link'), ...screen.queryAllByRole('button')].filter(
      (node) => node.tabIndex === 0,
    )
    expect(stops).toHaveLength(1)
    const argo = link('Argo')
    act(() => argo.focus())
    fireEvent.keyDown(argo, { key: 'ArrowRight' })
    const names = ['Actions for Argo', '2 waiting', 'New chat']
    for (const name of names) {
      expect(document.activeElement).toBe(screen.getByRole('button', { name }))
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    }
  })

  test('the plus and the number each do one thing', () => {
    const pressed: string[] = []
    const head = {
      name: 'Argo',
      href,
      count: { value: 2, label: 'waiting', onPress: () => pressed.push('count') },
      add: { label: 'New chat', onPress: () => pressed.push('add') },
    }
    render(<RailList block={{ ...block, groups: [{ id: 'a', head }] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'New chat' }))
    fireEvent.click(screen.getByRole('button', { name: '2 waiting' }))
    expect(pressed).toEqual(['add', 'count'])
    expect(screen.queryByRole('menu')).toBeNull()
  })

  const facts = { title: 'Mail', line: 'Start the plan?', pairs: [{ label: 'Cost', value: 4 }] }

  test('a right click opens the menu with the facts first and no standard line twice', async () => {
    const actions = [{ id: 'mine', label: 'Open', run: () => {} }]
    const row = { id: 't', title: 'Just talk', href, facts, actions }
    render(<RailList block={{ ...block, groups: [{ id: 'talk', rows: [row] }] }} />)
    fireEvent.contextMenu(link(/Just talk/))
    const menu = await screen.findByRole('menu')
    expect(menu.textContent?.startsWith('MailStart the plan?Cost4')).toBe(true)
    expect(within(menu).getAllByRole('menuitem', { name: 'Open' })).toHaveLength(1)
  })

  test('a long press opens the menu and follows no link', async () => {
    const row = { id: 't', title: 'Just talk', href, facts }
    render(<RailList block={{ ...block, groups: [{ id: 'talk', rows: [row] }] }} />)
    fireEvent.touchStart(link(/Just talk/), { touches: [{ clientX: 5, clientY: 5 }] })
    expect((await screen.findByRole('menu')).textContent).toContain('Start the plan?')
    expect(fireEvent.click(link(/Just talk/))).toBe(false)
  })

  test('facts show in a tip after the delay, and the tip closes when a menu opens', async () => {
    await preloadRichTooltip()
    const row = { id: 't', title: 'Just talk', href, facts }
    render(<RailList block={{ ...block, groups: [{ id: 'talk', rows: [row] }] }} />)
    const talk = link(/Just talk/)
    fireEvent.pointerOver(talk, { pointerType: 'mouse' })
    expect(screen.queryByText('Start the plan?')).toBeNull()
    const tip = () => document.querySelector('[data-name="tooltip"]')
    await settle({ until: () => expect(tip()).not.toBeNull() })
    fireEvent.keyDown(talk, { key: 'F10', shiftKey: true })
    await screen.findByRole('menu')
    await settle({ until: () => expect(tip()).toBeNull() })
  })
})
