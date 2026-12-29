import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { RailListGroup } from '../contract'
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
})
