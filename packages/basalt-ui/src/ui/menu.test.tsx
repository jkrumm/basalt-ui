import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuTrigger,
  menuItemVariants,
  menuParts,
} from './menu'

afterEach(cleanup)

const slots = (): string[] =>
  [...document.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('menu module', () => {
  test('closed, it renders its trigger and no popup', () => {
    render(
      <Menu>
        <MenuTrigger>Actions</MenuTrigger>
        <MenuContent>
          <MenuItem>Rename</MenuItem>
        </MenuContent>
      </Menu>,
    )
    expect(slots()).toEqual(['menu-trigger'])
    expect(document.querySelector('[role="menu"]')).toBeNull()
  })

  test('open, every part renders its slot, all of them listed', () => {
    render(
      <Menu defaultOpen>
        <MenuTrigger>Actions</MenuTrigger>
        <MenuContent>
          <MenuGroup label="Move to">
            <MenuItem>Inbox</MenuItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuCheckboxItem defaultChecked>Show grid</MenuCheckboxItem>
          <MenuRadioGroup defaultValue="a">
            <MenuRadioItem value="a">Name</MenuRadioItem>
          </MenuRadioGroup>
          <MenuSub label="More">
            <MenuItem>Archive</MenuItem>
          </MenuSub>
        </MenuContent>
      </Menu>,
    )
    const found = new Set(slots())
    for (const slot of Object.values(menuParts)) expect(found.has(slot)).toBe(true)
    // the group label and the tick are UI SDK's own parts, not ones basalt exports
    const internal = ['menu-group-label', 'menu-item-indicator']
    for (const slot of found)
      expect([...Object.values(menuParts), ...internal] as string[]).toContain(slot)
    expect(
      document.querySelector('[data-slot="menu-content"]')?.getAttribute('popover'),
    ).not.toBeNull()
  })

  test('a sheet keeps its list: where a popup would be drawn does not apply to it', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    render(
      <Menu defaultOpen present="sheet">
        <MenuContent aria-label="Actions" container={host}>
          <MenuItem>Rename</MenuItem>
        </MenuContent>
      </Menu>,
    )
    await waitFor(() => expect(document.querySelector('[role="menuitem"]')).not.toBeNull())
    expect(host.querySelector('[role="menuitem"]')).toBeNull()
    host.remove()
  })

  test('a disabled radio group disables its rows', () => {
    render(
      <Menu open>
        <MenuContent aria-label="Actions">
          <MenuRadioGroup value="a" disabled>
            <MenuRadioItem value="a">Name</MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>,
    )
    const row = document.querySelector('[role="menuitemradio"]')
    expect(row?.getAttribute('aria-disabled')).toBe('true')
  })

  test('a disabled checkbox or radio row runs no handler of the app', () => {
    let clicks = 0
    const click = (): void => {
      clicks += 1
    }
    render(
      <Menu open>
        <MenuContent aria-label="Actions">
          <MenuCheckboxItem disabled onClick={click}>
            Grid
          </MenuCheckboxItem>
          <MenuRadioGroup value="a">
            <MenuRadioItem value="b" disabled onClick={click}>
              Name
            </MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>,
    )
    for (const row of document.querySelectorAll('[role^="menuitem"]')) fireEvent.click(row)
    expect(clicks).toBe(0)
  })

  test('a submenu opens in the top layer inside its parent popup', async () => {
    render(
      <Menu defaultOpen>
        <MenuTrigger>Actions</MenuTrigger>
        <MenuContent>
          <MenuSub label="More">
            <MenuItem>Archive</MenuItem>
          </MenuSub>
        </MenuContent>
      </Menu>,
    )
    fireEvent.click(document.querySelector('[data-name="menu-sub"]') as Element)
    await waitFor(() => expect(document.querySelectorAll('[role="menu"]')).toHaveLength(2))
    const [outer, inner] = [...document.querySelectorAll('[role="menu"]')]
    expect(outer?.contains(inner ?? null)).toBe(true)
  })

  test('a checkbox item keeps the menu open by default and the check follows its state', () => {
    render(
      <Menu defaultOpen>
        <MenuContent>
          <MenuCheckboxItem checked>Show grid</MenuCheckboxItem>
          <MenuCheckboxItem checked={false} closeOnClick>
            Show axes
          </MenuCheckboxItem>
        </MenuContent>
      </Menu>,
    )
    const items = [...document.querySelectorAll('[data-slot="menu-checkbox-item"]')]
    expect(items.map((i) => i.getAttribute('aria-checked'))).toEqual(['true', 'false'])
  })

  test('a radio item closes the menu on click, whatever the pointer', async () => {
    render(
      <Menu defaultOpen>
        <MenuContent>
          <MenuRadioGroup defaultValue="a">
            <MenuRadioItem value="a">Name</MenuRadioItem>
            <MenuRadioItem value="b">Date</MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>,
    )
    const item = document.querySelector('[data-slot="menu-radio-item"]') as HTMLElement
    fireEvent.pointerDown(item, { pointerType: 'touch' })
    fireEvent.click(item)
    await waitFor(() => expect(document.querySelector('[role="menu"]')).toBeNull())
  })

  test('an item lays its children from the start, and a checkbox indicator takes the end', () => {
    expect(menuItemVariants()).toContain('justify-start')
    expect(menuItemVariants()).not.toContain('justify-between')
    render(
      <Menu defaultOpen>
        <MenuContent>
          <MenuCheckboxItem checked>
            <span>Show grid</span>
          </MenuCheckboxItem>
        </MenuContent>
      </Menu>,
    )
    const item = document.querySelector('[data-slot="menu-checkbox-item"]') as HTMLElement
    const indicator = item.querySelector('svg')?.parentElement
    expect(indicator?.className).toContain('ms-auto')
  })

  test('a sheet menu with an anchor and no trigger shows its items at full opacity', async () => {
    render(
      <Menu open present="sheet">
        <MenuContent anchor={{ getBoundingClientRect: () => new DOMRect(10, 20, 0, 0) }}>
          <MenuItem>Rename</MenuItem>
        </MenuContent>
      </Menu>,
    )
    await waitFor(() => expect(document.querySelector('[data-slot="menu-content"]')).not.toBeNull())
    const positioner = document.querySelector('[data-slot="menu-content"]')
      ?.parentElement as HTMLElement
    expect(positioner.style.opacity).not.toBe('0')
  })

  test('a controlled menu with a virtual anchor needs no trigger', () => {
    render(
      <Menu open>
        <MenuContent anchor={{ getBoundingClientRect: () => new DOMRect(10, 20, 0, 0) }}>
          <MenuItem>Rename</MenuItem>
        </MenuContent>
      </Menu>,
    )
    expect(document.querySelector('[role="menu"]')).not.toBeNull()
    expect(slots()).not.toContain('menu-trigger')
  })
})
