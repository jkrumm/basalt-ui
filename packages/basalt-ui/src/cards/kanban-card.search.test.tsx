/** A card menu's submenu with a search field and a create row. */
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import type { MenuEntry } from '../core/action'
import { KanbanCard } from './kanban-card'

afterEach(cleanup)

const TAGS = ['Factory', 'Home', 'Errand']

function menu(ran: string[], extra: { search?: boolean; create?: boolean }): MenuEntry[] {
  return [
    {
      id: 'tags',
      label: 'Tags',
      items: TAGS.map((tag) => ({
        id: tag,
        label: tag,
        checked: tag === 'Home',
        run: () => void ran.push(tag),
      })),
      search: extra.search,
      onCreate: extra.create ? (text) => void ran.push(`new:${text}`) : undefined,
    },
  ]
}

const rows = (): string[] =>
  [...document.querySelectorAll('[role="menuitemcheckbox"], [role="menuitem"]')]
    .map((el) => el.textContent ?? '')
    .filter((text) => text !== 'Tags')

const field = (): HTMLInputElement | null => document.querySelector('input[aria-label="Search"]')

/** Opens the card menu and its Tags submenu from the keyboard. */
async function openTags(entries: MenuEntry[]): Promise<void> {
  render(<KanbanCard id="c1" title="Fix the cache key" move="static" menu={entries} />)
  const trigger = document.querySelector<HTMLButtonElement>('[data-slot="kanban-menu"]')!
  fireEvent.pointerEnter(trigger)
  fireEvent.click(trigger)
  await waitFor(() => expect(document.querySelector('[data-name="menu-sub"]')).not.toBeNull())
  const sub = document.querySelector<HTMLElement>('[data-name="menu-sub"]')!
  sub.focus()
  fireEvent.keyDown(sub, { key: 'ArrowRight' })
  await waitFor(() => expect(rows()).not.toEqual([]))
}

async function type(text: string): Promise<HTMLInputElement> {
  const input = field()!
  input.focus()
  fireEvent.change(input, { target: { value: text } })
  await waitFor(() => expect(input.value).toBe(text))
  return input
}

describe('KanbanCard submenu search', () => {
  test('a submenu without the option draws no field', async () => {
    await openTags(menu([], {}))
    expect(field()).toBeNull()
    expect(rows()).toEqual(TAGS)
  })

  test('the field filters the items and Enter runs the first match', async () => {
    const ran: string[] = []
    await openTags(menu(ran, { search: true }))
    const input = await type('err')
    await waitFor(() => expect(rows()).toEqual(['Errand']))
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(ran).toEqual(['Errand']))
  })

  test('the highlighted row is scrolled into its list', async () => {
    const scrolled: string[] = []
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      scrolled.push(this.textContent ?? '')
    }
    try {
      await openTags(menu([], { search: true }))
      fireEvent.keyDown(field()!, { key: 'ArrowDown' })
      expect(scrolled).toContain('Home')

      // a new match list starts at its top again
      const list = document.querySelector<HTMLElement>('[role="group"][aria-label="Tags"]')!
      list.scrollTop = 40
      await type('o')
      expect(list.scrollTop).toBe(0)
    } finally {
      if (own === undefined) delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView
      else Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', own)
    }
  })

  test('a submenu opened again starts unfiltered', async () => {
    await openTags(menu([], { search: true }))
    const input = await type('err')
    input.setSelectionRange(0, 0)
    fireEvent.keyDown(input, { key: 'ArrowLeft' })
    await waitFor(() => expect(field()).toBeNull())
    const sub = document.querySelector<HTMLElement>('[data-name="menu-sub"]')!
    sub.focus()
    fireEvent.keyDown(sub, { key: 'ArrowRight' })
    await waitFor(() => expect(field()?.value).toBe(''))
  })

  test('the arrows move over the matches while the field keeps the focus', async () => {
    const ran: string[] = []
    await openTags(menu(ran, { search: true }))
    const input = await type('o')
    await waitFor(() => expect(rows()).toEqual(['Factory', 'Home']))
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(input)
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(ran).toEqual(['Home']))
  })

  test('a text no item is named gets a create row, which Enter runs', async () => {
    const ran: string[] = []
    await openTags(menu(ran, { create: true }))
    const input = await type('  Garden ')
    await waitFor(() => expect(rows()).toEqual(['Create "Garden"']))
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(ran).toEqual(['new:Garden']))
  })

  test("an item's own name gets no create row", async () => {
    await openTags(menu([], { create: true }))
    await type('home')
    await waitFor(() => expect(rows()).toEqual(['Home']))
  })
})
