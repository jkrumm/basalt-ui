/**
 * An open `AlertDialog` rests an app's own one-character and arrow `useHotkey` keys, as it does the commands.
 */
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { useRef } from 'react'
import type { ReactElement } from 'react'
import { isApplePlatform } from '../../core/chord'
import { ConfirmDialog } from '../../ui/confirm-dialog'
import { Dialog, DialogContent } from '../../ui/dialog'
import { useHotkey } from './bindings'

afterEach(cleanup)

function press(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  act(() => {
    ;(document.activeElement ?? document.body).dispatchEvent(event)
  })
  act(() => {
    ;(document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keyup', { key, bubbles: true }),
    )
  })
  return event
}

type Keys = Record<'single' | 'space' | 'last' | 'enter' | 'arrow', () => void>

function Keys({ single, space, last, enter, arrow }: Keys): null {
  useHotkey('ArrowRight', arrow)
  useHotkey('5', single, { ignoreInputs: true, requireReset: true })
  useHotkey('Space', space, { ignoreInputs: false })
  useHotkey(['G', 'E'], last)
  useHotkey('Enter', enter, { ignoreInputs: false, preventDefault: false })
  return null
}

const spies = () => ({
  single: mock(() => {}),
  space: mock(() => {}),
  last: mock(() => {}),
  enter: mock(() => {}),
  arrow: mock(() => {}),
})

function Confirm(): ReactElement {
  return (
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Remove this person?"
      label="Remove"
      testIds={{ cancel: 'cancel' }}
      onConfirm={() => {}}
    />
  )
}

const focused = (): Promise<unknown> =>
  waitFor(() => expect(document.activeElement?.closest('[role$="dialog"]')).not.toBeNull())

describe('useHotkey under an AlertDialog', () => {
  test('a one-character key does nothing, with focus inside and after it drops to the body', async () => {
    const keys = spies()
    render(
      <>
        <Keys {...keys} />
        <Confirm />
      </>,
    )
    await focused()
    expect(press('5').defaultPrevented).toBe(false)
    expect(press(' ').defaultPrevented).toBe(false)
    press('g')
    press('e')
    expect(press('ArrowRight').defaultPrevented).toBe(false)
    ;(document.activeElement as HTMLElement).blur()
    press('5')
    expect(keys.single).toHaveBeenCalledTimes(0)
    expect(keys.space).toHaveBeenCalledTimes(0)
    expect(keys.last).toHaveBeenCalledTimes(0)
    expect(keys.arrow).toHaveBeenCalledTimes(0)
    press('Enter')
    expect(keys.enter).toHaveBeenCalledTimes(1)
  })

  test('a plain Dialog keeps the keys, and a firing key is prevented as before', async () => {
    const keys = spies()
    render(
      <>
        <Keys {...keys} />
        <Dialog open>
          <DialogContent title="Picture">
            <button type="button">inside</button>
          </DialogContent>
        </Dialog>
      </>,
    )
    await focused()
    expect(press('5').defaultPrevented).toBe(true)
    press('g')
    press('e')
    expect(keys.single).toHaveBeenCalledTimes(1)
    expect(keys.last).toHaveBeenCalledTimes(1)
  })

  test('a key on an element does not hide the press from a later binding that skips prevented ones', async () => {
    const onPopup = mock(() => {})
    const onPage = mock(() => {})
    function Both(): ReactElement {
      const popup = useRef<HTMLDivElement>(null)
      useHotkey('Mod+J', onPopup, { target: popup, stopPropagation: false })
      useHotkey('Mod+J', onPage, { ignoreDefaultPrevented: true })
      return (
        <div ref={popup}>
          <button type="button" data-testid="in">
            in
          </button>
        </div>
      )
    }
    const view = render(<Both />)
    act(() => view.getByTestId('in').focus())
    const apple = isApplePlatform()
    act(() => {
      view.getByTestId('in').dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'j',
          bubbles: true,
          cancelable: true,
          metaKey: apple,
          ctrlKey: !apple,
        }),
      )
    })
    expect(onPopup).toHaveBeenCalledTimes(1)
    expect(onPage).toHaveBeenCalledTimes(1)
  })

  test('a key bound inside the asking dialog fires', async () => {
    const onKey = mock(() => {})
    function Asking(): ReactElement {
      const popup = useRef<HTMLSpanElement>(null)
      useHotkey('Y', onKey, { target: popup })
      return (
        <ConfirmDialog
          open
          onOpenChange={() => {}}
          title="Sure?"
          label="Yes"
          description={<span ref={popup} tabIndex={-1} data-testid="body" />}
          onConfirm={() => {}}
        />
      )
    }
    const view = render(<Asking />)
    await focused()
    const body = await view.findByTestId('body')
    act(() => body.focus())
    press('y')
    expect(onKey).toHaveBeenCalledTimes(1)
  })
})
