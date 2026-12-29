import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { Menu, MenuContent } from '../ui/menu'
import type { Action } from './action'
import { actionMenuItems } from './action-menu-items'
import { CardMenu } from './card-menu'
import { HeadTool } from './frame-head'
import { entryMenuItems } from './menu-entries'

afterEach(cleanup)

const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]

describe('lines past seven in a card menu', () => {
  test('entries of a card menu fold under More', async () => {
    const entries: Action[] = Array.from({ length: 9 }, (_, n) => ({
      id: `a${n}`,
      label: `Act ${n}`,
      run: () => undefined,
    }))
    render(
      <Menu defaultOpen>
        <MenuContent>{entryMenuItems(entries, {})}</MenuContent>
      </Menu>,
    )
    await waitFor(() => expect(items()).toHaveLength(8))
    expect(items().at(-1)?.textContent).toBe('More')
  })
})

describe('a card head button with a reason', () => {
  test('stays focusable, says why and does nothing', () => {
    const run = mock(() => undefined)
    render(
      <HeadTool action={{ id: 'build', label: 'Build', enabled: () => 'Paused by you', run }} />,
    )
    const button = document.querySelector('[data-slot="card-action"]') as HTMLButtonElement
    expect(button.disabled).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    const why = document.getElementById(button.getAttribute('aria-describedby') ?? '')
    expect(why?.textContent).toBe('Paused by you')
    fireEvent.click(button)
    expect(run).not.toHaveBeenCalled()
  })
})

describe('a note and the chat sign', () => {
  test('a menu line reads both as its description and still runs', async () => {
    const run = mock(() => undefined)
    const list: Action[] = [
      { id: 'write', label: 'Write to it', note: () => '20 min of work', toChat: true, run },
    ]
    render(
      <Menu defaultOpen>
        <MenuContent aria-label="Acts">{actionMenuItems(list, undefined)}</MenuContent>
      </Menu>,
    )
    await waitFor(() => expect(items()).toHaveLength(1))
    const [line] = items() as [HTMLElement]
    const described = (line.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent)
    expect(described).toEqual(['20 min of work', 'Sent to a chat'])
    expect(line.getAttribute('aria-disabled')).toBeNull()
    fireEvent.click(line)
    expect(run).toHaveBeenCalled()
  })
})

describe('an action with a reason in a menu', () => {
  test('stands grey with its reason, the arrows reach it and Enter does nothing', async () => {
    const run = mock(() => undefined)
    const stop = mock(() => undefined)
    const list: Action[] = [
      { id: 'build', label: 'Build it next', enabled: () => 'It is already being built', run },
      { id: 'stop', label: 'Stop', run: stop },
    ]
    render(
      <Menu defaultOpen>
        <MenuContent aria-label="Acts">{actionMenuItems(list, undefined)}</MenuContent>
      </Menu>,
    )
    await waitFor(() => expect(items()).toHaveLength(2))
    const [build, other] = items() as [HTMLElement, HTMLElement]
    expect(build.getAttribute('aria-disabled')).toBe('true')
    const named = document.getElementById(build.getAttribute('aria-labelledby') ?? '')
    const why = document.getElementById(build.getAttribute('aria-describedby') ?? '')
    expect(named?.textContent).toBe('Build it next')
    expect(why?.textContent).toBe('It is already being built')
    const menu = document.querySelector<HTMLElement>('[role="menu"]') as HTMLElement
    menu.focus()
    fireEvent.keyDown(document.activeElement ?? menu, { key: 'ArrowDown' })
    await waitFor(() => expect(document.activeElement).toBe(build))
    fireEvent.keyDown(build, { key: 'Enter' })
    fireEvent.click(build)
    expect(run).not.toHaveBeenCalled()
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
    fireEvent.keyDown(build, { key: 'ArrowDown' })
    await waitFor(() => expect(document.activeElement).toBe(other))
  })

  test("a card's popover draws it alike and folds past seven", () => {
    const run = mock(() => undefined)
    const list: Action[] = Array.from({ length: 9 }, (_, i) => ({
      id: `a${i}`,
      label: `Act ${i}`,
      ...(i === 0 && { enabled: () => 'Paused by you' }),
      // the first one More holds is plainly inert, so the focus passes it
      ...(i === 7 && { enabled: () => false }),
      run,
    }))
    render(<CardMenu menu={list} label="Card acts" />)
    const rows = (): HTMLButtonElement[] => [
      ...document.querySelectorAll<HTMLButtonElement>('[popover] button'),
    ]
    expect(rows()).toHaveLength(8)
    const [first] = rows() as [HTMLButtonElement]
    expect(first.getAttribute('aria-disabled')).toBe('true')
    expect(first.disabled).toBe(false)
    const why = document.getElementById(first.getAttribute('aria-describedby') ?? '')
    expect(why?.textContent).toBe('Paused by you')
    fireEvent.click(first)
    expect(run).not.toHaveBeenCalled()
    fireEvent.click(rows().at(-1) as HTMLButtonElement)
    expect(rows()).toHaveLength(9)
    // More is gone: the focus is on the first row it held
    expect(document.activeElement).toBe(rows()[8] as HTMLButtonElement)
  })

  test('a live act More held takes the focus first', () => {
    const list: Action[] = Array.from({ length: 9 }, (_, i) => ({
      id: `a${i}`,
      label: `Act ${i}`,
      run: () => undefined,
    }))
    render(<CardMenu menu={list} label="Card acts" />)
    const rows = (): HTMLButtonElement[] => [
      ...document.querySelectorAll<HTMLButtonElement>('[popover] button'),
    ]
    fireEvent.click(rows().at(-1) as HTMLButtonElement)
    expect(document.activeElement).toBe(rows()[7] as HTMLButtonElement)
  })

  test('past seven the rest stand under More', async () => {
    const list: Action[] = Array.from({ length: 9 }, (_, i) => ({
      id: `a${i}`,
      label: `Act ${i}`,
      run: () => undefined,
    }))
    render(
      <Menu defaultOpen>
        <MenuContent aria-label="Acts">{actionMenuItems(list, undefined)}</MenuContent>
      </Menu>,
    )
    await waitFor(() => expect(items()).toHaveLength(8))
    expect(items().at(-1)?.textContent).toBe('More')
    fireEvent.click(items().at(-1) as HTMLElement)
    await waitFor(() => expect(items()).toHaveLength(10))
  })
})
