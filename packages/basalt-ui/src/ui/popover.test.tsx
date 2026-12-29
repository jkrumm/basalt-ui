import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { Dialog, DialogContent } from './dialog'
import { frame, settle } from '../../tests/support/settle'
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

function OpenFromStart() {
  const target = useRef<HTMLInputElement>(null)
  return (
    <Popover open>
      <PopoverContent aria-label="Comment" initialFocus={target}>
        <input aria-label="first" />
        <input aria-label="target" ref={target} />
      </PopoverContent>
    </Popover>
  )
}

/** A form whose page field is rebuilt, then focused while nothing else has the focus. */
function Rebuilt() {
  const [open, setOpen] = useState(true)
  const [built, setBuilt] = useState(0)
  return (
    <>
      <input key={built} aria-label="page" />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger>Verdict</PopoverTrigger>
        <PopoverContent aria-label="Verdict">
          <button type="button" onClick={() => setBuilt(built + 1)}>
            Rebuild
          </button>
        </PopoverContent>
      </Popover>
    </>
  )
}

describe('a popover open from the first render', () => {
  test('focuses initialFocus', async () => {
    const { getByRole } = render(<OpenFromStart />)
    await waitFor(() =>
      expect(document.activeElement).toBe(getByRole('textbox', { name: 'target' })),
    )
  })

  test('in a dialog it stays open and focuses initialFocus', async () => {
    const { findByRole } = render(
      <Dialog open>
        <DialogContent title="Outer">
          <OpenFromStart />
        </DialogContent>
      </Dialog>,
    )
    const target = await findByRole('textbox', { name: 'target' })
    await waitFor(() => expect(document.activeElement).toBe(target))
  })

  test.each([
    ['on the page', (panel: ReactElement) => panel],
    [
      'in a dialog',
      (panel: ReactElement) => (
        <Dialog open>
          <DialogContent title="Outer">{panel}</DialogContent>
        </Dialog>
      ),
    ],
  ])('%s it takes the focus once, not again on a later render', async (_where, wrap) => {
    function Inline() {
      const target = useRef<HTMLInputElement>(null)
      return (
        <Popover open>
          <PopoverContent aria-label="Comment" initialFocus={() => target.current}>
            <input aria-label="first" />
            <input aria-label="target" ref={target} />
          </PopoverContent>
        </Popover>
      )
    }
    const tree = () => wrap(<Inline />)
    const { findByRole, rerender } = render(tree())
    const target = await findByRole('textbox', { name: 'target' })
    await waitFor(() => expect(document.activeElement).toBe(target))
    const first = await findByRole('textbox', { name: 'first' })
    first.focus()
    rerender(tree())
    await frame()
    await settle()
    expect(document.activeElement).toBe(first)
  })

  test.each([
    ['unset', undefined],
    ['false', false],
  ])('initialFocus %s at first, one named later moves nothing', async (_name, initial) => {
    function Later({ named }: { named: boolean }) {
      const target = useRef<HTMLInputElement>(null)
      return (
        <Popover open>
          <PopoverContent aria-label="Comment" initialFocus={named ? target : initial}>
            <input aria-label="first" />
            <input aria-label="target" ref={target} />
          </PopoverContent>
        </Popover>
      )
    }
    const { findByRole, rerender } = render(<Later named={false} />)
    const first = await findByRole('textbox', { name: 'first' })
    await frame()
    first.focus()
    rerender(<Later named />)
    await frame()
    await settle()
    expect(document.activeElement).toBe(first)
  })
})

test('a controlled popover stays open when the page focuses a field out of nowhere', async () => {
  const { getByRole } = render(<Rebuilt />)
  await settle()
  fireEvent.click(getByRole('button', { name: 'Rebuild' }))
  ;(document.activeElement as HTMLElement | null)?.blur()
  getByRole('textbox', { name: 'page' }).focus()
  await frame()
  await settle()
  expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull()
})
