import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { IntlScope } from '../core/provider-props'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  dialogParts,
} from './dialog'
import { Autocomplete, AutocompleteContent, AutocompleteInput, AutocompleteItem } from './combobox'

afterEach(cleanup)

const slots = (): string[] =>
  [...document.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-slot') ?? '')

describe('dialog module', () => {
  test('closed, the dialog renders its trigger and no popup', () => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent title="Rename">Body</DialogContent>
      </Dialog>,
    )
    expect(slots()).toEqual(['dialog-trigger'])
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  test('open, the panel is portalled to the body, named by its title and described', () => {
    const { container } = render(
      <Dialog defaultOpen>
        <DialogContent title="Rename" description="Shown in the sidebar.">
          Body
        </DialogContent>
      </Dialog>,
    )
    expect(container.querySelector('[data-slot]')).toBeNull()
    const panel = document.querySelector('[role="dialog"]')
    expect(panel?.getAttribute('data-slot')).toBe('dialog-content')
    expect(panel?.getAttribute('aria-labelledby')).toBe(
      document.querySelector('[data-slot="dialog-title"]')?.id ?? 'missing',
    )
    expect(panel?.getAttribute('aria-describedby')).toBe(
      document.querySelector('[data-slot="dialog-description"]')?.id ?? 'missing',
    )
    // The backdrop and the viewport are UI SDK's own elements: no basalt component draws them.
    const known = [...Object.values(dialogParts), 'dialog-backdrop', 'dialog-viewport'] as string[]
    for (const slot of slots()) expect(known).toContain(slot)
  })

  test('the corner close is named by the dialog.close message and an override replaces it', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent title="Rename">Body</DialogContent>
      </Dialog>,
    )
    expect(document.querySelector('[data-slot="dialog-close"]')?.getAttribute('aria-label')).toBe(
      'Close',
    )
    cleanup()
    render(
      <IntlScope messages={{ 'common.close': 'Schließen' }}>
        <Dialog defaultOpen>
          <DialogContent title="Rename">Body</DialogContent>
        </Dialog>
      </IntlScope>,
    )
    expect(document.querySelector('[data-slot="dialog-close"]')?.getAttribute('aria-label')).toBe(
      'Schließen',
    )
  })

  test('a DialogClose with children is a bare close trigger without the glyph label', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent title="Rename">
          <DialogClose>Cancel</DialogClose>
        </DialogContent>
      </Dialog>,
    )
    const closes = [...document.querySelectorAll('[data-slot="dialog-close"]')]
    expect(closes.map((c) => c.getAttribute('aria-label'))).toEqual(['Close', null])
  })

  test('wide and split are the two sizes above lg; split has no header and no padding', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent title="Viewer" size="wide">
          Body
        </DialogContent>
      </Dialog>,
    )
    expect(document.querySelector('[data-slot="dialog-content"]')?.className).toContain('max-w-5xl')
    cleanup()
    render(
      <Dialog defaultOpen>
        <DialogContent title="New contract" description="Five steps." split>
          Body
        </DialogContent>
      </Dialog>,
    )
    const panel = document.querySelector('[data-slot="dialog-content"]')
    expect(panel?.className).toContain('max-w-275')
    expect(panel?.className).toContain('p-0')
    expect(panel?.className).not.toContain('p-4')
    expect(panel?.querySelector('[data-dialog="header"]')).toBeNull()
    expect(document.querySelector('[data-slot="dialog-title"]')?.className).toContain('sr-only')
    expect(panel?.getAttribute('aria-labelledby')).toBe(
      document.querySelector('[data-slot="dialog-title"]')?.id ?? 'missing',
    )
  })

  test('the header takes a meta line and typed actions, each an icon button named by its label', () => {
    const seen: string[] = []
    const Glyph = (props: { className?: string }) => <svg className={props.className} />
    render(
      <Dialog defaultOpen>
        <DialogContent
          title="report.pdf"
          size="wide"
          meta="2.4 MB, 12 Nov"
          actions={[
            { label: 'Download', icon: Glyph, onClick: () => void seen.push('download') },
            {
              label: 'Delete',
              icon: Glyph,
              destructive: true,
              onClick: () => void seen.push('delete'),
            },
          ]}
        >
          Body
        </DialogContent>
      </Dialog>,
    )
    expect(document.querySelector('[data-dialog="header"] p')?.textContent).toBe('2.4 MB, 12 Nov')
    const names = [...document.querySelectorAll('[data-dialog="header"] button[title]')]
    expect(names.map((b) => b.getAttribute('aria-label'))).toEqual(['Download', 'Delete'])
    fireEvent.click(names[1]!)
    expect(seen).toEqual(['delete'])
  })

  test('the Dialog backdrop is the wash and the AlertDialog backdrop is the strong scrim', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent title="Rename">Body</DialogContent>
      </Dialog>,
    )
    const backdrop = (): string =>
      document.querySelector('[data-slot="dialog-backdrop"], [data-slot="alert-dialog-backdrop"]')
        ?.className ?? ''
    expect(backdrop()).toContain('bg-scrim-wash')
    cleanup()
    render(
      <AlertDialog defaultOpen>
        <AlertDialogContent title="Delete?">
          <DialogClose>Ok</DialogClose>
        </AlertDialogContent>
      </AlertDialog>,
    )
    expect(backdrop()).toContain('bg-scrim')
    expect(backdrop()).not.toContain('bg-scrim-wash')
  })

  test('size picks the width and the alert dialog has no corner close', () => {
    render(
      <Dialog defaultOpen>
        <DialogContent title="Wide" size="lg">
          Body
        </DialogContent>
      </Dialog>,
    )
    expect(document.querySelector('[data-slot="dialog-content"]')?.className).toContain('max-w-2xl')
    cleanup()
    render(
      <AlertDialog defaultOpen>
        <AlertDialogContent title="Delete?" description="No undo.">
          <DialogClose>Ok</DialogClose>
        </AlertDialogContent>
      </AlertDialog>,
    )
    expect(document.querySelector('[role="alertdialog"]')).not.toBeNull()
    expect(document.querySelectorAll('[data-slot="alert-dialog-close"]')).toHaveLength(1)
    expect(document.querySelector('[data-slot="dialog-close"]')).toBeNull()
  })
})

describe('nested layers', () => {
  const openSlots = (): string[] =>
    [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].map(
      (el) => el.getAttribute('data-name') ?? '',
    )

  test('a Dialog inside an alert closes itself and keeps the alert', () => {
    render(
      <AlertDialog defaultOpen>
        <AlertDialogContent title="Outer">
          <Dialog defaultOpen>
            <DialogContent title="Inner">Body</DialogContent>
          </Dialog>
        </AlertDialogContent>
      </AlertDialog>,
    )
    const inner = document.querySelector('[data-name="dialog-content"]') as HTMLElement
    expect(inner.querySelector('[data-slot="dialog-close"]')).not.toBeNull()
    fireEvent.click(inner.querySelector('[data-name="dialog-close"]') as HTMLElement)
    expect(openSlots()).toContain('alert-dialog-content')
  })

  test('Escape in a held Autocomplete closes the alert around it, not the Dialog under it', () => {
    const alert: boolean[] = []
    const dialog: boolean[] = []
    render(
      <Dialog defaultOpen onOpenChange={(open) => dialog.push(open)}>
        <DialogContent title="Outer">
          <AlertDialog onOpenChange={(open) => alert.push(open)}>
            {/* Opened by a press: a layer opened later is the one on top. */}
            <AlertDialogTrigger>Pick</AlertDialogTrigger>
            <AlertDialogContent title="Pick a city">
              <Autocomplete items={['Berlin']} open>
                <AutocompleteInput aria-label="City" />
                <AutocompleteContent>
                  {(city: string) => (
                    <AutocompleteItem key={city} value={city}>
                      {city}
                    </AutocompleteItem>
                  )}
                </AutocompleteContent>
              </Autocomplete>
            </AlertDialogContent>
          </AlertDialog>
        </DialogContent>
      </Dialog>,
    )
    fireEvent.click(document.querySelector('[data-name="alert-dialog-trigger"]') as HTMLElement)
    const input = document.querySelector('[aria-label="City"]') as HTMLElement
    input.focus()
    alert.length = 0
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(alert).toEqual([false])
    expect(dialog).toEqual([])
  })
})
