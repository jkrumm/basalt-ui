import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { memoryHandle } from '../controls/control-view.handles'
import { IntlScope } from '../core/provider-props'
import { SIZE_CLASSES } from '../tokens/size-classes'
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
    expect(document.querySelector('[data-slot="sheet-trigger"]')).not.toBeNull()
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull()
  })

  test('open, the panel is named by its title and every slot is listed', () => {
    render(
      <Sheet defaultOpen present="right">
        <SheetContent title="Edit record">Form</SheetContent>
      </Sheet>,
    )
    const panel = document.querySelector('[data-slot="sheet-content"]')
    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('aria-labelledby')).toBe(
      document.querySelector('[data-slot="sheet-title"]')?.id ?? 'missing',
    )
    expect(panel?.className).toContain('w-90')
    for (const el of document.querySelectorAll('[data-slot]')) {
      expect(sheetParts as readonly string[]).toContain(el.getAttribute('data-slot') ?? '')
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
    expect(document.querySelector('[data-slot="sheet-content"]')?.className).toContain(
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
      return document.querySelector('[data-slot="sheet-content"]')?.className ?? ''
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
    const closes = [...document.querySelectorAll('[data-slot="sheet-close"]')]
    expect(closes.map((c) => c.getAttribute('aria-label'))).toEqual(['Schließen', null])
  })

  test('the auto flip width is the medium size class', () => {
    const source = readFileSync(join(import.meta.dirname, 'sheet.tsx'), 'utf8')
    expect(source).toContain(`(min-width: ${SIZE_CLASSES.medium}px)`)
  })

  test('the swipe axis follows placement and, for auto, the width', () => {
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
        document
          .querySelector('[data-slot="sheet-content"]')
          ?.getAttribute('data-swipe-direction') ?? null
      )
    }
    try {
      wide(true)
      expect(swipeOf('auto')).toBe('right')
      expect(swipeOf('bottom')).toBe('down')
      wide(false)
      expect(swipeOf('auto')).toBe('down')
      expect(swipeOf('right')).toBe('right')
    } finally {
      window.matchMedia = original
    }
  })
})

describe('Sheet rests', () => {
  const popup = (): HTMLElement => document.querySelector('[data-slot="sheet-content"]')!

  test('fill is as tall as the highest rest before any content is measured', () => {
    render(
      <Sheet defaultOpen present="bottom" fill>
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    expect(popup().className.split(' ')).toContain('h-[90dvh]')
  })

  test('bottomInset ends the sheet and its scrim above the bar; a right sheet ignores it', () => {
    const { rerender } = render(
      <Sheet defaultOpen present="bottom" bottomInset={56}>
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    expect(popup().parentElement!.style.bottom).toBe('56px')
    expect(popup().className.split(' ')).toContain('max-h-[90%]')
    rerender(
      <Sheet defaultOpen present="right" bottomInset={56}>
        <SheetContent title="People">Short</SheetContent>
      </Sheet>,
    )
    expect(popup().parentElement!.style.bottom).toBe('')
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

describe('Sheet state', () => {
  const panel = () => document.querySelector('[data-slot="sheet-content"]')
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
    expect(panel()?.hasAttribute('data-open')).toBe(false)
  })

  test('a boolean handle is open while true, and Close clears it', () => {
    const open = memoryHandle<boolean>('open', false, { kind: 'boolean' })
    open.put(true)
    render(sheetOf(open))
    expect(panel()).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(open.clears.count).toBe(1)
    expect(panel()?.hasAttribute('data-open')).toBe(false)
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
