import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { memoryHandle } from '../controls/control-view.handles'
import { IntlScope } from '../core/provider-props'
import { SIZE_CLASSES } from '../tokens/size-classes'
import { Dialog, DialogContent } from './dialog'
import { Sheet, SheetClose, SheetContent, SheetTrigger, sheetParts } from './sheet'

afterEach(cleanup)

describe('sheet module', () => {
  test('closed, the sheet renders its trigger and no popup', () => {
    render(
      <Sheet>
        <SheetTrigger>Edit</SheetTrigger>
        <SheetContent title="Edit record">Form</SheetContent>
      </Sheet>,
    )
    expect(document.querySelector('[data-name="sheet-trigger"]')).not.toBeNull()
    expect(document.querySelector('[data-name="sheet-content"]')).toBeNull()
  })

  test('open, the panel is named by its title and every slot is listed', () => {
    render(
      <Sheet defaultOpen present="right">
        <SheetContent title="Edit record">Form</SheetContent>
      </Sheet>,
    )
    const panel = document.querySelector('[data-name="sheet-content"]')
    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('aria-labelledby')).toBe(
      document.querySelector('[data-name="sheet-title"]')?.id ?? 'missing',
    )
    expect(panel?.className).toContain('w-90')
    for (const el of document.querySelectorAll('[data-slot]')) {
      expect([
        ...Object.values(sheetParts),
        'drawer-viewport',
        'drawer-backdrop',
      ] as string[]).toContain(el.getAttribute('data-slot') ?? '')
    }
    expect(panel?.querySelector('[data-panel="body"]')?.className).toContain('overflow-y-auto')
    expect(screen.getByRole('separator', { name: 'Resize panel' })).toBeTruthy()
  })

  test('placement picks the table: bottom caps the height, auto follows the width', () => {
    render(
      <Sheet defaultOpen present="bottom">
        <SheetContent title="Edit">Form</SheetContent>
      </Sheet>,
    )
    expect(document.querySelector('[data-name="sheet-content"]')?.className).toContain(
      'max-h-[90dvh]',
    )
    const original = window.matchMedia
    const classesAt = (matches: boolean): string => {
      cleanup()
      window.matchMedia = ((query: string) => ({
        matches,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia
      render(
        <Sheet defaultOpen>
          <SheetContent title="Edit">Form</SheetContent>
        </Sheet>,
      )
      return document.querySelector('[data-name="sheet-content"]')?.className ?? ''
    }
    try {
      const narrow = classesAt(false)
      expect(narrow).toContain('max-h-[90dvh]')
      const wide = classesAt(true)
      expect(wide).toContain('w-90')
      expect(narrow + wide).not.toContain('md:')
    } finally {
      window.matchMedia = original
    }
  })

  test('the corner close is named by the sheet.close message and an override replaces it', () => {
    render(
      <IntlScope messages={{ 'common.close': 'Schließen' }}>
        <Sheet defaultOpen>
          <SheetContent title="Edit">
            <SheetClose>Cancel</SheetClose>
          </SheetContent>
        </Sheet>
      </IntlScope>,
    )
    const closes = [...document.querySelectorAll('[data-name="sheet-close"]')]
    expect(closes.map((c) => c.getAttribute('aria-label'))).toEqual(['Schließen', null])
  })

  test('the auto flip width is the medium size class', () => {
    const source = readFileSync(join(import.meta.dirname, 'sheet.tsx'), 'utf8')
    expect(source).toContain(`(min-width: ${SIZE_CLASSES.medium}px)`)
  })

  test('the edge follows placement and, for auto, the width', () => {
    const original = window.matchMedia
    const wide = (matches: boolean): void => {
      window.matchMedia = ((query: string) => ({
        matches,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })) as unknown as typeof window.matchMedia
    }
    const swipeOf = (present: 'bottom' | 'right' | 'auto'): string | null => {
      cleanup()
      render(
        <Sheet defaultOpen present={present}>
          <SheetContent title="Edit">Form</SheetContent>
        </Sheet>,
      )
      return (
        document.querySelector('[data-name="sheet-content"]')?.getAttribute('data-side') ?? null
      )
    }
    try {
      wide(true)
      expect(swipeOf('auto')).toBe('right')
      expect(swipeOf('bottom')).toBe('bottom')
      wide(false)
      expect(swipeOf('auto')).toBe('bottom')
      expect(swipeOf('right')).toBe('right')
    } finally {
      window.matchMedia = original
    }
  })
})

describe('Sheet rests', () => {
  const popup = (): HTMLElement => document.querySelector('[data-name="sheet-content"]')!

  test('fill is as tall as the highest rest before any content is measured', () => {
    render(
      <Sheet defaultOpen present="bottom" fill>
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    expect(popup().className.split(' ')).toContain('h-[90dvh]')
  })

  test('a rest that is not a whole pixel hangs nothing below the edge', async () => {
    const proto = HTMLElement.prototype
    const own = (name: string): PropertyDescriptor | undefined =>
      Object.getOwnPropertyDescriptor(proto, name)
    const before = {
      offsetHeight: own('offsetHeight'),
      clientHeight: own('clientHeight'),
      animate: own('animate'),
    }
    // A snapped sheet's animations reject when unmounted, which this awaiting test would be billed for.
    Object.defineProperty(proto, 'animate', {
      configurable: true,
      value: () => ({
        cancel: () => {},
        pause: () => {},
        play: () => {},
        finished: new Promise(() => {}),
      }),
    })
    // 90% of 844 is 759.6, and the box model rounds the sheet's height to 760.
    Object.defineProperty(proto, 'offsetHeight', { configurable: true, get: () => 760 })
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get: () => 844 })
    try {
      render(
        <Sheet defaultOpen present="bottom" fill snapPoints={['full']}>
          <SheetContent title="Edit">Form</SheetContent>
        </Sheet>,
      )
      const panel = (): HTMLElement =>
        document.querySelector<HTMLElement>('[data-name="sheet-content"]')!
      await waitFor(() => expect(panel().parentElement?.style.position).toBe('fixed'))
      // No ResizeObserver fires here: writing the rest again is the measure's other trigger.
      panel().setAttribute('data-snap-point', '0.9')
      await waitFor(() => expect(panel().style.getPropertyValue('--sheet-offset')).toBe('0px'))
    } finally {
      cleanup()
      for (const [name, was] of Object.entries(before)) {
        if (was) Object.defineProperty(proto, name, was)
        else delete (proto as unknown as Record<string, unknown>)[name]
      }
    }
  })

  test('bottomInset ends the sheet and its scrim above the bar; a right sheet ignores it', () => {
    const { rerender } = render(
      <Sheet defaultOpen present="bottom" bottomInset={56}>
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    expect(popup().parentElement!.style.getPropertyValue('--sheet-inset')).toBe('56px')
    expect(popup().hasAttribute('data-sheet-inset')).toBe(true)
    expect(popup().className.split(' ')).toContain('max-h-[90%]')
    rerender(
      <Sheet defaultOpen present="right" bottomInset={56}>
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    expect(popup().hasAttribute('data-sheet-inset')).toBe(false)
  })

  test('a close is not reported as a rest', () => {
    const seen: string[] = []
    render(
      <Sheet
        defaultOpen
        present="bottom"
        fill
        snapPoints={['peek', 'full']}
        defaultSnapPoint="full"
        onSnapPointChange={(snap) => seen.push(snap)}
      >
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(seen).toEqual([])
  })
})

describe('Sheet opening focus', () => {
  const tree = (
    <Sheet present="bottom">
      <SheetTrigger>Edit</SheetTrigger>
      <SheetContent title="Edit record">
        <button type="button">Save</button>
      </SheetContent>
    </Sheet>
  )
  const panel = () => document.querySelector('[data-name="sheet-content"]')

  test('opened by a pointer, the sheet itself takes focus, so no control rings', async () => {
    render(tree)
    const trigger = screen.getByRole('button', { name: 'Edit' })
    fireEvent.pointerDown(trigger, { pointerType: 'mouse' })
    fireEvent.click(trigger, { detail: 1 })
    await waitFor(() => expect(document.activeElement).toBe(panel()))
  })

  test('opened by a key, the first control takes focus', async () => {
    render(tree)
    const trigger = screen.getByRole('button', { name: 'Edit' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.click(trigger)
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' })),
    )
  })

  test('a field that focused itself keeps the focus', async () => {
    render(
      <Sheet defaultOpen present="bottom">
        <SheetContent title="Edit record">
          {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the case under test */}
          <input aria-label="Name" autoFocus />
        </SheetContent>
      </Sheet>,
    )
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Name')))
  })
})

describe('Sheet placement flip', () => {
  test('crossing the width breakpoint keeps the form mounted: no remount, so typed text and focus survive', () => {
    const tree = (present: 'bottom' | 'right') => (
      <Sheet defaultOpen present={present}>
        <SheetContent title="Edit">
          <input aria-label="Name" />
        </SheetContent>
      </Sheet>
    )
    const { rerender } = render(tree('bottom'))
    const field = document.querySelector('input[aria-label="Name"]')
    expect(field).not.toBeNull()
    rerender(tree('right'))
    expect(document.querySelector('input[aria-label="Name"]')).toBe(field)
  })
})

describe('a dialog over a sheet', () => {
  function Swap(): ReactElement {
    const [sheet, setSheet] = useState(true)
    const [dialog, setDialog] = useState(false)
    return (
      <>
        <Sheet open={sheet} onOpenChange={setSheet}>
          <SheetContent title="Edit part">
            <button
              type="button"
              onClick={() => {
                setSheet(false)
                setDialog(true)
              }}
            >
              Swap
            </button>
          </SheetContent>
        </Sheet>
        <Dialog open={dialog} onOpenChange={setDialog}>
          <DialogContent title="Next step">Body</DialogContent>
        </Dialog>
      </>
    )
  }

  test('opened as the sheet closes, it does not leave with the sheet', async () => {
    render(<Swap />)
    fireEvent.click(await screen.findByRole('button', { name: 'Swap' }))
    await waitFor(() => {
      const dialog = screen.getByRole('dialog', { name: 'Next step' })
      expect(dialog.closest('[data-name="sheet-content"]')).toBeNull()
    })
  })
})

describe('Sheet state', () => {
  const panel = () => document.querySelector('[data-name="sheet-content"]')
  const sheetOf = (state: Parameters<typeof Sheet>[0]['state']) => (
    <Sheet state={state} present="right">
      <SheetContent title="Edit order">Form</SheetContent>
    </Sheet>
  )

  test('a string handle is open while it is non-empty and Close clears it', () => {
    const edit = memoryHandle<string>('edit', '', { kind: 'string' })
    const { rerender } = render(sheetOf(edit))
    expect(panel()).toBeNull()
    edit.put('order-7')
    rerender(sheetOf(edit))
    expect(panel()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(edit.clears.count).toBe(1)
    expect(panel()?.hasAttribute('data-open') ?? false).toBe(false)
  })

  test('a boolean handle is open while true, and Close clears it', () => {
    const open = memoryHandle<boolean>('open', false, { kind: 'boolean' })
    open.put(true)
    render(sheetOf(open))
    expect(panel()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(open.clears.count).toBe(1)
    expect(panel()?.hasAttribute('data-open') ?? false).toBe(false)
  })

  test('a trigger opens a boolean handle by writing true', () => {
    const open = memoryHandle<boolean>('open', false, { kind: 'boolean' })
    render(
      <Sheet state={open}>
        <SheetTrigger>Edit</SheetTrigger>
        <SheetContent title="Edit order">Form</SheetContent>
      </Sheet>,
    )
    fireEvent.click(screen.getByText('Edit'))
    expect(open.writes).toEqual([true])
    expect(panel()).not.toBeNull()
  })
})

describe('landmarks', () => {
  // In a portal no ancestor scopes a <header>, so it is a second banner beside the page's own.
  test.each([
    [
      'sheet',
      <Sheet key="sheet" open>
        <SheetContent title="Settings" />
      </Sheet>,
    ],
    [
      'dialog',
      <Dialog key="dialog" open>
        <DialogContent title="Settings" />
      </Dialog>,
    ],
  ])('an open %s adds no banner beside the page header', (_name, layer) => {
    render(
      <>
        <header>Page</header>
        {layer}
      </>,
    )
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy()
    expect(document.querySelectorAll('header')).toHaveLength(1)
  })
})
