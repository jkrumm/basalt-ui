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
    for (const slot of menuParts) expect(found.has(slot)).toBe(true)
    for (const slot of found) expect(menuParts as readonly string[]).toContain(slot)
    expect(
      document.querySelector('[data-slot="menu-content"]')?.parentElement?.className,
    ).toContain('z-overlay')
  })

  test('the portal is a named landmark, and a submenu portals inside it', async () => {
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
    const region = document.querySelector('[role="region"][aria-label="Menu popup"]')
    expect(region?.querySelector('[data-slot="menu-content"]')).not.toBeNull()
    fireEvent.click(document.querySelector('[data-slot="menu-sub"]') as Element)
    await waitFor(() => expect(document.querySelectorAll('[role="menu"]')).toHaveLength(2))
    for (const menu of document.querySelectorAll('[role="menu"]'))
      expect(region?.contains(menu)).toBe(true)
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
