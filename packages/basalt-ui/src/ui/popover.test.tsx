import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { Popover, PopoverContent, PopoverTrigger, popoverParts } from './popover'

afterEach(cleanup)

const slots = (): string[] =>
  [...document.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('popover module', () => {
  test('closed, it renders its trigger and no panel', () => {
    render(
      <Popover>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent aria-label="Filters">Body</PopoverContent>
      </Popover>,
    )
    expect(slots()).toEqual(['popover-trigger'])
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  test('open, the panel draws in place in the top layer, named', () => {
    const { container } = render(
      <Popover defaultOpen>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent aria-label="Filters">Body</PopoverContent>
      </Popover>,
    )
    const panel = document.querySelector('[data-slot="popover-content"]')
    expect(panel?.getAttribute('aria-label')).toBe('Filters')
    expect(container.contains(panel)).toBe(true)
    expect(panel?.getAttribute('popover')).not.toBeNull()
    for (const slot of slots()) expect(Object.values(popoverParts) as string[]).toContain(slot)
  })

  test('a sheet popover with an anchor and no trigger shows its content at full opacity', async () => {
    render(
      <Popover open present="sheet">
        <PopoverContent
          aria-label="Filters"
          anchor={{ getBoundingClientRect: () => new DOMRect(10, 20, 0, 0) }}
        >
          Body
        </PopoverContent>
      </Popover>,
    )
    await waitFor(() =>
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull(),
    )
    const panel = document.querySelector('[data-slot="popover-content"]') as HTMLElement
    expect(panel.closest('[data-name="sheet-content"]')).not.toBeNull()
    expect(panel.hidden).toBe(false)
  })

  test('a pointer resting on an openOnHover trigger opens the panel', async () => {
    const { getByRole } = render(
      <Popover>
        <PopoverTrigger openOnHover delay={0}>
          Details
        </PopoverTrigger>
        <PopoverContent aria-label="Details">Body</PopoverContent>
      </Popover>,
    )
    fireEvent.pointerEnter(getByRole('button'), { pointerType: 'mouse' })
    await waitFor(() =>
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull(),
    )
  })

  test('openOnHover is a trigger prop and a className on the panel is layout only', () => {
    render(
      <Popover defaultOpen>
        <PopoverTrigger openOnHover delay={100}>
          Details
        </PopoverTrigger>
        <PopoverContent aria-label="Details" className="w-96">
          Body
        </PopoverContent>
      </Popover>,
    )
    const panel = document.querySelector('[data-slot="popover-content"]')
    expect(panel?.className).toContain('w-96')
    expect(panel?.className).not.toContain('w-72')
  })
})
